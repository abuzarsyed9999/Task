package com.taskflow.ai.service;

import com.taskflow.ai.dto.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface TaskService {
    Page<TaskDto> getTasksByOrg(Long orgId, Pageable pageable);
    List<TaskDto> getTasksByProject(Long orgId, Long projectId);
    TaskDto getTaskById(Long orgId, Long taskId);
    TaskDto createTask(Long orgId, TaskCreateRequest request);
    TaskDto updateTask(Long orgId, Long taskId, TaskCreateRequest request);
    void deleteTask(Long orgId, Long taskId);
    
    // Drag and drop position/status update
    TaskDto updateTaskPosition(Long orgId, Long taskId, TaskPositionUpdate request);
    
    // Comments
    List<CommentDto> getCommentsByTask(Long orgId, Long taskId);
    CommentDto addComment(Long orgId, Long taskId, Long userId, CommentCreateRequest request);
    void deleteComment(Long orgId, Long commentId, Long userId);
    
    // Attachments
    List<AttachmentDto> getAttachmentsByTask(Long orgId, Long taskId);
    AttachmentDto addAttachment(Long orgId, Long taskId, Long userId, String fileName, String fileUrl, String fileType, Long fileSize);
}
