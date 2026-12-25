package com.taskflow.ai.service;

import com.taskflow.ai.dto.BurndownPointDto;
import com.taskflow.ai.dto.SprintCreateRequest;
import com.taskflow.ai.dto.SprintDto;
import com.taskflow.ai.dto.TaskDto;
import com.taskflow.ai.entity.Project;
import com.taskflow.ai.entity.Sprint;
import com.taskflow.ai.entity.Task;
import com.taskflow.ai.enums.TaskStatus;
import com.taskflow.ai.exception.ResourceNotFoundException;
import com.taskflow.ai.repository.ProjectRepository;
import com.taskflow.ai.repository.SprintRepository;
import com.taskflow.ai.repository.TaskRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class SprintServiceImpl implements SprintService {

    private final SprintRepository sprintRepository;
    private final ProjectRepository projectRepository;
    private final TaskRepository taskRepository;

    public SprintServiceImpl(SprintRepository sprintRepository,
                             ProjectRepository projectRepository,
                             TaskRepository taskRepository) {
        this.sprintRepository = sprintRepository;
        this.projectRepository = projectRepository;
        this.taskRepository = taskRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public List<SprintDto> getSprintsByProject(Long orgId, Long projectId) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found with ID: " + projectId));
        
        if (!project.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Project does not belong to the requested organization");
        }

        return sprintRepository.findByProjectId(projectId).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public SprintDto getSprintById(Long orgId, Long sprintId) {
        Sprint sprint = sprintRepository.findById(sprintId)
                .orElseThrow(() -> new ResourceNotFoundException("Sprint not found with ID: " + sprintId));

        if (!sprint.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Sprint does not belong to the requested organization");
        }

        return mapToDto(sprint);
    }

    @Override
    @Transactional
    public SprintDto createSprint(Long orgId, SprintCreateRequest request) {
        Project project = projectRepository.findById(request.getProjectId())
                .orElseThrow(() -> new ResourceNotFoundException("Project not found"));

        if (!project.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Project does not belong to the requested organization");
        }

        Sprint sprint = Sprint.builder()
                .name(request.getName())
                .goal(request.getGoal())
                .startDate(request.getStartDate())
                .endDate(request.getEndDate())
                .status(request.getStatus())
                .project(project)
                .build();

        Sprint saved = sprintRepository.save(sprint);
        return mapToDto(saved);
    }

    @Override
    @Transactional
    public SprintDto updateSprint(Long orgId, Long sprintId, SprintCreateRequest request) {
        Sprint sprint = sprintRepository.findById(sprintId)
                .orElseThrow(() -> new ResourceNotFoundException("Sprint not found"));

        if (!sprint.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Sprint does not belong to the requested organization");
        }

        sprint.setName(request.getName());
        sprint.setGoal(request.getGoal());
        sprint.setStartDate(request.getStartDate());
        sprint.setEndDate(request.getEndDate());
        sprint.setStatus(request.getStatus());

        Sprint saved = sprintRepository.save(sprint);
        return mapToDto(saved);
    }

    @Override
    @Transactional
    public void deleteSprint(Long orgId, Long sprintId) {
        Sprint sprint = sprintRepository.findById(sprintId)
                .orElseThrow(() -> new ResourceNotFoundException("Sprint not found"));

        if (!sprint.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Sprint does not belong to the requested organization");
        }

        // Dissociate tasks first
        List<Task> tasks = taskRepository.findBySprintId(sprintId);
        for (Task task : tasks) {
            task.setSprint(null);
            taskRepository.save(task);
        }

        sprintRepository.delete(sprint);
    }

    @Override
    @Transactional
    public void assignTasksToSprint(Long orgId, Long sprintId, List<Long> taskIds) {
        Sprint sprint = sprintRepository.findById(sprintId)
                .orElseThrow(() -> new ResourceNotFoundException("Sprint not found"));

        if (!sprint.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Sprint does not belong to the requested organization");
        }

        for (Long taskId : taskIds) {
            Task task = taskRepository.findById(taskId)
                    .orElseThrow(() -> new ResourceNotFoundException("Task not found with ID: " + taskId));
            
            if (!task.getProject().getOrganization().getId().equals(orgId)) {
                throw new IllegalArgumentException("Task " + taskId + " does not belong to the organization");
            }
            task.setSprint(sprint);
            taskRepository.save(task);
        }
    }

    @Override
    @Transactional
    public void removeTasksFromSprint(Long orgId, List<Long> taskIds) {
        for (Long taskId : taskIds) {
            Task task = taskRepository.findById(taskId)
                    .orElseThrow(() -> new ResourceNotFoundException("Task not found with ID: " + taskId));
            
            if (!task.getProject().getOrganization().getId().equals(orgId)) {
                throw new IllegalArgumentException("Task " + taskId + " does not belong to the organization");
            }
            task.setSprint(null);
            taskRepository.save(task);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<TaskDto> getTasksInSprint(Long orgId, Long sprintId) {
        Sprint sprint = sprintRepository.findById(sprintId)
                .orElseThrow(() -> new ResourceNotFoundException("Sprint not found"));

        if (!sprint.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Sprint does not belong to the requested organization");
        }

        return taskRepository.findBySprintId(sprintId).stream()
                .map(this::mapToTaskDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public double calculateSprintVelocity(Long orgId, Long sprintId) {
        Sprint sprint = sprintRepository.findById(sprintId)
                .orElseThrow(() -> new ResourceNotFoundException("Sprint not found"));

        if (!sprint.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Sprint does not belong to the requested organization");
        }

        List<Task> tasks = taskRepository.findBySprintId(sprintId);
        return tasks.stream()
                .filter(t -> t.getStatus() == TaskStatus.DONE)
                .mapToDouble(t -> t.getEstimatedHours() != null ? t.getEstimatedHours() : 0.0)
                .sum();
    }

    @Override
    @Transactional(readOnly = true)
    public List<BurndownPointDto> getSprintBurndownData(Long orgId, Long sprintId) {
        Sprint sprint = sprintRepository.findById(sprintId)
                .orElseThrow(() -> new ResourceNotFoundException("Sprint not found"));

        if (!sprint.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Sprint does not belong to the requested organization");
        }

        LocalDate start = sprint.getStartDate();
        LocalDate end = sprint.getEndDate();
        
        if (start == null || end == null || !end.isAfter(start)) {
            return Collections.emptyList();
        }

        List<Task> tasks = taskRepository.findBySprintId(sprintId);
        double totalEstimatedHours = tasks.stream()
                .mapToDouble(t -> t.getEstimatedHours() != null ? t.getEstimatedHours() : 0.0)
                .sum();

        long totalDays = ChronoUnit.DAYS.between(start, end);
        if (totalDays <= 0) totalDays = 1;

        List<BurndownPointDto> burndownList = new ArrayList<>();

        for (LocalDate date = start; !date.isAfter(end); date = date.plusDays(1)) {
            long daysPassed = ChronoUnit.DAYS.between(start, date);
            double idealRemaining = totalEstimatedHours * (1.0 - ((double) daysPassed / totalDays));
            if (idealRemaining < 0) idealRemaining = 0.0;

            final LocalDate currentDate = date;
            // Sum hours of tasks that are NOT DONE, or were completed after this date
            double actualRemaining = tasks.stream()
                    .filter(t -> {
                        if (t.getStatus() != TaskStatus.DONE) {
                            return true;
                        }
                        // If it is DONE, check completion date (fall back to updatedAt)
                        LocalDate completionDate = t.getUpdatedAt() != null ? t.getUpdatedAt().toLocalDate() : LocalDate.now();
                        return completionDate.isAfter(currentDate);
                    })
                    .mapToDouble(t -> t.getEstimatedHours() != null ? t.getEstimatedHours() : 0.0)
                    .sum();

            burndownList.add(BurndownPointDto.builder()
                    .date(date)
                    .remainingHours(actualRemaining)
                    .idealRemainingHours(idealRemaining)
                    .build());
        }

        return burndownList;
    }

    private SprintDto mapToDto(Sprint sprint) {
        return SprintDto.builder()
                .id(sprint.getId())
                .name(sprint.getName())
                .goal(sprint.getGoal())
                .startDate(sprint.getStartDate())
                .endDate(sprint.getEndDate())
                .status(sprint.getStatus())
                .projectId(sprint.getProject().getId())
                .projectName(sprint.getProject().getName())
                .createdAt(sprint.getCreatedAt())
                .updatedAt(sprint.getUpdatedAt())
                .build();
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
