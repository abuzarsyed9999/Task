package com.taskflow.ai.service;

import com.taskflow.ai.dto.ChatMessageDto;
import com.taskflow.ai.dto.MessageReactionDto;
import com.taskflow.ai.entity.*;
import com.taskflow.ai.enums.MessageType;
import com.taskflow.ai.exception.ResourceNotFoundException;
import com.taskflow.ai.repository.*;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Lazy;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@Slf4j
public class ChatServiceImpl implements ChatService {

    private final ChatMessageRepository chatMessageRepository;
    private final MessageReactionRepository messageReactionRepository;
    private final UserRepository userRepository;
    private final ProjectRepository projectRepository;
    private final TeamRepository teamRepository;
    private final NotificationService notificationService;
    private final SimpMessagingTemplate messagingTemplate;

    // In-memory online status cache
    private final ConcurrentHashMap<Long, Boolean> onlineUsers = new ConcurrentHashMap<>();

    public ChatServiceImpl(ChatMessageRepository chatMessageRepository,
                           MessageReactionRepository messageReactionRepository,
                           UserRepository userRepository,
                           ProjectRepository projectRepository,
                           TeamRepository teamRepository,
                           NotificationService notificationService,
                           @Lazy SimpMessagingTemplate messagingTemplate) {
        this.chatMessageRepository = chatMessageRepository;
        this.messageReactionRepository = messageReactionRepository;
        this.userRepository = userRepository;
        this.projectRepository = projectRepository;
        this.teamRepository = teamRepository;
        this.notificationService = notificationService;
        this.messagingTemplate = messagingTemplate;
    }

    @Override
    @Transactional
    public ChatMessageDto sendProjectMessage(Long projectId, ChatMessageDto messageDto) {
        User sender = userRepository.findById(messageDto.getSenderId())
                .orElseThrow(() -> new ResourceNotFoundException("Sender not found"));

        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found"));

        ChatMessage message = ChatMessage.builder()
                .sender(sender)
                .project(project)
                .content(messageDto.getContent())
                .type(messageDto.getType() != null ? messageDto.getType() : MessageType.TEXT)
                .reactions(new ArrayList<>())
                .build();

        handleParentMessageAndSave(message, messageDto.getParentMessageId());
        ChatMessageDto dto = mapToDto(message);

        // Notify project-channel topic
        messagingTemplate.convertAndSend("/topic/projects/" + projectId, dto);
        parseAndNotifyMentions(sender, messageDto.getContent());

        return dto;
    }

    @Override
    @Transactional
    public ChatMessageDto sendTeamMessage(Long teamId, ChatMessageDto messageDto) {
        User sender = userRepository.findById(messageDto.getSenderId())
                .orElseThrow(() -> new ResourceNotFoundException("Sender not found"));

        Team team = teamRepository.findById(teamId)
                .orElseThrow(() -> new ResourceNotFoundException("Team not found"));

        ChatMessage message = ChatMessage.builder()
                .sender(sender)
                .team(team)
                .content(messageDto.getContent())
                .type(messageDto.getType() != null ? messageDto.getType() : MessageType.TEXT)
                .reactions(new ArrayList<>())
                .build();

        handleParentMessageAndSave(message, messageDto.getParentMessageId());
        ChatMessageDto dto = mapToDto(message);

        // Notify team-channel topic
        messagingTemplate.convertAndSend("/topic/teams/" + teamId, dto);
        parseAndNotifyMentions(sender, messageDto.getContent());

        return dto;
    }

    @Override
    @Transactional
    public ChatMessageDto sendDirectMessage(Long receiverId, ChatMessageDto messageDto) {
        User sender = userRepository.findById(messageDto.getSenderId())
                .orElseThrow(() -> new ResourceNotFoundException("Sender not found"));

        User receiver = userRepository.findById(receiverId)
                .orElseThrow(() -> new ResourceNotFoundException("Receiver not found"));

        ChatMessage message = ChatMessage.builder()
                .sender(sender)
                .receiver(receiver)
                .content(messageDto.getContent())
                .type(messageDto.getType() != null ? messageDto.getType() : MessageType.TEXT)
                .reactions(new ArrayList<>())
                .build();

        handleParentMessageAndSave(message, messageDto.getParentMessageId());
        ChatMessageDto dto = mapToDto(message);

        // Send to both sender and receiver sockets (for multiple open tabs/connections)
        messagingTemplate.convertAndSend("/topic/direct/" + sender.getId(), dto);
        messagingTemplate.convertAndSend("/topic/direct/" + receiver.getId(), dto);

        parseAndNotifyMentions(sender, messageDto.getContent());

        return dto;
    }

    private void handleParentMessageAndSave(ChatMessage message, Long parentMessageId) {
        if (parentMessageId != null) {
            ChatMessage parent = chatMessageRepository.findById(parentMessageId)
                    .orElseThrow(() -> new ResourceNotFoundException("Parent message not found"));
            message.setParentMessage(parent);
        }
        chatMessageRepository.save(message);
    }

    private void parseAndNotifyMentions(User sender, String content) {
        if (content == null || content.isEmpty()) return;

        Pattern pattern = Pattern.compile("@(\\w+)");
        Matcher matcher = pattern.matcher(content);
        List<String> usernames = new ArrayList<>();
        while (matcher.find()) {
            usernames.add(matcher.group(1));
        }

        if (usernames.isEmpty()) return;

        List<User> allUsers = userRepository.findAll();
        for (User u : allUsers) {
            String uname = u.getUsername();
            if (usernames.stream().anyMatch(name -> name.equalsIgnoreCase(uname))) {
                // Trigger mention notification
                notificationService.notifyMention(sender, u, content);
            }
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<ChatMessageDto> getProjectMessages(Long projectId) {
        return chatMessageRepository.findByProjectIdOrderByCreatedAtAsc(projectId).stream()
                .map(this::mapToDto)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ChatMessageDto> getTeamMessages(Long teamId) {
        return chatMessageRepository.findByTeamIdOrderByCreatedAtAsc(teamId).stream()
                .map(this::mapToDto)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ChatMessageDto> getDirectMessages(Long userId, Long otherUserId) {
        return chatMessageRepository.findDirectMessages(userId, otherUserId).stream()
                .map(this::mapToDto)
                .toList();
    }

    @Override
    @Transactional
    public ChatMessageDto addReaction(Long messageId, Long userId, String emoji) {
        ChatMessage msg = chatMessageRepository.findById(messageId)
                .orElseThrow(() -> new ResourceNotFoundException("Message not found"));

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        // Check if reaction already exists
        boolean exists = messageReactionRepository.findByChatMessageIdAndUserIdAndEmoji(messageId, userId, emoji).isPresent();
        if (!exists) {
            MessageReaction reaction = MessageReaction.builder()
                    .chatMessage(msg)
                    .user(user)
                    .emoji(emoji)
                    .build();
            messageReactionRepository.save(reaction);
            msg.getReactions().add(reaction);
            chatMessageRepository.save(msg);
        }

        ChatMessageDto dto = mapToDto(msg);

        // Broadcast reaction updates via real-time WebSocket based on chat channel
        broadcastChatUpdate(msg, dto);

        return dto;
    }

    @Override
    @Transactional
    public ChatMessageDto removeReaction(Long messageId, Long userId, String emoji) {
        ChatMessage msg = chatMessageRepository.findById(messageId)
                .orElseThrow(() -> new ResourceNotFoundException("Message not found"));

        MessageReaction reaction = messageReactionRepository.findByChatMessageIdAndUserIdAndEmoji(messageId, userId, emoji)
                .orElseThrow(() -> new ResourceNotFoundException("Reaction not found"));

        msg.getReactions().remove(reaction);
        messageReactionRepository.delete(reaction);
        chatMessageRepository.save(msg);

        ChatMessageDto dto = mapToDto(msg);
        broadcastChatUpdate(msg, dto);

        return dto;
    }

    private void broadcastChatUpdate(ChatMessage msg, ChatMessageDto dto) {
        if (msg.getProject() != null) {
            messagingTemplate.convertAndSend("/topic/projects/" + msg.getProject().getId(), dto);
        } else if (msg.getTeam() != null) {
            messagingTemplate.convertAndSend("/topic/teams/" + msg.getTeam().getId(), dto);
        } else if (msg.getReceiver() != null) {
            messagingTemplate.convertAndSend("/topic/direct/" + msg.getSender().getId(), dto);
            messagingTemplate.convertAndSend("/topic/direct/" + msg.getReceiver().getId(), dto);
        }
    }

    @Override
    public void setOnlineStatus(Long userId, boolean isOnline) {
        onlineUsers.put(userId, isOnline);
        // Push online status updates to all listeners
        try {
            messagingTemplate.convertAndSend("/topic/users/status", 
                new UserStatusUpdate(userId, isOnline));
        } catch (Exception e) {
            log.error("Failed to push status update for user {}: {}", userId, e.getMessage());
        }
    }

    @Override
    public boolean getOnlineStatus(Long userId) {
        return onlineUsers.getOrDefault(userId, false);
    }

    @Override
    public List<Long> getOnlineUserIds() {
        return onlineUsers.entrySet().stream()
                .filter(ConcurrentHashMap.Entry::getValue)
                .map(ConcurrentHashMap.Entry::getKey)
                .toList();
    }

    private ChatMessageDto mapToDto(ChatMessage msg) {
        if (msg == null) return null;
        List<MessageReactionDto> reactionDtos = msg.getReactions() != null 
                ? msg.getReactions().stream()
                        .map(r -> MessageReactionDto.builder()
                                .id(r.getId())
                                .userId(r.getUser().getId())
                                .username(r.getUser().getUsername())
                                .emoji(r.getEmoji())
                                .build())
                        .toList()
                : List.of();

        return ChatMessageDto.builder()
                .id(msg.getId())
                .senderId(msg.getSender().getId())
                .senderName(msg.getSender().getFirstName() + " " + msg.getSender().getLastName())
                .senderAvatar(msg.getSender().getAvatar())
                .receiverId(msg.getReceiver() != null ? msg.getReceiver().getId() : null)
                .projectId(msg.getProject() != null ? msg.getProject().getId() : null)
                .teamId(msg.getTeam() != null ? msg.getTeam().getId() : null)
                .content(msg.getContent())
                .type(msg.getType())
                .parentMessageId(msg.getParentMessage() != null ? msg.getParentMessage().getId() : null)
                .reactions(reactionDtos)
                .createdAt(msg.getCreatedAt())
                .build();
    }

    // Helper class for status updates
    public static class UserStatusUpdate {
        public Long userId;
        public boolean isOnline;
        public UserStatusUpdate(Long userId, boolean isOnline) {
            this.userId = userId;
            this.isOnline = isOnline;
        }
    }
}
