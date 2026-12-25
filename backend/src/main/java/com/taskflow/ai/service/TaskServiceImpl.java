package com.taskflow.ai.service;

import com.taskflow.ai.dto.*;
import com.taskflow.ai.entity.*;
import com.taskflow.ai.enums.TaskStatus;
import com.taskflow.ai.exception.ResourceNotFoundException;
import com.taskflow.ai.repository.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class TaskServiceImpl implements TaskService {

    private final TaskRepository taskRepository;
    private final ProjectRepository projectRepository;
    private final UserRepository userRepository;
    private final SprintRepository sprintRepository;
    private final CommentRepository commentRepository;
    private final AttachmentRepository attachmentRepository;
    private final NotificationService notificationService;

    public TaskServiceImpl(TaskRepository taskRepository,
                           ProjectRepository projectRepository,
                           UserRepository userRepository,
                           SprintRepository sprintRepository,
                           CommentRepository commentRepository,
                           AttachmentRepository attachmentRepository,
                           NotificationService notificationService) {
        this.taskRepository = taskRepository;
        this.projectRepository = projectRepository;
        this.userRepository = userRepository;
        this.sprintRepository = sprintRepository;
        this.commentRepository = commentRepository;
        this.attachmentRepository = attachmentRepository;
        this.notificationService = notificationService;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<TaskDto> getTasksByOrg(Long orgId, Pageable pageable) {
        return taskRepository.findByOrganizationId(orgId, pageable)
                .map(this::mapToDto);
    }

    @Override
    @Transactional(readOnly = true)
    public List<TaskDto> getTasksByProject(Long orgId, Long projectId) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found"));
        
        if (!project.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Project does not belong to the requested organization");
        }

        return taskRepository.findByProjectId(projectId).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public TaskDto getTaskById(Long orgId, Long taskId) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));

        if (!task.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Task does not belong to the requested organization");
        }

        return mapToDto(task);
    }

    @Override
    @Transactional
    public TaskDto createTask(Long orgId, TaskCreateRequest request) {
        Project project = projectRepository.findById(request.getProjectId())
                .orElseThrow(() -> new ResourceNotFoundException("Project not found"));

        if (!project.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Project does not belong to the requested organization");
        }

        User assignee = null;
        if (request.getAssigneeId() != null) {
            assignee = userRepository.findById(request.getAssigneeId())
                    .orElseThrow(() -> new ResourceNotFoundException("Assignee user not found"));
        }

        Sprint sprint = null;
        if (request.getSprintId() != null) {
            sprint = sprintRepository.findById(request.getSprintId())
                    .orElseThrow(() -> new ResourceNotFoundException("Sprint not found"));
        }

        Task parentTask = null;
        if (request.getParentTaskId() != null) {
            parentTask = taskRepository.findById(request.getParentTaskId())
                    .orElseThrow(() -> new ResourceNotFoundException("Parent task not found"));
        }

        // Get max position for drag-and-drop ordering
        int maxPos = taskRepository.findMaxPositionByProjectAndStatus(project.getId(), request.getStatus());

        Task task = Task.builder()
                .title(request.getTitle())
                .description(request.getDescription())
                .priority(request.getPriority())
                .status(request.getStatus())
                .dueDate(request.getDueDate())
                .estimatedHours(request.getEstimatedHours())
                .actualHours(request.getActualHours())
                .project(project)
                .assignee(assignee)
                .sprint(sprint)
                .parentTask(parentTask)
                .position(maxPos + 1)
                .build();

        Task saved = taskRepository.save(task);
        notificationService.notifyTaskAssignment(saved);
        return mapToDto(saved);
    }

    @Override
    @Transactional
    public TaskDto updateTask(Long orgId, Long taskId, TaskCreateRequest request) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));

        if (!task.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Task does not belong to the requested organization");
        }

        User assignee = null;
        if (request.getAssigneeId() != null) {
            assignee = userRepository.findById(request.getAssigneeId())
                    .orElseThrow(() -> new ResourceNotFoundException("Assignee user not found"));
        }

        Sprint sprint = null;
        if (request.getSprintId() != null) {
            sprint = sprintRepository.findById(request.getSprintId())
                    .orElseThrow(() -> new ResourceNotFoundException("Sprint not found"));
        }

        Task parentTask = null;
        if (request.getParentTaskId() != null) {
            parentTask = taskRepository.findById(request.getParentTaskId())
                    .orElseThrow(() -> new ResourceNotFoundException("Parent task not found"));
        }

        User oldAssignee = task.getAssignee();
        task.setTitle(request.getTitle());
        task.setDescription(request.getDescription());
        task.setPriority(request.getPriority());
        task.setStatus(request.getStatus());
        task.setDueDate(request.getDueDate());
        task.setEstimatedHours(request.getEstimatedHours());
        task.setActualHours(request.getActualHours());
        task.setAssignee(assignee);
        task.setSprint(sprint);
        task.setParentTask(parentTask);

        Task saved = taskRepository.save(task);
        if (assignee != null && (oldAssignee == null || !oldAssignee.getId().equals(assignee.getId()))) {
            notificationService.notifyTaskAssignment(saved);
        }
        return mapToDto(saved);
    }

    @Override
    @Transactional
    public void deleteTask(Long orgId, Long taskId) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));

        if (!task.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Task does not belong to the requested organization");
        }

        taskRepository.delete(task);
    }

    @Override
    @Transactional
    public TaskDto updateTaskPosition(Long orgId, Long taskId, TaskPositionUpdate request) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));

        if (!task.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Task does not belong to the requested organization");
        }

        task.setStatus(request.getStatus());
        task.setPosition(request.getPosition());
        
        Task saved = taskRepository.save(task);
        return mapToDto(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<CommentDto> getCommentsByTask(Long orgId, Long taskId) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));

        if (!task.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Task does not belong to the requested organization");
        }

        return commentRepository.findByTaskIdOrderByCreatedAtDesc(taskId).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public CommentDto addComment(Long orgId, Long taskId, Long userId, CommentCreateRequest request) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));

        if (!task.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Task does not belong to the requested organization");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Comment comment = Comment.builder()
                .content(request.getContent())
                .task(task)
                .user(user)
                .build();

        Comment saved = commentRepository.save(comment);
        return mapToDto(saved);
    }

    @Override
    @Transactional
    public void deleteComment(Long orgId, Long commentId, Long userId) {
        Comment comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new ResourceNotFoundException("Comment not found"));

        if (!comment.getTask().getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Comment does not belong to the requested organization");
        }

        if (!comment.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("You can only delete your own comments");
        }

        commentRepository.delete(comment);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AttachmentDto> getAttachmentsByTask(Long orgId, Long taskId) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));

        if (!task.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Task does not belong to the requested organization");
        }

        return attachmentRepository.findByTaskId(taskId).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public AttachmentDto addAttachment(Long orgId, Long taskId, Long userId, String fileName, String fileUrl, String fileType, Long fileSize) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));

        if (!task.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Task does not belong to the requested organization");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Attachment attachment = Attachment.builder()
                .fileName(fileName)
                .fileUrl(fileUrl)
                .fileType(fileType)
                .fileSize(fileSize)
                .task(task)
                .uploadedBy(user)
                .build();

        Attachment saved = attachmentRepository.save(attachment);
        return mapToDto(saved);
    }

    private TaskDto mapToDto(Task task) {
        return TaskDto.builder()
                .id(task.getId())
                .title(task.getTitle())
                .description(task.getDescription())
                .priority(task.getPriority())
                .status(task.getStatus())
                .dueDate(task.getDueDate())
                .estimatedHours(task.getEstimatedHours())
                .actualHours(task.getActualHours())
                .projectId(task.getProject().getId())
                .projectName(task.getProject().getName())
                .assigneeId(task.getAssignee() != null ? task.getAssignee().getId() : null)
                .assigneeName(task.getAssignee() != null ? task.getAssignee().getFirstName() + " " + task.getAssignee().getLastName() : null)
                .sprintId(task.getSprint() != null ? task.getSprint().getId() : null)
                .sprintName(task.getSprint() != null ? task.getSprint().getName() : null)
                .parentTaskId(task.getParentTask() != null ? task.getParentTask().getId() : null)
                .parentTaskTitle(task.getParentTask() != null ? task.getParentTask().getTitle() : null)
                .position(task.getPosition())
                .createdAt(task.getCreatedAt())
                .updatedAt(task.getUpdatedAt())
                .subtasks(task.getSubtasks() != null ? task.getSubtasks().stream().map(this::mapToDtoShort).collect(Collectors.toList()) : Collections.emptyList())
                .build();
    }

    private TaskDto mapToDtoShort(Task task) {
        return TaskDto.builder()
                .id(task.getId())
                .title(task.getTitle())
                .priority(task.getPriority())
                .status(task.getStatus())
                .dueDate(task.getDueDate())
                .position(task.getPosition())
                .build();
    }

    private CommentDto mapToDto(Comment comment) {
        return CommentDto.builder()
                .id(comment.getId())
                .content(comment.getContent())
                .taskId(comment.getTask().getId())
                .userId(comment.getUser().getId())
                .userName(comment.getUser().getFirstName() + " " + comment.getUser().getLastName())
                .userAvatar(comment.getUser().getAvatar())
                .createdAt(comment.getCreatedAt())
                .build();
    }

    private AttachmentDto mapToDto(Attachment attachment) {
        return AttachmentDto.builder()
                .id(attachment.getId())
                .fileName(attachment.getFileName())
                .fileUrl(attachment.getFileUrl())
                .fileType(attachment.getFileType())
                .fileSize(attachment.getFileSize())
                .taskId(attachment.getTask().getId())
                .uploadedById(attachment.getUploadedBy().getId())
                .uploadedByName(attachment.getUploadedBy().getFirstName() + " " + attachment.getUploadedBy().getLastName())
                .createdAt(attachment.getCreatedAt())
                .build();
    }
}
