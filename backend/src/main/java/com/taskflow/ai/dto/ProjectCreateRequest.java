package com.taskflow.ai.dto;

import com.taskflow.ai.enums.ProjectStatus;
import com.taskflow.ai.enums.TaskPriority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProjectCreateRequest {

    @NotBlank(message = "Project name is required")
    @Size(max = 100)
    private String name;

    private String description;
    private String objectives;
    private BigDecimal budget;
    private LocalDate startDate;
    private LocalDate endDate;

    @NotNull(message = "Status is required")
    private ProjectStatus status;

    @NotNull(message = "Priority is required")
    private TaskPriority priority;

    private String category;
    private String tags;
    private Long managerId;
    private Long teamId;
}
