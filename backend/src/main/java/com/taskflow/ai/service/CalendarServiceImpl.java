package com.taskflow.ai.service;

import com.taskflow.ai.dto.CalendarEventDto;
import com.taskflow.ai.entity.Project;
import com.taskflow.ai.entity.Sprint;
import com.taskflow.ai.entity.Task;
import com.taskflow.ai.enums.TaskPriority;
import com.taskflow.ai.repository.ProjectRepository;
import com.taskflow.ai.repository.SprintRepository;
import com.taskflow.ai.repository.TaskRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class CalendarServiceImpl implements CalendarService {

    private final TaskRepository taskRepository;
    private final SprintRepository sprintRepository;
    private final ProjectRepository projectRepository;

    public CalendarServiceImpl(TaskRepository taskRepository,
                               SprintRepository sprintRepository,
                               ProjectRepository projectRepository) {
        this.taskRepository = taskRepository;
        this.sprintRepository = sprintRepository;
        this.projectRepository = projectRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public List<CalendarEventDto> getCalendarEvents(Long orgId, LocalDate start, LocalDate end) {
        List<CalendarEventDto> events = new ArrayList<>();

        // 1. Fetch Sprints overlapping with the range
        List<Project> allProjects = projectRepository.findAll().stream()
                .filter(p -> p.getOrganization().getId().equals(orgId))
                .collect(Collectors.toList());

        for (Project proj : allProjects) {
            List<Sprint> sprints = sprintRepository.findByProjectId(proj.getId());
            for (Sprint sprint : sprints) {
                if (sprint.getStartDate() != null && sprint.getEndDate() != null) {
                    // Check overlap: sprint.startDate <= end AND sprint.endDate >= start
                    if (!sprint.getStartDate().isAfter(end) && !sprint.getEndDate().isBefore(start)) {
                        events.add(CalendarEventDto.builder()
                                .id("SPRINT-" + sprint.getId())
                                .title("[Sprint] " + sprint.getName())
                                .description(sprint.getGoal())
                                .start(LocalDateTime.of(sprint.getStartDate(), LocalTime.MIN))
                                .end(LocalDateTime.of(sprint.getEndDate(), LocalTime.MAX))
                                .type("SPRINT")
                                .entityId(sprint.getId())
                                .color("#10B981") // Emerald Green
                                .build());
                    }
                }
            }
        }

        // 2. Fetch Tasks with due dates within the range
        // Get all tasks of the organization
        // We can load them from taskRepository or filter them
        List<Task> allTasks = taskRepository.findAll().stream()
                .filter(t -> t.getProject().getOrganization().getId().equals(orgId))
                .collect(Collectors.toList());

        for (Task task : allTasks) {
            if (task.getDueDate() != null) {
                LocalDate due = task.getDueDate();
                if (!due.isBefore(start) && !due.isAfter(end)) {
                    String color = "#4F46E5"; // default Indigo
                    if (task.getPriority() == TaskPriority.HIGH) {
                        color = "#EF4444"; // Red
                    } else if (task.getPriority() == TaskPriority.CRITICAL || task.getPriority() == TaskPriority.URGENT) {
                        color = "#7F1D1D"; // Dark Red
                    } else if (task.getPriority() == TaskPriority.MEDIUM) {
                        color = "#F59E0B"; // Amber
                    } else if (task.getPriority() == TaskPriority.LOW) {
                        color = "#3B82F6"; // Blue
                    }

                    events.add(CalendarEventDto.builder()
                            .id("TASK-" + task.getId())
                            .title("[Task] " + task.getTitle())
                            .description(task.getDescription())
                            .start(LocalDateTime.of(due, LocalTime.of(9, 0)))
                            .end(LocalDateTime.of(due, LocalTime.of(17, 0)))
                            .type("TASK")
                            .entityId(task.getId())
                            .color(color)
                            .build());
                }
            }
        }

        return events;
    }
}
