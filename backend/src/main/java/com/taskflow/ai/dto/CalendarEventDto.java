package com.taskflow.ai.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CalendarEventDto {
    private String id; // format: {type}-{id}
    private String title;
    private String description;
    private LocalDateTime start;
    private LocalDateTime end;
    private String type; // e.g. "TASK", "SPRINT"
    private Long entityId;
    private String color;
}
