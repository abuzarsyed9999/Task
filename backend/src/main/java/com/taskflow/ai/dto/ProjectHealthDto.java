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
public class ProjectHealthDto {
    private int healthScore; // 0-100
    private String statusSummary;
    private List<String> delayRisks;
    private List<String> workloadBottlenecks;
    private List<String> recommendations;
}
