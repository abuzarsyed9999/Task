package com.taskflow.ai.controller;

import com.taskflow.ai.dto.*;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Authentication Management", description = "Endpoints for user registration, multi-tenant workspace login, access token refreshing, logout, and password recovery management.")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    @Operation(summary = "Register a new tenant user", description = "Initiates registration of an employee user under a specified/new workspace tenant and sends a verification email.")
    @ApiResponse(responseCode = "201", description = "User registered successfully, activation email sent")
    @ApiResponse(responseCode = "400", description = "Invalid request details or username/email already exists")
    public ResponseEntity<Map<String, Object>> register(@Valid @RequestBody RegisterRequest request) {
        User user = authService.registerUser(request);
        
        Map<String, Object> response = new HashMap<>();
        response.put("message", "User registered successfully. A verification email has been sent.");
        response.put("userId", user.getId());
        response.put("organizationId", user.getOrganization() != null ? user.getOrganization().getId() : null);

        return new ResponseEntity<>(response, HttpStatus.CREATED);
    }

    @PostMapping("/login")
    @Operation(summary = "Login user & obtain JWT tokens", description = "Validates login credentials and yields an Access JWT token along with a Refresh token.")
    @ApiResponse(responseCode = "200", description = "Successfully authenticated")
    @ApiResponse(responseCode = "401", description = "Invalid email/username or password credentials")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        LoginResponse response = authService.loginUser(request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/refresh")
    @Operation(summary = "Refresh expired access token", description = "Provides a brand-new short-lived bearer access token by verifying an unexpired, active refresh token.")
    @ApiResponse(responseCode = "200", description = "Successfully refreshed JWT")
    @ApiResponse(responseCode = "400", description = "Inactive or corrupted refresh token")
    public ResponseEntity<LoginResponse> refresh(@Valid @RequestBody RefreshTokenRequest request) {
        LoginResponse response = authService.refreshAccessToken(request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/logout")
    @Operation(summary = "Logout active user session", description = "Blacklists or deactivates the provided refresh token, invalidating the session.")
    @ApiResponse(responseCode = "200", description = "Successfully logged out")
    public ResponseEntity<Map<String, String>> logout(@Valid @RequestBody RefreshTokenRequest request) {
        authService.logoutUser(request.getToken());
        
        Map<String, String> response = new HashMap<>();
        response.put("message", "Logged out successfully");
        return ResponseEntity.ok(response);
    }

    @PostMapping("/forgot-password")
    @Operation(summary = "Request a password reset email", description = "Dispatches a password reset email containing a secure token link to the user if their email exists.")
    @ApiResponse(responseCode = "200", description = "Instructions dispatched if email exists")
    public ResponseEntity<Map<String, String>> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        authService.forgotPassword(request.getEmail());
        
        Map<String, String> response = new HashMap<>();
        response.put("message", "Password reset instructions have been sent to your email.");
        return ResponseEntity.ok(response);
    }

    @PostMapping("/reset-password")
    @Operation(summary = "Execute password reset using token", description = "Applies a password change by consuming a valid security token that was generated via forgot-password.")
    @ApiResponse(responseCode = "200", description = "Password updated successfully")
    @ApiResponse(responseCode = "400", description = "Expired, invalid, or already consumed reset token")
    public ResponseEntity<Map<String, String>> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPassword(request.getToken(), request.getNewPassword());
        
        Map<String, String> response = new HashMap<>();
        response.put("message", "Password has been reset successfully.");
        return ResponseEntity.ok(response);
    }

    @PostMapping("/verify-email")
    @Operation(summary = "Verify account email address", description = "Activates a user registration by validating the unique token received in the verification email.")
    @ApiResponse(responseCode = "200", description = "Account verified and active")
    @ApiResponse(responseCode = "400", description = "Invalid or expired activation link")
    public ResponseEntity<Map<String, String>> verifyEmail(@RequestParam String token) {
        authService.verifyEmail(token);
        
        Map<String, String> response = new HashMap<>();
        response.put("message", "Email verified successfully.");
        return ResponseEntity.ok(response);
    }

    @GetMapping("/me")
    @Operation(summary = "Get current authenticated profile", description = "Extracts and returns the security profile schema of the active user from the JWT security context.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved profile details")
    @ApiResponse(responseCode = "401", description = "Unauthorized: missing or invalid authentication bearer token")
    public ResponseEntity<UserDto> me() {
        User user = authService.getCurrentUserProfile();
        UserDto userDto = UserDto.builder()
                .id(user.getId())
                .firstName(user.getFirstName())
                .lastName(user.getLastName())
                .email(user.getEmail())
                .role(user.getRole())
                .avatar(user.getAvatar())
                .organizationId(user.getOrganization() != null ? user.getOrganization().getId() : null)
                .organizationName(user.getOrganization() != null ? user.getOrganization().getName() : null)
                .isActive(user.isActive())
                .emailVerified(user.isEmailVerified())
                .createdAt(user.getCreatedAt())
                .build();
        return ResponseEntity.ok(userDto);
    }
}
