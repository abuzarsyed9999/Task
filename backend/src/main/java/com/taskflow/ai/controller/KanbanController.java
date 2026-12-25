package com.taskflow.ai.controller;

import com.taskflow.ai.dto.KanbanBoardDto;
import com.taskflow.ai.dto.TaskDto;
import com.taskflow.ai.dto.TaskPositionUpdate;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.service.AuthService;
import com.taskflow.ai.service.KanbanService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@Tag(name = "Kanban Boards", description = "Endpoints for fetching formatted project Kanban board layouts and executing drag-and-drop task movements.")
public class KanbanController {

    private final KanbanService kanbanService;
    private final AuthService authService;

    public KanbanController(KanbanService kanbanService, AuthService authService) {
        this.kanbanService = kanbanService;
        this.authService = authService;
    }

    @GetMapping("/projects/{projectId}/kanban")
    @Operation(summary = "Get project Kanban board structure", description = "Retrieves grouped task columns (e.g., TODO, IN_PROGRESS, REVIEW, DONE) containing detailed card details for a specific project.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved Kanban board structure")
    @ApiResponse(responseCode = "404", description = "Project not found")
    public ResponseEntity<KanbanBoardDto> getKanbanBoard(@PathVariable Long projectId) {
        User currentUser = authService.getCurrentUserProfile();
        KanbanBoardDto board = kanbanService.getKanbanBoard(currentUser.getOrganization().getId(), projectId);
        return ResponseEntity.ok(board);
    }

    @PatchMapping("/tasks/{taskId}/move")
    @Operation(summary = "Move task between columns", description = "Updates a task's progress column status or index order on a collaborative Kanban board layout.")
    @ApiResponse(responseCode = "200", description = "Task moved and updated successfully")
    @ApiResponse(responseCode = "404", description = "Task not found")
    public ResponseEntity<TaskDto> moveTask(
            @PathVariable Long taskId,
            @Valid @RequestBody TaskPositionUpdate request) {
        User currentUser = authService.getCurrentUserProfile();
        TaskDto updated = kanbanService.moveTask(currentUser.getOrganization().getId(), taskId, request);
        return ResponseEntity.ok(updated);
    }
}
