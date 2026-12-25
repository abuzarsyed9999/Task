package com.taskflow.ai.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MeetingSummaryDto {
    private String summary;
    private List<String> keyDecisions;
    private List<ActionItemDto> actionItems;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ActionItemDto {
        private String taskTitle;
        private String description;
        private String assignee;
        private String deadline;
    }
}
