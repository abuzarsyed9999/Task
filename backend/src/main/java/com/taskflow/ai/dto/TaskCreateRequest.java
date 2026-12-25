package com.taskflow.ai.dto;

import com.taskflow.ai.enums.TaskPriority;
import com.taskflow.ai.enums.TaskStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TaskCreateRequest {

    @NotBlank(message = "Task title is required")
    @Size(max = 150)
    private String title;

    private String description;

    @NotNull(message = "Priority is required")
    private TaskPriority priority;

    @NotNull(message = "Status is required")
    private TaskStatus status;

    private LocalDate dueDate;
    private Double estimatedHours;
    private Double actualHours;

    @NotNull(message = "Project ID is required")
    private Long projectId;

    private Long assigneeId;
    private Long sprintId;
    private Long parentTaskId;
}
