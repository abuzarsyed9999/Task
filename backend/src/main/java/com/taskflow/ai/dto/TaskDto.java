package com.taskflow.ai.dto;

import com.taskflow.ai.enums.TaskPriority;
import com.taskflow.ai.enums.TaskStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TaskDto {
    private Long id;
    private String title;
    private String description;
    private TaskPriority priority;
    private TaskStatus status;
    private LocalDate dueDate;
    private Double estimatedHours;
    private Double actualHours;
    private Long projectId;
    private String projectName;
    private Long assigneeId;
    private String assigneeName;
    private Long sprintId;
    private String sprintName;
    private Long parentTaskId;
    private String parentTaskTitle;
    private Integer position;
    private List<TaskDto> subtasks;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
