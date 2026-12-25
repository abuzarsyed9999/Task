package com.taskflow.ai.service;

import com.taskflow.ai.dto.ChatMessageDto;
import java.util.List;

public interface ChatService {

    ChatMessageDto sendProjectMessage(Long projectId, ChatMessageDto messageDto);

    ChatMessageDto sendTeamMessage(Long teamId, ChatMessageDto messageDto);

    ChatMessageDto sendDirectMessage(Long receiverId, ChatMessageDto messageDto);

    List<ChatMessageDto> getProjectMessages(Long projectId);

    List<ChatMessageDto> getTeamMessages(Long teamId);

    List<ChatMessageDto> getDirectMessages(Long userId, Long otherUserId);

    ChatMessageDto addReaction(Long messageId, Long userId, String emoji);

    ChatMessageDto removeReaction(Long messageId, Long userId, String emoji);

    void setOnlineStatus(Long userId, boolean isOnline);

    boolean getOnlineStatus(Long userId);

    List<Long> getOnlineUserIds();
}
