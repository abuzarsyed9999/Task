package com.taskflow.ai.controller;

import com.taskflow.ai.dto.*;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.service.AiService;
import com.taskflow.ai.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ai")
@Tag(name = "AI Service Intelligence", description = "Endpoints utilizing server-side generative Gemini AI to automate plan drafting, summarize meetings, check code quality, assess project health, generate status updates, and power the chat assistant.")
public class AiController {

    private final AiService aiService;
    private final AuthService authService;

    public AiController(AiService aiService, AuthService authService) {
        this.aiService = aiService;
        this.authService = authService;
    }

    @PostMapping("/generate-project-plan")
    @Operation(summary = "Generate AI-powered project plan", description = "Constructs an comprehensive set of milestones, epics, and suggested tasks based on a simple natural language project description.")
    @ApiResponse(responseCode = "200", description = "Project plan generated successfully")
    @ApiResponse(responseCode = "401", description = "Unauthorized")
    public ResponseEntity<ProjectPlanDto> generateProjectPlan(@Valid @RequestBody ProjectPlanRequest request) {
        User currentUser = authService.getCurrentUserProfile();
        ProjectPlanDto plan = aiService.generateProjectPlan(
                currentUser.getOrganization().getId(), request.getProjectDescription());
        return ResponseEntity.ok(plan);
    }

    @PostMapping("/generate-sprint")
    @Operation(summary = "Formulate AI sprint roadmap", description = "Proposes target sprint goals and partitions high-level scope items into executable sprint-ready tasks based on duration.")
    @ApiResponse(responseCode = "200", description = "Sprint roadmap formulated successfully")
    @ApiResponse(responseCode = "401", description = "Unauthorized")
    public ResponseEntity<SprintPlanDto> generateSprintPlan(@Valid @RequestBody SprintPlanRequest request) {
        User currentUser = authService.getCurrentUserProfile();
        SprintPlanDto plan = aiService.generateSprintPlan(
                currentUser.getOrganization().getId(), request.getProjectScope(), request.getSprintDuration());
        return ResponseEntity.ok(plan);
    }

    @PostMapping("/summarize-meeting")
    @Operation(summary = "Summarize collaborative meetings", description = "Extracts action items, key decisions, and general summaries from plain text meeting notes or transcripts.")
    @ApiResponse(responseCode = "200", description = "Transcript summarized successfully")
    @ApiResponse(responseCode = "401", description = "Unauthorized")
    public ResponseEntity<MeetingSummaryDto> summarizeMeeting(@Valid @RequestBody MeetingSummaryRequest request) {
        User currentUser = authService.getCurrentUserProfile();
        MeetingSummaryDto summary = aiService.summarizeMeeting(
                currentUser.getOrganization().getId(), request.getMeetingNotes());
        return ResponseEntity.ok(summary);
    }

    @PostMapping("/coding-assist")
    @Operation(summary = "AI development & debug assistant", description = "Examines code blocks or stack traces to provide optimizations, explanations, security audits, and quick fixes.")
    @ApiResponse(responseCode = "200", description = "Successfully analyzed code/errors")
    @ApiResponse(responseCode = "401", description = "Unauthorized")
    public ResponseEntity<CodeExplanationDto> codingAssistant(@Valid @RequestBody CodingAssistRequest request) {
        User currentUser = authService.getCurrentUserProfile();
        CodeExplanationDto explanation = aiService.codingAssistant(
                currentUser.getOrganization().getId(), request.getCodeOrError());
        return ResponseEntity.ok(explanation);
    }

    @GetMapping("/project-health/{projectId}")
    @Operation(summary = "Analyze active project safety metrics", description = "Evaluates timelines, backlog sizes, velocity fluctuations, and task completion percentages to outline risk levels.")
    @ApiResponse(responseCode = "200", description = "Successfully analyzed project state")
    @ApiResponse(responseCode = "401", description = "Unauthorized")
    public ResponseEntity<ProjectHealthDto> projectHealthAnalysis(@PathVariable Long projectId) {
        User currentUser = authService.getCurrentUserProfile();
        ProjectHealthDto health = aiService.projectHealthAnalysis(
                currentUser.getOrganization().getId(), projectId);
        return ResponseEntity.ok(health);
    }

    @PostMapping("/generate-report")
    @Operation(summary = "Generate automated status report", description = "Compiles recent task changes, active commits, and time logs into a daily standup-ready markdown format.")
    @ApiResponse(responseCode = "200", description = "Markdown report generated successfully")
    @ApiResponse(responseCode = "401", description = "Unauthorized")
    public ResponseEntity<StandupReportDto> generateDailyReport(@RequestBody ReportGenerationRequest request) {
        User currentUser = authService.getCurrentUserProfile();
        Long targetUserId = request.getUserId() != null ? request.getUserId() : currentUser.getId();
        StandupReportDto report = aiService.generateDailyReport(
                currentUser.getOrganization().getId(), targetUserId, request.getProjectId());
        return ResponseEntity.ok(report);
    }

    @PostMapping("/chat")
    @Operation(summary = "Interactive assistant conversation", description = "Handles interactive multi-turn chats inside the general workspace context, preserving state or relevant records.")
    @ApiResponse(responseCode = "200", description = "Response processed successfully")
    @ApiResponse(responseCode = "401", description = "Unauthorized")
    public ResponseEntity<AiChatResponse> aiChat(@Valid @RequestBody AiChatRequest request) {
        User currentUser = authService.getCurrentUserProfile();
        AiChatResponse response = aiService.aiChat(
                currentUser.getOrganization().getId(), request.getUserQuery(), request.getContext());
        return ResponseEntity.ok(response);
    }
}
