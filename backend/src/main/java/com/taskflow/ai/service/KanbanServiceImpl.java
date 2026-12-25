package com.taskflow.ai.service;

import com.taskflow.ai.dto.KanbanBoardDto;
import com.taskflow.ai.dto.KanbanColumnDto;
import com.taskflow.ai.dto.TaskDto;
import com.taskflow.ai.dto.TaskPositionUpdate;
import com.taskflow.ai.entity.Project;
import com.taskflow.ai.entity.Task;
import com.taskflow.ai.enums.TaskStatus;
import com.taskflow.ai.exception.ResourceNotFoundException;
import com.taskflow.ai.repository.ProjectRepository;
import com.taskflow.ai.repository.TaskRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class KanbanServiceImpl implements KanbanService {

    private final ProjectRepository projectRepository;
    private final TaskRepository taskRepository;

    public KanbanServiceImpl(ProjectRepository projectRepository, TaskRepository taskRepository) {
        this.projectRepository = projectRepository;
        this.taskRepository = taskRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public KanbanBoardDto getKanbanBoard(Long orgId, Long projectId) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found with ID: " + projectId));

        if (!project.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Project does not belong to the requested organization");
        }

        List<Task> tasks = taskRepository.findByProjectId(projectId);
        Map<TaskStatus, List<Task>> tasksByStatus = tasks.stream()
                .collect(Collectors.groupingBy(Task::getStatus));

        List<KanbanColumnDto> columns = new ArrayList<>();
        for (TaskStatus status : TaskStatus.values()) {
            List<Task> statusTasks = tasksByStatus.getOrDefault(status, new ArrayList<>());
            // Sort tasks by position ascending
            statusTasks.sort((t1, t2) -> {
                Integer p1 = t1.getPosition() != null ? t1.getPosition() : 0;
                Integer p2 = t2.getPosition() != null ? t2.getPosition() : 0;
                return p1.compareTo(p2);
            });

            List<TaskDto> taskDtos = statusTasks.stream()
                    .map(this::mapToTaskDto)
                    .collect(Collectors.toList());

            columns.add(KanbanColumnDto.builder()
                    .status(status)
                    .columnName(status.name())
                    .tasks(taskDtos)
                    .build());
        }

        return KanbanBoardDto.builder()
                .projectId(projectId)
                .projectName(project.getName())
                .columns(columns)
                .build();
    }

    @Override
    @Transactional
    public TaskDto moveTask(Long orgId, Long taskId, TaskPositionUpdate request) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found with ID: " + taskId));

        if (!task.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Task does not belong to the requested organization");
        }

        task.setStatus(request.getStatus());
        task.setPosition(request.getPosition());
        
        Task saved = taskRepository.save(task);
        return mapToTaskDto(saved);
    }

    private TaskDto mapToTaskDto(Task task) {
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
                .position(task.getPosition())
                .createdAt(task.getCreatedAt())
                .updatedAt(task.getUpdatedAt())
                .build();
    }
}
