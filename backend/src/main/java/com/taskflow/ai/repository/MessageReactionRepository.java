package com.taskflow.ai.repository;

import com.taskflow.ai.entity.MessageReaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface MessageReactionRepository extends JpaRepository<MessageReaction, Long> {
    Optional<MessageReaction> findByChatMessageIdAndUserIdAndEmoji(Long chatMessageId, Long userId, String emoji);
}
