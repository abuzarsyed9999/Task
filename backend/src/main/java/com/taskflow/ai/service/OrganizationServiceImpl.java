package com.taskflow.ai.service;

import com.taskflow.ai.dto.DepartmentDto;
import com.taskflow.ai.dto.OrganizationDto;
import com.taskflow.ai.dto.TeamDto;
import com.taskflow.ai.entity.Department;
import com.taskflow.ai.entity.Organization;
import com.taskflow.ai.entity.Team;
import com.taskflow.ai.exception.ResourceNotFoundException;
import com.taskflow.ai.repository.DepartmentRepository;
import com.taskflow.ai.repository.OrganizationRepository;
import com.taskflow.ai.repository.TeamRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class OrganizationServiceImpl implements OrganizationService {

    private final OrganizationRepository organizationRepository;
    private final DepartmentRepository departmentRepository;
    private final TeamRepository teamRepository;

    public OrganizationServiceImpl(OrganizationRepository organizationRepository,
                                   DepartmentRepository departmentRepository,
                                   TeamRepository teamRepository) {
        this.organizationRepository = organizationRepository;
        this.departmentRepository = departmentRepository;
        this.teamRepository = teamRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public OrganizationDto getOrganizationById(Long id) {
        Organization org = organizationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Organization not found with ID: " + id));
        return mapToDto(org);
    }

    @Override
    @Transactional
    public OrganizationDto updateOrganization(Long id, OrganizationDto dto) {
        Organization org = organizationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Organization not found with ID: " + id));
        org.setName(dto.getName());
        org.setLogo(dto.getLogo());
        Organization saved = organizationRepository.save(org);
        return mapToDto(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<DepartmentDto> getDepartmentsByOrg(Long orgId) {
        return departmentRepository.findByOrganizationId(orgId).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public DepartmentDto createDepartment(Long orgId, DepartmentDto dto) {
        Organization org = organizationRepository.findById(orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization not found with ID: " + orgId));
        
        Department dept = Department.builder()
                .name(dto.getName())
                .organization(org)
                .build();
        
        Department saved = departmentRepository.save(dept);
        return mapToDto(saved);
    }

    @Override
    @Transactional
    public DepartmentDto updateDepartment(Long orgId, Long deptId, DepartmentDto dto) {
        Department dept = departmentRepository.findById(deptId)
                .orElseThrow(() -> new ResourceNotFoundException("Department not found with ID: " + deptId));
        
        if (!dept.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Department does not belong to the requested organization");
        }
        
        dept.setName(dto.getName());
        Department saved = departmentRepository.save(dept);
        return mapToDto(saved);
    }

    @Override
    @Transactional
    public void deleteDepartment(Long orgId, Long deptId) {
        Department dept = departmentRepository.findById(deptId)
                .orElseThrow(() -> new ResourceNotFoundException("Department not found with ID: " + deptId));
        
        if (!dept.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Department does not belong to the requested organization");
        }
        
        departmentRepository.delete(dept);
    }

    @Override
    @Transactional(readOnly = true)
    public List<TeamDto> getTeamsByOrg(Long orgId) {
        return teamRepository.findByDepartmentOrganizationId(orgId).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<TeamDto> getTeamsByDepartment(Long orgId, Long deptId) {
        Department dept = departmentRepository.findById(deptId)
                .orElseThrow(() -> new ResourceNotFoundException("Department not found with ID: " + deptId));
        
        if (!dept.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Department does not belong to the requested organization");
        }
        
        return teamRepository.findByDepartmentId(deptId).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public TeamDto createTeam(Long orgId, TeamDto dto) {
        Department dept = departmentRepository.findById(dto.getDepartmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Department not found with ID: " + dto.getDepartmentId()));
        
        if (!dept.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Department does not belong to the requested organization");
        }
        
        Team team = Team.builder()
                .name(dto.getName())
                .department(dept)
                .build();
        
        Team saved = teamRepository.save(team);
        return mapToDto(saved);
    }

    @Override
    @Transactional
    public TeamDto updateTeam(Long orgId, Long teamId, TeamDto dto) {
        Team team = teamRepository.findById(teamId)
                .orElseThrow(() -> new ResourceNotFoundException("Team not found with ID: " + teamId));
        
        if (!team.getDepartment().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Team does not belong to the requested organization");
        }
        
        team.setName(dto.getName());
        Team saved = teamRepository.save(team);
        return mapToDto(saved);
    }

    @Override
    @Transactional
    public void deleteTeam(Long orgId, Long teamId) {
        Team team = teamRepository.findById(teamId)
                .orElseThrow(() -> new ResourceNotFoundException("Team not found with ID: " + teamId));
        
        if (!team.getDepartment().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Team does not belong to the requested organization");
        }
        
        teamRepository.delete(team);
    }

    private OrganizationDto mapToDto(Organization org) {
        return OrganizationDto.builder()
                .id(org.getId())
                .name(org.getName())
                .logo(org.getLogo())
                .domain(org.getDomain())
                .plan(org.getPlan())
                .createdAt(org.getCreatedAt())
                .build();
    }

    private DepartmentDto mapToDto(Department dept) {
        return DepartmentDto.builder()
                .id(dept.getId())
                .name(dept.getName())
                .organizationId(dept.getOrganization().getId())
                .build();
    }

    private TeamDto mapToDto(Team team) {
        return TeamDto.builder()
                .id(team.getId())
                .name(team.getName())
                .departmentId(team.getDepartment().getId())
                .departmentName(team.getDepartment().getName())
                .build();
    }
}
