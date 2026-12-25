package com.taskflow.ai.controller;

import com.taskflow.ai.dto.NotificationDto;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.service.AuthService;
import com.taskflow.ai.service.NotificationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
@Tag(name = "User Notifications", description = "Endpoints for checking personal unread notification counts, fetching paginated notification streams, and marking notifications as read.")
public class NotificationController {

    private final NotificationService notificationService;
    private final AuthService authService;

    @GetMapping
    @Operation(summary = "Get user notifications", description = "Fetches a paginated list of alerts and system notifications for the authenticated user.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved notifications page")
    public ResponseEntity<Page<NotificationDto>> getUserNotifications(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        User user = authService.getCurrentUserProfile();
        Pageable pageable = PageRequest.of(page, size);
        Page<NotificationDto> notifications = notificationService.getUserNotifications(user.getId(), pageable);
        return ResponseEntity.ok(notifications);
    }

    @PatchMapping("/{id}/read")
    @Operation(summary = "Mark single notification as read", description = "Updates the status of a specific alert to read, given its unique notification ID.")
    @ApiResponse(responseCode = "200", description = "Notification updated successfully")
    @ApiResponse(responseCode = "404", description = "Notification not found")
    public ResponseEntity<Void> markAsRead(@PathVariable Long id) {
        User user = authService.getCurrentUserProfile();
        notificationService.markAsRead(user.getId(), id);
        return ResponseEntity.ok().build();
    }

    @PatchMapping("/read-all")
    @Operation(summary = "Mark all notifications as read", description = "Mass updates all unread notifications of the logged-in user to read.")
    @ApiResponse(responseCode = "200", description = "All notifications updated successfully")
    public ResponseEntity<Void> markAllAsRead() {
        User user = authService.getCurrentUserProfile();
        notificationService.markAllAsRead(user.getId());
        return ResponseEntity.ok().build();
    }

    @GetMapping("/unread-count")
    @Operation(summary = "Get unread count", description = "Returns the integer count of unread notifications for the active user.")
    @ApiResponse(responseCode = "200", description = "Successfully counted unread notifications")
    public ResponseEntity<Long> getUnreadCount() {
        User user = authService.getCurrentUserProfile();
        long count = notificationService.getUnreadCount(user.getId());
        return ResponseEntity.ok(count);
    }
}
