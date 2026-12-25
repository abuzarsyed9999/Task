package com.taskflow.ai.repository;

import com.taskflow.ai.entity.Task;
import com.taskflow.ai.enums.TaskStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TaskRepository extends JpaRepository<Task, Long> {
    
    @Query("SELECT t FROM Task t WHERE t.project.organization.id = :orgId")
    Page<Task> findByOrganizationId(@Param("orgId") Long organizationId, Pageable pageable);
    
    List<Task> findByProjectId(Long projectId);
    
    List<Task> findByProjectIdAndStatus(Long projectId, TaskStatus status);
    
    List<Task> findByAssigneeId(Long assigneeId);
    
    List<Task> findBySprintId(Long sprintId);
    
    @Query("SELECT COALESCE(MAX(t.position), 0) FROM Task t WHERE t.project.id = :projectId AND t.status = :status")
    int findMaxPositionByProjectAndStatus(@Param("projectId") Long projectId, @Param("status") TaskStatus status);
}
