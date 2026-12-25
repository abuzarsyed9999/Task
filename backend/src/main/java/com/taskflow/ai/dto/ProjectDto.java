package com.taskflow.ai.dto;

import com.taskflow.ai.enums.ProjectStatus;
import com.taskflow.ai.enums.TaskPriority;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProjectDto {
    private Long id;
    private String name;
    private String description;
    private String objectives;
    private BigDecimal budget;
    private LocalDate startDate;
    private LocalDate endDate;
    private ProjectStatus status;
    private TaskPriority priority;
    private String category;
    private String tags;
    private Long organizationId;
    private Long managerId;
    private String managerName;
    private Long teamId;
    private String teamName;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
