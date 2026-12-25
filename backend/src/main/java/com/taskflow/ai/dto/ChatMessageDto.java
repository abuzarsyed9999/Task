package com.taskflow.ai.dto;

import com.taskflow.ai.enums.MessageType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatMessageDto {
    private Long id;
    private Long senderId;
    private String senderName;
    private String senderAvatar;
    private Long receiverId;
    private Long projectId;
    private Long teamId;
    private String content;
    private MessageType type;
    private Long parentMessageId;
    private List<MessageReactionDto> reactions;
    private LocalDateTime createdAt;
}
