package com.taskflow.ai.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TimeLogStartRequest {
    @NotNull(message = "Task ID is required")
    private Long taskId;
    private String description;
}
