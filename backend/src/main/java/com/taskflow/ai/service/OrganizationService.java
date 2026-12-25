package com.taskflow.ai.service;

import com.taskflow.ai.dto.DepartmentDto;
import com.taskflow.ai.dto.OrganizationDto;
import com.taskflow.ai.dto.TeamDto;

import java.util.List;

public interface OrganizationService {
    OrganizationDto getOrganizationById(Long id);
    OrganizationDto updateOrganization(Long id, OrganizationDto dto);
    
    // Departments
    List<DepartmentDto> getDepartmentsByOrg(Long orgId);
    DepartmentDto createDepartment(Long orgId, DepartmentDto dto);
    DepartmentDto updateDepartment(Long orgId, Long deptId, DepartmentDto dto);
    void deleteDepartment(Long orgId, Long deptId);
    
    // Teams
    List<TeamDto> getTeamsByOrg(Long orgId);
    List<TeamDto> getTeamsByDepartment(Long orgId, Long deptId);
    TeamDto createTeam(Long orgId, TeamDto dto);
    TeamDto updateTeam(Long orgId, Long teamId, TeamDto dto);
    void deleteTeam(Long orgId, Long teamId);
}
