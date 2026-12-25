package com.taskflow.ai.controller;

import com.taskflow.ai.dto.ChatMessageDto;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.service.AuthService;
import com.taskflow.ai.service.ChatService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
@Tag(name = "Chat Operations", description = "Endpoints and handlers for fetching historical project, team, and direct messages, managing emoji reactions, and tracking online/presence statuses.")
public class ChatController {

    private final ChatService chatService;
    private final AuthService authService;

    // --- WEBSOCKET STOMP MESSAGE HANDLERS ---

    @MessageMapping("/project/{projectId}")
    public void sendProjectWS(@DestinationVariable Long projectId, @Payload ChatMessageDto messageDto) {
        chatService.sendProjectMessage(projectId, messageDto);
    }

    @MessageMapping("/team/{teamId}")
    public void sendTeamWS(@DestinationVariable Long teamId, @Payload ChatMessageDto messageDto) {
        chatService.sendTeamMessage(teamId, messageDto);
    }

    @MessageMapping("/direct/{receiverId}")
    public void sendDirectWS(@DestinationVariable Long receiverId, @Payload ChatMessageDto messageDto) {
        chatService.sendDirectMessage(receiverId, messageDto);
    }

    // --- REST FALLBACK ENDPOINTS ---

    @PostMapping("/project/{projectId}")
    @Operation(summary = "Send chat message to project stream", description = "Publishes a new message on a specific project-level discussion board stream.")
    @ApiResponse(responseCode = "200", description = "Message sent successfully")
    @ApiResponse(responseCode = "401", description = "Unauthorized")
    public ResponseEntity<ChatMessageDto> sendProjectMessage(@PathVariable Long projectId, @RequestBody ChatMessageDto messageDto) {
        User user = authService.getCurrentUserProfile();
        messageDto.setSenderId(user.getId());
        ChatMessageDto result = chatService.sendProjectMessage(projectId, messageDto);
        return ResponseEntity.ok(result);
    }

    @PostMapping("/team/{teamId}")
    @Operation(summary = "Send chat message to team stream", description = "Publishes a new message on a specific team-level discussion stream.")
    @ApiResponse(responseCode = "200", description = "Message sent successfully")
    @ApiResponse(responseCode = "401", description = "Unauthorized")
    public ResponseEntity<ChatMessageDto> sendTeamMessage(@PathVariable Long teamId, @RequestBody ChatMessageDto messageDto) {
        User user = authService.getCurrentUserProfile();
        messageDto.setSenderId(user.getId());
        ChatMessageDto result = chatService.sendTeamMessage(teamId, messageDto);
        return ResponseEntity.ok(result);
    }

    @PostMapping("/direct/{receiverId}")
    @Operation(summary = "Send personal direct message", description = "Dispatches a target peer-to-peer message to a specific recipient user id.")
    @ApiResponse(responseCode = "200", description = "Direct message sent successfully")
    @ApiResponse(responseCode = "401", description = "Unauthorized")
    public ResponseEntity<ChatMessageDto> sendDirectMessage(@PathVariable Long receiverId, @RequestBody ChatMessageDto messageDto) {
        User user = authService.getCurrentUserProfile();
        messageDto.setSenderId(user.getId());
        ChatMessageDto result = chatService.sendDirectMessage(receiverId, messageDto);
        return ResponseEntity.ok(result);
    }

    @GetMapping("/project/{projectId}")
    @Operation(summary = "Get historical project discussion list", description = "Retrieves stored logs of messages sent within a particular project stream.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved message logs")
    public ResponseEntity<List<ChatMessageDto>> getProjectMessages(@PathVariable Long projectId) {
        List<ChatMessageDto> messages = chatService.getProjectMessages(projectId);
        return ResponseEntity.ok(messages);
    }

    @GetMapping("/team/{teamId}")
    @Operation(summary = "Get historical team discussion list", description = "Retrieves stored logs of messages sent within a particular team stream.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved message logs")
    public ResponseEntity<List<ChatMessageDto>> getTeamMessages(@PathVariable Long teamId) {
        List<ChatMessageDto> messages = chatService.getTeamMessages(teamId);
        return ResponseEntity.ok(messages);
    }

    @GetMapping("/direct/{otherUserId}")
    @Operation(summary = "Get direct private messages stream", description = "Retrieves private conversation logs between the authenticated user and another peer user.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved direct logs")
    public ResponseEntity<List<ChatMessageDto>> getDirectMessages(@PathVariable Long otherUserId) {
        User user = authService.getCurrentUserProfile();
        List<ChatMessageDto> messages = chatService.getDirectMessages(user.getId(), otherUserId);
        return ResponseEntity.ok(messages);
    }

    // --- REACTIONS ---

    @PostMapping("/message/{messageId}/reaction")
    @Operation(summary = "Add reaction to chat message", description = "Appends a specific emoji character reaction to the specified message id.")
    @ApiResponse(responseCode = "200", description = "Reaction registered successfully")
    public ResponseEntity<ChatMessageDto> addReaction(@PathVariable Long messageId, @RequestParam String emoji) {
        User user = authService.getCurrentUserProfile();
        ChatMessageDto result = chatService.addReaction(messageId, user.getId(), emoji);
        return ResponseEntity.ok(result);
    }

    @DeleteMapping("/message/{messageId}/reaction")
    @Operation(summary = "Delete reaction from chat message", description = "Removes a previously registered emoji reaction on the specified message id.")
    @ApiResponse(responseCode = "200", description = "Reaction removed successfully")
    public ResponseEntity<ChatMessageDto> removeReaction(@PathVariable Long messageId, @RequestParam String emoji) {
        User user = authService.getCurrentUserProfile();
        ChatMessageDto result = chatService.removeReaction(messageId, user.getId(), emoji);
        return ResponseEntity.ok(result);
    }

    // --- ONLINE STATUS TRACKING ---

    @PostMapping("/users/status")
    @Operation(summary = "Update user presence status", description = "Modifies the active user's presence state (online vs offline) across the system.")
    @ApiResponse(responseCode = "200", description = "Presence updated successfully")
    public ResponseEntity<Void> setOnlineStatus(@RequestParam boolean online) {
        User user = authService.getCurrentUserProfile();
        chatService.setOnlineStatus(user.getId(), online);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/users/online")
    @Operation(summary = "Fetch all online user IDs", description = "Lists the unique database user identifiers currently connected or logged as active in the application.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved active user IDs")
    public ResponseEntity<List<Long>> getOnlineUserIds() {
        List<Long> onlineIds = chatService.getOnlineUserIds();
        return ResponseEntity.ok(onlineIds);
    }
}
