package com.taskflow.ai.controller;

import com.taskflow.ai.dto.*;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.service.AuthService;
import com.taskflow.ai.service.TimeLogService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/timelogs")
@Tag(name = "Time Tracking", description = "Endpoints for starting/stopping work session timers, submitting manual labor timesheet entries, and assembling weekly or project-specific time spent reports.")
public class TimeLogController {

    private final TimeLogService timeLogService;
    private final AuthService authService;

    public TimeLogController(TimeLogService timeLogService, AuthService authService) {
        this.timeLogService = timeLogService;
        this.authService = authService;
    }

    @PostMapping("/start")
    @Operation(summary = "Start work timer", description = "Registers an active running work timer session associated with a specific task.")
    @ApiResponse(responseCode = "201", description = "Timer started successfully")
    public ResponseEntity<TimeLogDto> startTimer(@Valid @RequestBody TimeLogStartRequest request) {
        User currentUser = authService.getCurrentUserProfile();
        TimeLogDto log = timeLogService.startTimer(
                currentUser.getOrganization().getId(), currentUser.getId(), request);
        return new ResponseEntity<>(log, HttpStatus.CREATED);
    }

    @PostMapping("/{id}/stop")
    @Operation(summary = "Stop work timer", description = "Stops the specified running work session timer and registers calculated duration.")
    @ApiResponse(responseCode = "200", description = "Timer stopped successfully")
    @ApiResponse(responseCode = "404", description = "Running timer session not found")
    public ResponseEntity<TimeLogDto> stopTimer(@PathVariable Long id) {
        User currentUser = authService.getCurrentUserProfile();
        TimeLogDto log = timeLogService.stopTimer(
                currentUser.getOrganization().getId(), currentUser.getId(), id);
        return ResponseEntity.ok(log);
    }

    @PostMapping("/manual")
    @Operation(summary = "Submit manual timesheet log", description = "Manually declares completed work hours on a task, with dedicated descriptions.")
    @ApiResponse(responseCode = "201", description = "Time log created successfully")
    public ResponseEntity<TimeLogDto> addManualEntry(@Valid @RequestBody TimeLogManualRequest request) {
        User currentUser = authService.getCurrentUserProfile();
        TimeLogDto log = timeLogService.addManualEntry(
                currentUser.getOrganization().getId(), currentUser.getId(), request);
        return new ResponseEntity<>(log, HttpStatus.CREATED);
    }

    @GetMapping("/weekly")
    @Operation(summary = "Get weekly timesheet details", description = "Summarizes spent work hours grouped by day of the week, relative to a reference Monday date.")
    @ApiResponse(responseCode = "200", description = "Successfully assembled weekly timesheet report")
    public ResponseEntity<TimesheetDto> getWeeklyTimesheet(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate refDate) {
        User currentUser = authService.getCurrentUserProfile();
        LocalDate targetDate = refDate != null ? refDate : LocalDate.now();
        TimesheetDto timesheet = timeLogService.getWeeklyTimesheet(
                currentUser.getOrganization().getId(), currentUser.getId(), targetDate);
        return ResponseEntity.ok(timesheet);
    }

    @GetMapping("/monthly")
    @Operation(summary = "Get monthly timesheet details", description = "Summarizes spent work hours grouped sequentially, relative to a reference month date.")
    @ApiResponse(responseCode = "200", description = "Successfully assembled monthly timesheet report")
    public ResponseEntity<TimesheetDto> getMonthlyTimesheet(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate refDate) {
        User currentUser = authService.getCurrentUserProfile();
        LocalDate targetDate = refDate != null ? refDate : LocalDate.now();
        TimesheetDto timesheet = timeLogService.getMonthlyTimesheet(
                currentUser.getOrganization().getId(), currentUser.getId(), targetDate);
        return ResponseEntity.ok(timesheet);
    }

    @GetMapping("/project/{projectId}")
    @Operation(summary = "Get aggregate project time spent", description = "Assembles the complete sum of tracked durations spent by all employees under this project ID.")
    @ApiResponse(responseCode = "200", description = "Successfully fetched project summary statistics")
    public ResponseEntity<ProjectTimeSpentDto> getTimeSpentOnProject(@PathVariable Long projectId) {
        User currentUser = authService.getCurrentUserProfile();
        ProjectTimeSpentDto dto = timeLogService.getTimeSpentOnProject(
                currentUser.getOrganization().getId(), projectId);
        return ResponseEntity.ok(dto);
    }
}
