package com.taskflow.ai.controller;

import com.taskflow.ai.dto.*;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.service.AuthService;
import com.taskflow.ai.service.TaskService;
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

import java.util.List;

@RestController
@RequestMapping("/api/tasks")
@Tag(name = "Task Management", description = "Endpoints for creating tasks, organizing columns, adding feedback comments, and associating attachments.")
public class TaskController {

    private final TaskService taskService;
    private final AuthService authService;

    public TaskController(TaskService taskService, AuthService authService) {
        this.taskService = taskService;
        this.authService = authService;
    }

    @GetMapping
    @Operation(summary = "Get paginated tasks list", description = "Retrieves a paginated list of all organization tasks, with default sorting by position order.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved tasks page")
    public ResponseEntity<Page<TaskDto>> getTasks(
            @PageableDefault(size = 20, sort = "position") Pageable pageable) {
        User currentUser = authService.getCurrentUserProfile();
        Page<TaskDto> page = taskService.getTasksByOrg(currentUser.getOrganization().getId(), pageable);
        return ResponseEntity.ok(page);
    }

    @GetMapping("/project/{projectId}")
    @Operation(summary = "Get tasks by project ID", description = "Fetches all tasks linked to a specific project.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved project tasks")
    public ResponseEntity<List<TaskDto>> getTasksByProject(@PathVariable Long projectId) {
        User currentUser = authService.getCurrentUserProfile();
        List<TaskDto> list = taskService.getTasksByProject(currentUser.getOrganization().getId(), projectId);
        return ResponseEntity.ok(list);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get task by ID", description = "Retrieves full detail parameters of a specific task card.")
    @ApiResponse(responseCode = "200", description = "Task found")
    @ApiResponse(responseCode = "404", description = "Task not found")
    public ResponseEntity<TaskDto> getTaskById(@PathVariable Long id) {
        User currentUser = authService.getCurrentUserProfile();
        TaskDto task = taskService.getTaskById(currentUser.getOrganization().getId(), id);
        return ResponseEntity.ok(task);
    }

    @PostMapping
    @Operation(summary = "Create a new task", description = "Registers a new task card, mapping it to a project, status, and custom position details.")
    @ApiResponse(responseCode = "201", description = "Task created successfully")
    public ResponseEntity<TaskDto> createTask(@Valid @RequestBody TaskCreateRequest request) {
        User currentUser = authService.getCurrentUserProfile();
        TaskDto created = taskService.createTask(currentUser.getOrganization().getId(), request);
        return new ResponseEntity<>(created, HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update task details", description = "Saves edits to fields like name, priority, description, assignees, and dates.")
    @ApiResponse(responseCode = "200", description = "Task updated successfully")
    public ResponseEntity<TaskDto> updateTask(@PathVariable Long id, @Valid @RequestBody TaskCreateRequest request) {
        User currentUser = authService.getCurrentUserProfile();
        TaskDto updated = taskService.updateTask(currentUser.getOrganization().getId(), id, request);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Permanently delete task", description = "Deletes a specific task card and cleans up cascade relations.")
    @ApiResponse(responseCode = "204", description = "Task deleted successfully")
    public ResponseEntity<Void> deleteTask(@PathVariable Long id) {
        User currentUser = authService.getCurrentUserProfile();
        taskService.deleteTask(currentUser.getOrganization().getId(), id);
        return ResponseEntity.noContent().build();
    }

    // Drag and drop position/status patch update
    @PatchMapping("/{id}/position")
    @Operation(summary = "Patch task position index", description = "Quickly moves a card vertically or across Kanban columns via position indexes.")
    @ApiResponse(responseCode = "200", description = "Task position updated successfully")
    public ResponseEntity<TaskDto> updateTaskPosition(
            @PathVariable Long id,
            @Valid @RequestBody TaskPositionUpdate request) {
        User currentUser = authService.getCurrentUserProfile();
        TaskDto updated = taskService.updateTaskPosition(currentUser.getOrganization().getId(), id, request);
        return ResponseEntity.ok(updated);
    }

    // Comments
    @GetMapping("/{id}/comments")
    @Operation(summary = "Get comments by task", description = "Retrieves all user discussion comments left on a particular task ID.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved comments list")
    public ResponseEntity<List<CommentDto>> getCommentsByTask(@PathVariable Long id) {
        User currentUser = authService.getCurrentUserProfile();
        List<CommentDto> list = taskService.getCommentsByTask(currentUser.getOrganization().getId(), id);
        return ResponseEntity.ok(list);
    }

    @PostMapping("/{id}/comments")
    @Operation(summary = "Add comment to task", description = "Publishes a new discussion comment on a target task.")
    @ApiResponse(responseCode = "201", description = "Comment added successfully")
    public ResponseEntity<CommentDto> addComment(
            @PathVariable Long id,
            @Valid @RequestBody CommentCreateRequest request) {
        User currentUser = authService.getCurrentUserProfile();
        CommentDto added = taskService.addComment(
                currentUser.getOrganization().getId(), id, currentUser.getId(), request);
        return new ResponseEntity<>(added, HttpStatus.CREATED);
    }

    @DeleteMapping("/comments/{commentId}")
    @Operation(summary = "Delete comment", description = "Removes a specific user discussion comment.")
    @ApiResponse(responseCode = "204", description = "Comment deleted successfully")
    public ResponseEntity<Void> deleteComment(@PathVariable Long commentId) {
        User currentUser = authService.getCurrentUserProfile();
        taskService.deleteComment(currentUser.getOrganization().getId(), commentId, currentUser.getId());
        return ResponseEntity.noContent().build();
    }

    // Attachments
    @GetMapping("/{id}/attachments")
    @Operation(summary = "Get manual task attachments list", description = "Lists files manually uploaded and attached to the task card.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved attachments list")
    public ResponseEntity<List<AttachmentDto>> getAttachmentsByTask(@PathVariable Long id) {
        User currentUser = authService.getCurrentUserProfile();
        List<AttachmentDto> list = taskService.getAttachmentsByTask(currentUser.getOrganization().getId(), id);
        return ResponseEntity.ok(list);
    }

    @PostMapping("/{id}/attachments")
    @Operation(summary = "Manually link file reference to task", description = "Saves an attachment reference URL on the specified task.")
    @ApiResponse(responseCode = "201", description = "Attachment registered successfully")
    public ResponseEntity<AttachmentDto> addAttachment(
            @PathVariable Long id,
            @RequestParam String fileName,
            @RequestParam String fileUrl,
            @RequestParam String fileType,
            @RequestParam Long fileSize) {
        User currentUser = authService.getCurrentUserProfile();
        AttachmentDto added = taskService.addAttachment(
                currentUser.getOrganization().getId(), id, currentUser.getId(), fileName, fileUrl, fileType, fileSize);
        return new ResponseEntity<>(added, HttpStatus.CREATED);
    }
}
