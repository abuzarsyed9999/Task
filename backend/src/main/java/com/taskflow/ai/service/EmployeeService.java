package com.taskflow.ai.service;

import com.taskflow.ai.dto.EmployeeCreateRequest;
import com.taskflow.ai.dto.EmployeeDto;
import com.taskflow.ai.dto.EmployeeUpdateRequest;

import java.util.List;

public interface EmployeeService {
    List<EmployeeDto> getEmployeesByOrg(Long orgId);
    EmployeeDto getEmployeeById(Long orgId, Long employeeId);
    EmployeeDto createEmployee(Long orgId, EmployeeCreateRequest request);
    EmployeeDto updateEmployee(Long orgId, Long employeeId, EmployeeUpdateRequest request);
    void deleteEmployee(Long orgId, Long employeeId);
}
