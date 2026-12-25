package com.taskflow.ai.dto;

import com.taskflow.ai.enums.TaskStatus;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TaskPositionUpdate {

    @NotNull(message = "Task Status is required")
    private TaskStatus status;

    @NotNull(message = "Position is required")
    private Integer position;
}
