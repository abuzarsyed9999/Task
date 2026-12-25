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
public class SprintPlanDto {
    private String sprintGoal;
    private double totalStoryPoints;
    private List<UserStoryDto> stories;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UserStoryDto {
        private String title;
        private String description;
        private Integer storyPoints;
        private String priority; // LOW, MEDIUM, HIGH, CRITICAL
        private List<String> acceptanceCriteria;
        private List<String> tasks;
    }
}
