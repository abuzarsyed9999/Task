package com.taskflow.ai.service;

import com.taskflow.ai.dto.KanbanBoardDto;
import com.taskflow.ai.dto.TaskDto;
import com.taskflow.ai.dto.TaskPositionUpdate;

public interface KanbanService {
    KanbanBoardDto getKanbanBoard(Long orgId, Long projectId);
    TaskDto moveTask(Long orgId, Long taskId, TaskPositionUpdate request);
}
