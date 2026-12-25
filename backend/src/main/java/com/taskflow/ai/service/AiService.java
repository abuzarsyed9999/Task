package com.taskflow.ai.service;

import com.taskflow.ai.dto.*;

public interface AiService {
    ProjectPlanDto generateProjectPlan(Long orgId, String projectDescription);
    SprintPlanDto generateSprintPlan(Long orgId, String projectScope, int sprintDuration);
    MeetingSummaryDto summarizeMeeting(Long orgId, String meetingNotes);
    CodeExplanationDto codingAssistant(Long orgId, String codeOrError);
    ProjectHealthDto projectHealthAnalysis(Long orgId, Long projectId);
    StandupReportDto generateDailyReport(Long orgId, Long userId, Long projectId);
    AiChatResponse aiChat(Long orgId, String userQuery, ProjectContext context);
}
