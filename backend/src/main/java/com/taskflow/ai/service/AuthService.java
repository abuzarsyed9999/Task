package com.taskflow.ai.service;

import com.taskflow.ai.dto.*;
import com.taskflow.ai.entity.Organization;
import com.taskflow.ai.entity.RefreshToken;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.enums.Role;
import com.taskflow.ai.exception.ResourceNotFoundException;
import com.taskflow.ai.exception.TokenExpiredException;
import com.taskflow.ai.exception.UserAlreadyExistsException;
import com.taskflow.ai.repository.OrganizationRepository;
import com.taskflow.ai.repository.RefreshTokenRepository;
import com.taskflow.ai.repository.UserRepository;
import com.taskflow.ai.security.JwtTokenProvider;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collections;
import java.util.UUID;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

@Service
@Slf4j
public class AuthService {

    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;
    private final AuthenticationManager authenticationManager;
    private final EmailService emailService;

    public AuthService(UserRepository userRepository,
                       OrganizationRepository organizationRepository,
                       RefreshTokenRepository refreshTokenRepository,
                       PasswordEncoder passwordEncoder,
                       JwtTokenProvider tokenProvider,
                       AuthenticationManager authenticationManager,
                       EmailService emailService) {
        this.userRepository = userRepository;
        this.organizationRepository = organizationRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.tokenProvider = tokenProvider;
        this.authenticationManager = authenticationManager;
        this.emailService = emailService;
    }

    @Transactional
    public User registerUser(RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new UserAlreadyExistsException("Email address already in use: " + request.getEmail());
        }

        // Handle or create organization for multi-tenancy
        Organization organization = organizationRepository.findByDomain(request.getDomain())
                .orElseGet(() -> {
                    Organization org = Organization.builder()
                            .name(request.getOrganizationName())
                            .domain(request.getDomain())
                            .plan("ENTERPRISE_TRIAL")
                            .build();
                    return organizationRepository.save(org);
                });

        // First user registering under this organization becomes the Organization Admin
        Role role = organization.getUsers() == null || organization.getUsers().isEmpty() 
                ? Role.ORGANIZATION_ADMIN 
                : Role.DEVELOPER;

        User user = User.builder()
                .firstName(request.getFirstName())
                .lastName(request.getLastName())
                .email(request.getEmail())
                .username(request.getUsername())
                .password(passwordEncoder.encode(request.getPassword()))
                .role(role)
                .organization(organization)
                .isActive(true)
                .emailVerified(false)
                .build();

        User savedUser = userRepository.save(user);

        // Generate email verification token (stateless JWT for safe email actions)
        String verificationToken = tokenProvider.generateAccessToken(
                new org.springframework.security.core.userdetails.User(
                        savedUser.getEmail(), "", savedUser.isActive(), true, true, true, Collections.emptyList()
                )
        );

        emailService.sendVerificationEmail(savedUser.getEmail(), verificationToken);

        return savedUser;
    }

    @Transactional
    public LoginResponse loginUser(LoginRequest request) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword())
        );

        SecurityContextHolder.getContext().setAuthentication(authentication);
        UserDetails userDetails = (UserDetails) authentication.getPrincipal();

        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + request.getEmail()));

        String accessToken = tokenProvider.generateAccessToken(userDetails);
        String refreshTokenStr = createOrUpdateRefreshToken(user);

        return LoginResponse.builder()
                .id(user.getId())
                .accessToken(accessToken)
                .refreshToken(refreshTokenStr)
                .email(user.getEmail())
                .role(user.getRole())
                .firstName(user.getFirstName())
                .lastName(user.getLastName())
                .organizationId(user.getOrganization() != null ? user.getOrganization().getId() : null)
                .build();
    }

    @Transactional
    public String createOrUpdateRefreshToken(User user) {
        // Delete existing refresh tokens for the user to keep database clean
        refreshTokenRepository.deleteByUser(user);
        refreshTokenRepository.flush();

        // Calculate custom expiration
        Instant expiryDate = Instant.now().plusMillis(604800000L); // 7 days

        RefreshToken refreshToken = RefreshToken.builder()
                .user(user)
                .token(UUID.randomUUID().toString())
                .expiryDate(expiryDate)
                .build();

        return refreshTokenRepository.save(refreshToken).getToken();
    }

    @Transactional
    public LoginResponse refreshAccessToken(RefreshTokenRequest request) {
        RefreshToken refreshToken = refreshTokenRepository.findByToken(request.getToken())
                .orElseThrow(() -> new TokenExpiredException("Invalid refresh token"));

        if (refreshToken.getExpiryDate().isBefore(Instant.now())) {
            refreshTokenRepository.delete(refreshToken);
            throw new TokenExpiredException("Refresh token was expired. Please make a new signin request");
        }

        User user = refreshToken.getUser();

        UserDetails userDetails = new org.springframework.security.core.userdetails.User(
                user.getEmail(),
                user.getPassword(),
                user.isActive(),
                true, true, true,
                Collections.singletonList(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()))
        );

        String newAccessToken = tokenProvider.generateAccessToken(userDetails);
        String newRefreshTokenStr = createOrUpdateRefreshToken(user);

        return LoginResponse.builder()
                .id(user.getId())
                .accessToken(newAccessToken)
                .refreshToken(newRefreshTokenStr)
                .email(user.getEmail())
                .role(user.getRole())
                .firstName(user.getFirstName())
                .lastName(user.getLastName())
                .organizationId(user.getOrganization() != null ? user.getOrganization().getId() : null)
                .build();
    }

    @Transactional
    public void logoutUser(String refreshTokenVal) {
        refreshTokenRepository.findByToken(refreshTokenVal)
                .ifPresent(refreshTokenRepository::delete);
    }

    @Transactional
    public void verifyEmail(String token) {
        if (!tokenProvider.validateToken(token)) {
            throw new TokenExpiredException("Verification token is invalid or expired");
        }

        String email = tokenProvider.getUsernameFromToken(token);
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));

        user.setEmailVerified(true);
        userRepository.save(user);
    }

    @Transactional
    public void forgotPassword(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));

        String resetToken = tokenProvider.generateAccessToken(
                new org.springframework.security.core.userdetails.User(
                        user.getEmail(), "", user.isActive(), true, true, true, Collections.emptyList()
                )
        );

        emailService.sendPasswordResetEmail(user.getEmail(), resetToken);
    }

    @Transactional
    public void resetPassword(String token, String newPassword) {
        if (!tokenProvider.validateToken(token)) {
            throw new TokenExpiredException("Password reset token is invalid or expired");
        }

        String email = tokenProvider.getUsernameFromToken(token);
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));

        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
    }

    @Transactional(readOnly = true)
    public User getCurrentUserProfile() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated() || "anonymousUser".equals(authentication.getPrincipal())) {
            throw new ResourceNotFoundException("No authenticated user session found");
        }
        
        String email = authentication.getName();
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User profile not found for: " + email));
    }
}
