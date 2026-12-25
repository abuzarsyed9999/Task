package com.taskflow.ai.repository;

import com.taskflow.ai.entity.TimeLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface TimeLogRepository extends JpaRepository<TimeLog, Long> {
    List<TimeLog> findByUserIdAndDateBetween(Long userId, LocalDate startDate, LocalDate endDate);
    List<TimeLog> findByTaskId(Long taskId);
    
    @Query("SELECT t FROM TimeLog t WHERE t.user.id = :userId AND t.endTime IS NULL")
    Optional<TimeLog> findActiveTimeLogByUserId(@Param("userId") Long userId);

    @Query("SELECT SUM(t.duration) FROM TimeLog t WHERE t.task.project.id = :projectId")
    Double getTotalDurationByProjectId(@Param("projectId") Long projectId);
}
