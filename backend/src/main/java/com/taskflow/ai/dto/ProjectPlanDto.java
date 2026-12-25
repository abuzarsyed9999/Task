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
public class ProjectPlanDto {
    private List<PhasePlanDto> phases;
    private String suggestedTimeline;
    private List<String> suggestedTeamComposition;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PhasePlanDto {
        private String name;
        private String description;
        private List<ModulePlanDto> modules;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ModulePlanDto {
        private String name;
        private String description;
        private List<TaskPlanDto> tasks;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TaskPlanDto {
        private String title;
        private String description;
        private String priority; // LOW, MEDIUM, HIGH, CRITICAL
        private Double estimatedHours;
        private List<String> dependencies;
        private List<String> subtasks;
    }
}
