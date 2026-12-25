package com.taskflow.ai.service;

import com.taskflow.ai.dto.ProjectCreateRequest;
import com.taskflow.ai.dto.ProjectDto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface ProjectService {
    Page<ProjectDto> getProjectsByOrg(Long orgId, Pageable pageable);
    ProjectDto getProjectById(Long orgId, Long projectId);
    ProjectDto createProject(Long orgId, ProjectCreateRequest request);
    ProjectDto updateProject(Long orgId, Long projectId, ProjectCreateRequest request);
    void deleteProject(Long orgId, Long projectId);
}
