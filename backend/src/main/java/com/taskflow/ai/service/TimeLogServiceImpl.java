package com.taskflow.ai.service;

import com.taskflow.ai.dto.*;
import com.taskflow.ai.entity.Project;
import com.taskflow.ai.entity.Task;
import com.taskflow.ai.entity.TimeLog;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.exception.ResourceNotFoundException;
import com.taskflow.ai.repository.ProjectRepository;
import com.taskflow.ai.repository.TaskRepository;
import com.taskflow.ai.repository.TimeLogRepository;
import com.taskflow.ai.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class TimeLogServiceImpl implements TimeLogService {

    private final TimeLogRepository timeLogRepository;
    private final TaskRepository taskRepository;
    private final UserRepository userRepository;
    private final ProjectRepository projectRepository;

    public TimeLogServiceImpl(TimeLogRepository timeLogRepository,
                              TaskRepository taskRepository,
                              UserRepository userRepository,
                              ProjectRepository projectRepository) {
        this.timeLogRepository = timeLogRepository;
        this.taskRepository = taskRepository;
        this.userRepository = userRepository;
        this.projectRepository = projectRepository;
    }

    @Override
    @Transactional
    public TimeLogDto startTimer(Long orgId, Long userId, TimeLogStartRequest request) {
        Task task = taskRepository.findById(request.getTaskId())
                .orElseThrow(() -> new ResourceNotFoundException("Task not found with ID: " + request.getTaskId()));

        if (!task.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Task does not belong to the requested organization");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        // If there's an active timer, stop it first
        Optional<TimeLog> activeTimer = timeLogRepository.findActiveTimeLogByUserId(userId);
        if (activeTimer.isPresent()) {
            stopTimer(orgId, userId, activeTimer.get().getId());
        }

        TimeLog timeLog = TimeLog.builder()
                .description(request.getDescription() != null ? request.getDescription() : "Work on: " + task.getTitle())
                .startTime(LocalDateTime.now())
                .duration(0.0)
                .date(LocalDate.now())
                .task(task)
                .user(user)
                .build();

        TimeLog saved = timeLogRepository.save(timeLog);
        return mapToDto(saved);
    }

    @Override
    @Transactional
    public TimeLogDto stopTimer(Long orgId, Long userId, Long timeLogId) {
        TimeLog log = timeLogRepository.findById(timeLogId)
                .orElseThrow(() -> new ResourceNotFoundException("Time log not found"));

        if (!log.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("You cannot stop someone else's timer");
        }

        if (log.getEndTime() != null) {
            throw new IllegalArgumentException("Timer is already stopped");
        }

        LocalDateTime end = LocalDateTime.now();
        log.setEndTime(end);

        double seconds = ChronoUnit.SECONDS.between(log.getStartTime(), end);
        double durationHours = seconds / 3600.0;
        // round to 2 decimal places
        durationHours = Math.round(durationHours * 100.0) / 100.0;
        if (durationHours < 0.01) {
            durationHours = 0.01; // minimum logged time
        }
        log.setDuration(durationHours);

        TimeLog saved = timeLogRepository.save(log);

        // Update actual hours on task
        Task task = log.getTask();
        task.setActualHours((task.getActualHours() != null ? task.getActualHours() : 0.0) + durationHours);
        taskRepository.save(task);

        return mapToDto(saved);
    }

    @Override
    @Transactional
    public TimeLogDto addManualEntry(Long orgId, Long userId, TimeLogManualRequest request) {
        Task task = taskRepository.findById(request.getTaskId())
                .orElseThrow(() -> new ResourceNotFoundException("Task not found with ID: " + request.getTaskId()));

        if (!task.getProject().getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Task does not belong to the requested organization");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        LocalDateTime start = request.getDate().atStartOfDay();
        LocalDateTime end = start.plusMinutes((long) (request.getDuration() * 60.0));

        TimeLog log = TimeLog.builder()
                .description(request.getDescription())
                .startTime(start)
                .endTime(end)
                .duration(request.getDuration())
                .date(request.getDate())
                .task(task)
                .user(user)
                .build();

        TimeLog saved = timeLogRepository.save(log);

        // Update actual hours on task
        task.setActualHours((task.getActualHours() != null ? task.getActualHours() : 0.0) + request.getDuration());
        taskRepository.save(task);

        return mapToDto(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public TimesheetDto getWeeklyTimesheet(Long orgId, Long userId, LocalDate refDate) {
        LocalDate startOfWeek = refDate.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate endOfWeek = refDate.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY));

        List<TimeLog> logs = timeLogRepository.findByUserIdAndDateBetween(userId, startOfWeek, endOfWeek);
        
        double totalHours = logs.stream()
                .filter(l -> l.getDuration() != null)
                .mapToDouble(TimeLog::getDuration)
                .sum();

        List<TimeLogDto> dtos = logs.stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());

        return TimesheetDto.builder()
                .totalHours(totalHours)
                .logs(dtos)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public TimesheetDto getMonthlyTimesheet(Long orgId, Long userId, LocalDate refDate) {
        LocalDate startOfMonth = refDate.with(TemporalAdjusters.firstDayOfMonth());
        LocalDate endOfMonth = refDate.with(TemporalAdjusters.lastDayOfMonth());

        List<TimeLog> logs = timeLogRepository.findByUserIdAndDateBetween(userId, startOfMonth, endOfMonth);

        double totalHours = logs.stream()
                .filter(l -> l.getDuration() != null)
                .mapToDouble(TimeLog::getDuration)
                .sum();

        List<TimeLogDto> dtos = logs.stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());

        return TimesheetDto.builder()
                .totalHours(totalHours)
                .logs(dtos)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public ProjectTimeSpentDto getTimeSpentOnProject(Long orgId, Long projectId) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found with ID: " + projectId));

        if (!project.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Project does not belong to the requested organization");
        }

        Double totalHours = timeLogRepository.getTotalDurationByProjectId(projectId);
        return ProjectTimeSpentDto.builder()
                .projectId(projectId)
                .projectName(project.getName())
                .totalHours(totalHours != null ? totalHours : 0.0)
                .build();
    }

    private TimeLogDto mapToDto(TimeLog log) {
        return TimeLogDto.builder()
                .id(log.getId())
                .description(log.getDescription())
                .startTime(log.getStartTime())
                .endTime(log.getEndTime())
                .duration(log.getDuration())
                .date(log.getDate())
                .taskId(log.getTask().getId())
                .taskTitle(log.getTask().getTitle())
                .projectId(log.getTask().getProject().getId())
                .projectName(log.getTask().getProject().getName())
                .userId(log.getUser().getId())
                .userName(log.getUser().getFirstName() + " " + log.getUser().getLastName())
                .createdAt(log.getCreatedAt())
                .build();
    }
}
