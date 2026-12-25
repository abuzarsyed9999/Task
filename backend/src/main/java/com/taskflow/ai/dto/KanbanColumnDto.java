package com.taskflow.ai.dto;

import com.taskflow.ai.enums.TaskStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class KanbanColumnDto {
    private TaskStatus status;
    private String columnName;
    private List<TaskDto> tasks;
}
