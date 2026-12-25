package com.taskflow.ai.controller;

import com.taskflow.ai.dto.ProjectCreateRequest;
import com.taskflow.ai.dto.ProjectDto;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.service.AuthService;
import com.taskflow.ai.service.ProjectService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/projects")
@Tag(name = "Project Management", description = "Endpoints for creating projects/initiatives, managing their milestones/timelines, updating statuses, or archiving records.")
public class ProjectController {

    private final ProjectService projectService;
    private final AuthService authService;

    public ProjectController(ProjectService projectService, AuthService authService) {
        this.projectService = projectService;
        this.authService = authService;
    }

    @GetMapping
    @Operation(summary = "Get paginated projects list", description = "Retrieves a paginated list of all active projects scoped to the logged-in user's tenant organization.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved projects page")
    public ResponseEntity<Page<ProjectDto>> getProjects(
            @PageableDefault(size = 10, sort = "createdAt") Pageable pageable) {
        User currentUser = authService.getCurrentUserProfile();
        Page<ProjectDto> page = projectService.getProjectsByOrg(currentUser.getOrganization().getId(), pageable);
        return ResponseEntity.ok(page);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get project details by ID", description = "Retrieves detailed records, statistics, and metrics for a single project inside the active tenant.")
    @ApiResponse(responseCode = "200", description = "Project found")
    @ApiResponse(responseCode = "404", description = "Project not found")
    public ResponseEntity<ProjectDto> getProjectById(@PathVariable Long id) {
        User currentUser = authService.getCurrentUserProfile();
        ProjectDto project = projectService.getProjectById(currentUser.getOrganization().getId(), id);
        return ResponseEntity.ok(project);
    }

    @PostMapping
    @Operation(summary = "Create a new project", description = "Initializes a blank project plan within the organization context.")
    @ApiResponse(responseCode = "201", description = "Project created successfully")
    @ApiResponse(responseCode = "400", description = "Invalid request details")
    public ResponseEntity<ProjectDto> createProject(@Valid @RequestBody ProjectCreateRequest request) {
        User currentUser = authService.getCurrentUserProfile();
        ProjectDto created = projectService.createProject(currentUser.getOrganization().getId(), request);
        return new ResponseEntity<>(created, HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update project parameters", description = "Edits fields such as title, descriptions, budget, and estimated end dates of an existing project.")
    @ApiResponse(responseCode = "200", description = "Project updated successfully")
    @ApiResponse(responseCode = "404", description = "Project not found")
    public ResponseEntity<ProjectDto> updateProject(@PathVariable Long id, @Valid @RequestBody ProjectCreateRequest request) {
        User currentUser = authService.getCurrentUserProfile();
        ProjectDto updated = projectService.updateProject(currentUser.getOrganization().getId(), id, request);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Archive/Delete project", description = "Permanently archives or removes a project record along with its cascading elements (tasks, sprints) from the active tenant DB.")
    @ApiResponse(responseCode = "204", description = "Project deleted successfully")
    @ApiResponse(responseCode = "404", description = "Project not found")
    public ResponseEntity<Void> deleteProject(@PathVariable Long id) {
        User currentUser = authService.getCurrentUserProfile();
        projectService.deleteProject(currentUser.getOrganization().getId(), id);
        return ResponseEntity.noContent().build();
    }
}
