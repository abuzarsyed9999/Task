package com.taskflow.ai.service;

import com.taskflow.ai.dto.ProjectCreateRequest;
import com.taskflow.ai.dto.ProjectDto;
import com.taskflow.ai.entity.Organization;
import com.taskflow.ai.entity.Project;
import com.taskflow.ai.entity.Team;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.exception.ResourceNotFoundException;
import com.taskflow.ai.repository.OrganizationRepository;
import com.taskflow.ai.repository.ProjectRepository;
import com.taskflow.ai.repository.TeamRepository;
import com.taskflow.ai.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProjectServiceImpl implements ProjectService {

    private final ProjectRepository projectRepository;
    private final OrganizationRepository organizationRepository;
    private final UserRepository userRepository;
    private final TeamRepository teamRepository;
    private final NotificationService notificationService;

    public ProjectServiceImpl(ProjectRepository projectRepository,
                              OrganizationRepository organizationRepository,
                              UserRepository userRepository,
                              TeamRepository teamRepository,
                              NotificationService notificationService) {
        this.projectRepository = projectRepository;
        this.organizationRepository = organizationRepository;
        this.userRepository = userRepository;
        this.teamRepository = teamRepository;
        this.notificationService = notificationService;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ProjectDto> getProjectsByOrg(Long orgId, Pageable pageable) {
        return projectRepository.findByOrganizationId(orgId, pageable)
                .map(this::mapToDto);
    }

    @Override
    @Transactional(readOnly = true)
    public ProjectDto getProjectById(Long orgId, Long projectId) {
        Project proj = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found with ID: " + projectId));

        if (!proj.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Project does not belong to the requested organization");
        }

        return mapToDto(proj);
    }

    @Override
    @Transactional
    public ProjectDto createProject(Long orgId, ProjectCreateRequest request) {
        Organization org = organizationRepository.findById(orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization not found"));

        User manager = null;
        if (request.getManagerId() != null) {
            manager = userRepository.findById(request.getManagerId())
                    .orElseThrow(() -> new ResourceNotFoundException("Manager user not found"));
        }

        Team team = null;
        if (request.getTeamId() != null) {
            team = teamRepository.findById(request.getTeamId())
                    .orElseThrow(() -> new ResourceNotFoundException("Team not found"));
        }

        Project proj = Project.builder()
                .name(request.getName())
                .description(request.getDescription())
                .objectives(request.getObjectives())
                .budget(request.getBudget())
                .startDate(request.getStartDate())
                .endDate(request.getEndDate())
                .status(request.getStatus())
                .priority(request.getPriority())
                .category(request.getCategory())
                .tags(request.getTags())
                .organization(org)
                .manager(manager)
                .team(team)
                .build();

        Project saved = projectRepository.save(proj);
        return mapToDto(saved);
    }

    @Override
    @Transactional
    public ProjectDto updateProject(Long orgId, Long projectId, ProjectCreateRequest request) {
        Project proj = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found"));

        if (!proj.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Project does not belong to the requested organization");
        }

        User manager = null;
        if (request.getManagerId() != null) {
            manager = userRepository.findById(request.getManagerId())
                    .orElseThrow(() -> new ResourceNotFoundException("Manager user not found"));
        }

        Team team = null;
        if (request.getTeamId() != null) {
            team = teamRepository.findById(request.getTeamId())
                    .orElseThrow(() -> new ResourceNotFoundException("Team not found"));
        }

        proj.setName(request.getName());
        proj.setDescription(request.getDescription());
        proj.setObjectives(request.getObjectives());
        proj.setBudget(request.getBudget());
        proj.setStartDate(request.getStartDate());
        proj.setEndDate(request.getEndDate());
        proj.setStatus(request.getStatus());
        proj.setPriority(request.getPriority());
        proj.setCategory(request.getCategory());
        proj.setTags(request.getTags());
        proj.setManager(manager);
        proj.setTeam(team);

        Project saved = projectRepository.save(proj);
        notificationService.notifyProjectUpdate(saved, "Project details and configuration were updated.");
        return mapToDto(saved);
    }

    @Override
    @Transactional
    public void deleteProject(Long orgId, Long projectId) {
        Project proj = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found"));

        if (!proj.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Project does not belong to the requested organization");
        }

        projectRepository.delete(proj);
    }

    private ProjectDto mapToDto(Project proj) {
        return ProjectDto.builder()
                .id(proj.getId())
                .name(proj.getName())
                .description(proj.getDescription())
                .objectives(proj.getObjectives())
                .budget(proj.getBudget())
                .startDate(proj.getStartDate())
                .endDate(proj.getEndDate())
                .status(proj.getStatus())
                .priority(proj.getPriority())
                .category(proj.getCategory())
                .tags(proj.getTags())
                .organizationId(proj.getOrganization().getId())
                .managerId(proj.getManager() != null ? proj.getManager().getId() : null)
                .managerName(proj.getManager() != null ? proj.getManager().getFirstName() + " " + proj.getManager().getLastName() : null)
                .teamId(proj.getTeam() != null ? proj.getTeam().getId() : null)
                .teamName(proj.getTeam() != null ? proj.getTeam().getName() : null)
                .createdAt(proj.getCreatedAt())
                .updatedAt(proj.getUpdatedAt())
                .build();
    }
}
