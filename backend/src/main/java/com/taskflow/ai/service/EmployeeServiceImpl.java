package com.taskflow.ai.service;

import com.taskflow.ai.dto.EmployeeCreateRequest;
import com.taskflow.ai.dto.EmployeeDto;
import com.taskflow.ai.dto.EmployeeUpdateRequest;
import com.taskflow.ai.entity.Department;
import com.taskflow.ai.entity.Organization;
import com.taskflow.ai.entity.Team;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.exception.ResourceNotFoundException;
import com.taskflow.ai.repository.DepartmentRepository;
import com.taskflow.ai.repository.OrganizationRepository;
import com.taskflow.ai.repository.TeamRepository;
import com.taskflow.ai.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class EmployeeServiceImpl implements EmployeeService {

    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final DepartmentRepository departmentRepository;
    private final TeamRepository teamRepository;
    private final PasswordEncoder passwordEncoder;

    public EmployeeServiceImpl(UserRepository userRepository,
                               OrganizationRepository organizationRepository,
                               DepartmentRepository departmentRepository,
                               TeamRepository teamRepository,
                               PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.organizationRepository = organizationRepository;
        this.departmentRepository = departmentRepository;
        this.teamRepository = teamRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional(readOnly = true)
    public List<EmployeeDto> getEmployeesByOrg(Long orgId) {
        Organization org = organizationRepository.findById(orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization not found"));
        
        return org.getUsers().stream()
                .filter(User::isActive) // Return only active ones as per soft delete
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public EmployeeDto getEmployeeById(Long orgId, Long employeeId) {
        User user = userRepository.findById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        
        if (!user.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("User does not belong to the requested organization");
        }
        
        return mapToDto(user);
    }

    @Override
    @Transactional
    public EmployeeDto createEmployee(Long orgId, EmployeeCreateRequest request) {
        Organization org = organizationRepository.findById(orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization not found"));

        if (userRepository.existsByEmail(request.getEmail())) {
            throw new IllegalArgumentException("Email already in use");
        }

        Department dept = null;
        if (request.getDepartmentId() != null) {
            dept = departmentRepository.findById(request.getDepartmentId())
                    .orElseThrow(() -> new ResourceNotFoundException("Department not found"));
        }

        Team team = null;
        if (request.getTeamId() != null) {
            team = teamRepository.findById(request.getTeamId())
                    .orElseThrow(() -> new ResourceNotFoundException("Team not found"));
        }

        User user = User.builder()
                .firstName(request.getFirstName())
                .lastName(request.getLastName())
                .email(request.getEmail())
                .username(request.getUsername())
                .password(passwordEncoder.encode(request.getPassword()))
                .role(request.getRole())
                .organization(org)
                .department(dept)
                .team(team)
                .isActive(true)
                .emailVerified(true) // Pre-verified by administrator
                .build();

        User saved = userRepository.save(user);
        return mapToDto(saved);
    }

    @Override
    @Transactional
    public EmployeeDto updateEmployee(Long orgId, Long employeeId, EmployeeUpdateRequest request) {
        User user = userRepository.findById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (!user.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("User does not belong to the requested organization");
        }

        Department dept = null;
        if (request.getDepartmentId() != null) {
            dept = departmentRepository.findById(request.getDepartmentId())
                    .orElseThrow(() -> new ResourceNotFoundException("Department not found"));
        }

        Team team = null;
        if (request.getTeamId() != null) {
            team = teamRepository.findById(request.getTeamId())
                    .orElseThrow(() -> new ResourceNotFoundException("Team not found"));
        }

        user.setFirstName(request.getFirstName());
        user.setLastName(request.getLastName());
        user.setRole(request.getRole());
        user.setDepartment(dept);
        user.setTeam(team);
        user.setActive(request.isActive());

        User saved = userRepository.save(user);
        return mapToDto(saved);
    }

    @Override
    @Transactional
    public void deleteEmployee(Long orgId, Long employeeId) {
        User user = userRepository.findById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (!user.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("User does not belong to the requested organization");
        }

        // Soft Delete
        user.setActive(false);
        userRepository.save(user);
    }

    private EmployeeDto mapToDto(User user) {
        return EmployeeDto.builder()
                .id(user.getId())
                .firstName(user.getFirstName())
                .lastName(user.getLastName())
                .email(user.getEmail())
                .username(user.getUsername())
                .role(user.getRole())
                .avatar(user.getAvatar())
                .departmentId(user.getDepartment() != null ? user.getDepartment().getId() : null)
                .departmentName(user.getDepartment() != null ? user.getDepartment().getName() : null)
                .teamId(user.getTeam() != null ? user.getTeam().getId() : null)
                .teamName(user.getTeam() != null ? user.getTeam().getName() : null)
                .isActive(user.isActive())
                .emailVerified(user.isEmailVerified())
                .lastLogin(user.getLastLogin())
                .createdAt(user.getCreatedAt())
                .build();
    }
}
