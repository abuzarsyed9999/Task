package com.taskflow.ai.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TimeLogDto {
    private Long id;
    private String description;
    private LocalDateTime startTime;
    private LocalDateTime endTime;
    private Double duration; // Duration in hours
    private LocalDate date;
    private Long taskId;
    private String taskTitle;
    private Long projectId;
    private String projectName;
    private Long userId;
    private String userName;
    private LocalDateTime createdAt;
}
