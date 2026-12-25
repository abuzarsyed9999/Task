package com.taskflow.ai.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MeetingSummaryRequest {
    @NotBlank(message = "Meeting notes cannot be blank")
    private String meetingNotes;
}
