package com.taskflow.ai.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TimeLogManualRequest {

    @NotNull(message = "Task ID is required")
    private Long taskId;

    private String description;

    @NotNull(message = "Duration is required")
    @DecimalMin(value = "0.01", message = "Duration must be positive")
    private Double duration; // in hours

    @NotNull(message = "Date is required")
    @PastOrPresent(message = "Date cannot be in the future")
    private LocalDate date;
}
