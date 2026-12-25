package com.taskflow.ai.repository;

import com.taskflow.ai.entity.Team;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TeamRepository extends JpaRepository<Team, Long> {
    List<Team> findByDepartmentOrganizationId(Long organizationId);
    List<Team> findByDepartmentId(Long departmentId);
}
