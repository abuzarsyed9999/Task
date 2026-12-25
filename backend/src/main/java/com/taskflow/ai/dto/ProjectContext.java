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
public class ProjectContext {
    private Long projectId;
    private String projectName;
    private String projectDescription;
    private List<TaskDto> tasks;
}
