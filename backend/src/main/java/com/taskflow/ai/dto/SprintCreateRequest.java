package com.taskflow.ai.dto;

import com.taskflow.ai.enums.SprintStatus;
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
public class SprintCreateRequest {

    @NotBlank(message = "Sprint name is required")
    @Size(max = 100)
    private String name;

    private String goal;

    @NotNull(message = "Start date is required")
    private LocalDate startDate;

    @NotNull(message = "End date is required")
    private LocalDate endDate;

    @NotNull(message = "Sprint status is required")
    private SprintStatus status;

    @NotNull(message = "Project ID is required")
    private Long projectId;
}
