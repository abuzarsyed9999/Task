package com.taskflow.ai.service;

import com.taskflow.ai.dto.NotificationDto;
import com.taskflow.ai.entity.Notification;
import com.taskflow.ai.entity.Project;
import com.taskflow.ai.entity.Task;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.enums.NotificationType;
import com.taskflow.ai.enums.TaskStatus;
import com.taskflow.ai.exception.ResourceNotFoundException;
import com.taskflow.ai.repository.NotificationRepository;
import com.taskflow.ai.repository.TaskRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
@Slf4j
public class NotificationServiceImpl implements NotificationService {

    private final NotificationRepository notificationRepository;
    private final TaskRepository taskRepository;
    private final JavaMailSender mailSender;
    private final SimpMessagingTemplate messagingTemplate;

    public NotificationServiceImpl(NotificationRepository notificationRepository,
                                   TaskRepository taskRepository,
                                   JavaMailSender mailSender,
                                   @Lazy SimpMessagingTemplate messagingTemplate) {
        this.notificationRepository = notificationRepository;
        this.taskRepository = taskRepository;
        this.mailSender = mailSender;
        this.messagingTemplate = messagingTemplate;
    }

    @Override
    @Transactional
    public void triggerNotification(User user, String title, String message, NotificationType type) {
        log.info("Triggering notification for user {}: {}", user.getEmail(), title);

        Notification notification = Notification.builder()
                .user(user)
                .title(title)
                .message(message)
                .type(type)
                .isRead(false)
                .build();

        Notification saved = notificationRepository.save(notification);
        NotificationDto dto = mapToDto(saved);

        // 1. Push WebSocket real-time notification
        try {
            messagingTemplate.convertAndSend("/topic/notifications/" + user.getId(), dto);
            log.info("Sent WS notification to user {}", user.getId());
        } catch (Exception e) {
            log.error("Failed to send WebSocket notification to user {}: {}", user.getId(), e.getMessage());
        }

        // 2. Send email via Spring Mail
        try {
            SimpleMailMessage mailMessage = new SimpleMailMessage();
            mailMessage.setTo(user.getEmail());
            mailMessage.setSubject("[TaskFlow AI] " + title);
            mailMessage.setText(message + "\n\nBest regards,\nTaskFlow AI Workspace Team");
            mailSender.send(mailMessage);
            log.info("Sent email notification to user {}", user.getEmail());
        } catch (Exception e) {
            log.warn("Could not send email notification to user {} (likely due to Mailtrap configurations): {}", 
                    user.getEmail(), e.getMessage());
        }
    }

    @Override
    @Transactional
    public void notifyTaskAssignment(Task task) {
        if (task.getAssignee() != null) {
            String title = "New Task Assigned: " + task.getTitle();
            String message = String.format("Hello %s, you have been assigned a new task: '%s' in project '%s'. Due date: %s",
                    task.getAssignee().getFirstName(), task.getTitle(), task.getProject().getName(), 
                    task.getDueDate() != null ? task.getDueDate().toString() : "No due date");
            triggerNotification(task.getAssignee(), title, message, NotificationType.TASK_ASSIGNED);
        }
    }

    @Override
    @Transactional
    public void notifyDeadlineApproaching(Task task) {
        if (task.getAssignee() != null) {
            String title = "Deadline Approaching: " + task.getTitle();
            String message = String.format("Reminder: The task '%s' in project '%s' is due tomorrow (%s). Current status: %s",
                    task.getTitle(), task.getProject().getName(), task.getDueDate().toString(), task.getStatus());
            triggerNotification(task.getAssignee(), title, message, NotificationType.SYSTEM_ALERT);
        }
    }

    @Override
    @Transactional
    public void notifyMention(User sender, User receiver, String messageContent) {
        String title = String.format("Mentioned by @%s", sender.getUsername());
        String message = String.format("@%s mentioned you in chat:\n\"%s\"", sender.getUsername(), messageContent);
        triggerNotification(receiver, title, message, NotificationType.MENTION);
    }

    @Override
    @Transactional
    public void notifyProjectUpdate(Project project, String updateDetail) {
        // Notify project members (or creator/manager)
        User manager = project.getManager();
        if (manager != null) {
            String title = "Project Updated: " + project.getName();
            String message = String.format("The project '%s' was updated: %s", project.getName(), updateDetail);
            triggerNotification(manager, title, message, NotificationType.TASK_UPDATED);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Page<NotificationDto> getUserNotifications(Long userId, Pageable pageable) {
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(userId, pageable)
                .map(this::mapToDto);
    }

    @Override
    @Transactional
    public void markAsRead(Long userId, Long notificationId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found with ID: " + notificationId));

        if (!notification.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("Notification does not belong to the user");
        }

        notification.setRead(true);
        notificationRepository.save(notification);
    }

    @Override
    @Transactional
    public void markAllAsRead(Long userId) {
        notificationRepository.markAllAsRead(userId);
    }

    @Override
    @Transactional(readOnly = true)
    public long getUnreadCount(Long userId) {
        return notificationRepository.countByUserIdAndIsReadFalse(userId);
    }

    // Runs daily at 9:00 AM to check for tasks due tomorrow
    @Override
    @Scheduled(cron = "0 0 9 * * ?")
    @Transactional
    public void checkApproachingDeadlines() {
        log.info("Running scheduled check for approaching task deadlines...");
        LocalDate tomorrow = LocalDate.now().plusDays(1);
        List<Task> pendingTasks = taskRepository.findAll().stream()
                .filter(t -> t.getStatus() != TaskStatus.DONE && tomorrow.equals(t.getDueDate()))
                .toList();

        for (Task task : pendingTasks) {
            notifyDeadlineApproaching(task);
        }
    }

    private NotificationDto mapToDto(Notification entity) {
        return NotificationDto.builder()
                .id(entity.getId())
                .userId(entity.getUser().getId())
                .title(entity.getTitle())
                .message(entity.getMessage())
                .type(entity.getType())
                .isRead(entity.isRead())
                .createdAt(entity.getCreatedAt())
                .build();
    }
}
