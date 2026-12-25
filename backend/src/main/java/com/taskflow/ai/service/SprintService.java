package com.taskflow.ai.service;

import com.taskflow.ai.dto.BurndownPointDto;
import com.taskflow.ai.dto.SprintCreateRequest;
import com.taskflow.ai.dto.SprintDto;
import com.taskflow.ai.dto.TaskDto;

import java.util.List;

public interface SprintService {
    List<SprintDto> getSprintsByProject(Long orgId, Long projectId);
    SprintDto getSprintById(Long orgId, Long sprintId);
    SprintDto createSprint(Long orgId, SprintCreateRequest request);
    SprintDto updateSprint(Long orgId, Long sprintId, SprintCreateRequest request);
    void deleteSprint(Long orgId, Long sprintId);

    // Sprint Planning & Task management
    void assignTasksToSprint(Long orgId, Long sprintId, List<Long> taskIds);
    void removeTasksFromSprint(Long orgId, List<Long> taskIds);
    List<TaskDto> getTasksInSprint(Long orgId, Long sprintId);

    // Agile Velocity & Burndown
    double calculateSprintVelocity(Long orgId, Long sprintId);
    List<BurndownPointDto> getSprintBurndownData(Long orgId, Long sprintId);
}
