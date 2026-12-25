package com.taskflow.ai.service;

import com.taskflow.ai.dto.NotificationDto;
import com.taskflow.ai.entity.Project;
import com.taskflow.ai.entity.Task;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.enums.NotificationType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface NotificationService {

    // Trigger base notification
    void triggerNotification(User user, String title, String message, NotificationType type);

    // Business trigger points
    void notifyTaskAssignment(Task task);
    
    void notifyDeadlineApproaching(Task task);
    
    void notifyMention(User sender, User receiver, String messageContent);
    
    void notifyProjectUpdate(Project project, String updateDetail);

    // Endpoints operations
    Page<NotificationDto> getUserNotifications(Long userId, Pageable pageable);
    
    void markAsRead(Long userId, Long notificationId);
    
    void markAllAsRead(Long userId);
    
    long getUnreadCount(Long userId);

    // Runs scheduled deadline checks
    void checkApproachingDeadlines();
}
