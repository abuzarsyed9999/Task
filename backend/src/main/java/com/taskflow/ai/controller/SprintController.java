package com.taskflow.ai.controller;

import com.taskflow.ai.dto.BurndownPointDto;
import com.taskflow.ai.dto.SprintCreateRequest;
import com.taskflow.ai.dto.SprintDto;
import com.taskflow.ai.dto.TaskDto;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.service.AuthService;
import com.taskflow.ai.service.SprintService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@Tag(name = "Agile Sprints", description = "Endpoints for administering sprint cycles, mapping tasks into active periods, evaluating velocity metrics, and retrieving burndown point values.")
public class SprintController {

    private final SprintService sprintService;
    private final AuthService authService;

    public SprintController(SprintService sprintService, AuthService authService) {
        this.sprintService = sprintService;
        this.authService = authService;
    }

    @GetMapping("/projects/{projectId}/sprints")
    @Operation(summary = "Get sprints by project ID", description = "Retrieves all milestone/sprint periods configured under a specific project.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved sprints list")
    public ResponseEntity<List<SprintDto>> getSprintsByProject(@PathVariable Long projectId) {
        User currentUser = authService.getCurrentUserProfile();
        List<SprintDto> list = sprintService.getSprintsByProject(currentUser.getOrganization().getId(), projectId);
        return ResponseEntity.ok(list);
    }

    @GetMapping("/sprints/{id}")
    @Operation(summary = "Get sprint details by ID", description = "Retrieves configurations, dates, goals, and status variables for a specific sprint.")
    @ApiResponse(responseCode = "200", description = "Sprint found")
    @ApiResponse(responseCode = "404", description = "Sprint not found")
    public ResponseEntity<SprintDto> getSprintById(@PathVariable Long id) {
        User currentUser = authService.getCurrentUserProfile();
        SprintDto sprint = sprintService.getSprintById(currentUser.getOrganization().getId(), id);
        return ResponseEntity.ok(sprint);
    }

    @PostMapping("/sprints")
    @Operation(summary = "Create a new sprint period", description = "Defines a sprint milestone block under a project with targeted goals.")
    @ApiResponse(responseCode = "201", description = "Sprint created successfully")
    public ResponseEntity<SprintDto> createSprint(@Valid @RequestBody SprintCreateRequest request) {
        User currentUser = authService.getCurrentUserProfile();
        SprintDto created = sprintService.createSprint(currentUser.getOrganization().getId(), request);
        return new ResponseEntity<>(created, HttpStatus.CREATED);
    }

    @PutMapping("/sprints/{id}")
    @Operation(summary = "Update sprint properties", description = "Edits fields such as naming, goals, and start/end dates of a sprint.")
    @ApiResponse(responseCode = "200", description = "Sprint updated successfully")
    public ResponseEntity<SprintDto> updateSprint(@PathVariable Long id, @Valid @RequestBody SprintCreateRequest request) {
        User currentUser = authService.getCurrentUserProfile();
        SprintDto updated = sprintService.updateSprint(currentUser.getOrganization().getId(), id, request);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/sprints/{id}")
    @Operation(summary = "Archive/Delete sprint cycle", description = "Deletes a specific sprint block and unlinks all attached tasks.")
    @ApiResponse(responseCode = "204", description = "Sprint removed successfully")
    public ResponseEntity<Void> deleteSprint(@PathVariable Long id) {
        User currentUser = authService.getCurrentUserProfile();
        sprintService.deleteSprint(currentUser.getOrganization().getId(), id);
        return ResponseEntity.noContent().build();
    }

    // Sprint Planning & Task Assignment
    @PostMapping("/sprints/{id}/tasks")
    @Operation(summary = "Assign tasks list to sprint", description = "Maps a list of unique task IDs into a specific sprint period.")
    @ApiResponse(responseCode = "200", description = "Tasks assigned successfully")
    public ResponseEntity<Void> assignTasksToSprint(
            @PathVariable Long id,
            @RequestBody List<Long> taskIds) {
        User currentUser = authService.getCurrentUserProfile();
        sprintService.assignTasksToSprint(currentUser.getOrganization().getId(), id, taskIds);
        return ResponseEntity.ok().build();
    }

    @DeleteMapping("/sprints/{id}/tasks")
    @Operation(summary = "Remove tasks list from sprint", description = "Unlinks a list of task IDs from their currently active sprint period.")
    @ApiResponse(responseCode = "200", description = "Tasks removed from sprint successfully")
    public ResponseEntity<Void> removeTasksFromSprint(
            @PathVariable Long id,
            @RequestBody List<Long> taskIds) {
        User currentUser = authService.getCurrentUserProfile();
        sprintService.removeTasksFromSprint(currentUser.getOrganization().getId(), taskIds);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/sprints/{id}/tasks")
    @Operation(summary = "List tasks assigned to sprint", description = "Retrieves all active task card records attached to the specified sprint ID.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved tasks list")
    public ResponseEntity<List<TaskDto>> getTasksInSprint(@PathVariable Long id) {
        User currentUser = authService.getCurrentUserProfile();
        List<TaskDto> list = sprintService.getTasksInSprint(currentUser.getOrganization().getId(), id);
        return ResponseEntity.ok(list);
    }

    // Agile Velocity & Burndown
    @GetMapping("/sprints/{id}/velocity")
    @Operation(summary = "Calculate sprint story point velocity", description = "Aggregates completed task sizes or points finished within this sprint cycle.")
    @ApiResponse(responseCode = "200", description = "Successfully calculated velocity metric")
    public ResponseEntity<Double> getSprintVelocity(@PathVariable Long id) {
        User currentUser = authService.getCurrentUserProfile();
        double velocity = sprintService.calculateSprintVelocity(currentUser.getOrganization().getId(), id);
        return ResponseEntity.ok(velocity);
    }

    @GetMapping("/sprints/{id}/burndown")
    @Operation(summary = "Get sprint burndown point series", description = "Returns sequential data points of remaining story points vs ideal progress lines over time.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved burndown series")
    public ResponseEntity<List<BurndownPointDto>> getSprintBurndownData(@PathVariable Long id) {
        User currentUser = authService.getCurrentUserProfile();
        List<BurndownPointDto> data = sprintService.getSprintBurndownData(currentUser.getOrganization().getId(), id);
        return ResponseEntity.ok(data);
    }
}
