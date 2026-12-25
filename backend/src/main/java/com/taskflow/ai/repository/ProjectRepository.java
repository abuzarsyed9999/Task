package com.taskflow.ai.repository;

import com.taskflow.ai.entity.Project;
import com.taskflow.ai.enums.ProjectStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ProjectRepository extends JpaRepository<Project, Long> {
    Page<Project> findByOrganizationId(Long organizationId, Pageable pageable);
    List<Project> findByOrganizationIdAndStatus(Long organizationId, ProjectStatus status);
}
