package com.taskflow.ai.repository;

import com.taskflow.ai.entity.ChatMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    @Query("SELECT m FROM ChatMessage m LEFT JOIN FETCH m.reactions WHERE m.project.id = :projectId ORDER BY m.createdAt ASC")
    List<ChatMessage> findByProjectIdOrderByCreatedAtAsc(@Param("projectId") Long projectId);

    @Query("SELECT m FROM ChatMessage m LEFT JOIN FETCH m.reactions WHERE m.team.id = :teamId ORDER BY m.createdAt ASC")
    List<ChatMessage> findByTeamIdOrderByCreatedAtAsc(@Param("teamId") Long teamId);

    @Query("SELECT m FROM ChatMessage m LEFT JOIN FETCH m.reactions " +
           "WHERE (m.sender.id = :user1 AND m.receiver.id = :user2) " +
           "OR (m.sender.id = :user2 AND m.receiver.id = :user1) " +
           "ORDER BY m.createdAt ASC")
    List<ChatMessage> findDirectMessages(@Param("user1") Long user1, @Param("user2") Long user2);
}
