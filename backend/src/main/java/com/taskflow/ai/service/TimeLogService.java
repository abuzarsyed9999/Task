package com.taskflow.ai.service;

import com.taskflow.ai.dto.*;

import java.time.LocalDate;
import java.util.List;

public interface TimeLogService {
    TimeLogDto startTimer(Long orgId, Long userId, TimeLogStartRequest request);
    TimeLogDto stopTimer(Long orgId, Long userId, Long timeLogId);
    TimeLogDto addManualEntry(Long orgId, Long userId, TimeLogManualRequest request);
    
    TimesheetDto getWeeklyTimesheet(Long orgId, Long userId, LocalDate refDate);
    TimesheetDto getMonthlyTimesheet(Long orgId, Long userId, LocalDate refDate);
    
    ProjectTimeSpentDto getTimeSpentOnProject(Long orgId, Long projectId);
}
