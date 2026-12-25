package com.taskflow.ai.service;

import com.taskflow.ai.dto.CalendarEventDto;

import java.time.LocalDate;
import java.util.List;

public interface CalendarService {
    List<CalendarEventDto> getCalendarEvents(Long orgId, LocalDate start, LocalDate end);
}
