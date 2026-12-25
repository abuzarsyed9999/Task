package com.taskflow.ai.controller;

import com.taskflow.ai.dto.CalendarEventDto;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.service.AuthService;
import com.taskflow.ai.service.CalendarService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/calendar")
@Tag(name = "Calendar Management", description = "Endpoints for fetching unified organization/workspace calendar events within a date range.")
public class CalendarController {

    private final CalendarService calendarService;
    private final AuthService authService;

    public CalendarController(CalendarService calendarService, AuthService authService) {
        this.calendarService = calendarService;
        this.authService = authService;
    }

    @GetMapping("/events")
    @Operation(summary = "Get calendar events", description = "Retrieves workspace-wide tasks and milestones scheduled within the specified start and end date boundaries.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved list of calendar events")
    @ApiResponse(responseCode = "401", description = "Unauthorized")
    public ResponseEntity<List<CalendarEventDto>> getEvents(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end) {
        User currentUser = authService.getCurrentUserProfile();

        // If not specified, default to start of current month and end of next month
        LocalDate targetStart = start != null ? start : LocalDate.now().minusMonths(1).withDayOfMonth(1);
        LocalDate targetEnd = end != null ? end : LocalDate.now().plusMonths(2).withDayOfMonth(1).minusDays(1);

        List<CalendarEventDto> events = calendarService.getCalendarEvents(
                currentUser.getOrganization().getId(), targetStart, targetEnd);
        return ResponseEntity.ok(events);
    }
}
