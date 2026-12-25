package com.taskflow.ai.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SprintPlanRequest {
    @NotBlank(message = "Project scope cannot be blank")
    private String projectScope;

    @Min(value = 1, message = "Sprint duration must be at least 1 day")
    private int sprintDuration; // in days
}
