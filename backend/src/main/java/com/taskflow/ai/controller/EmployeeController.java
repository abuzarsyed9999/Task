package com.taskflow.ai.controller;

import com.taskflow.ai.dto.EmployeeCreateRequest;
import com.taskflow.ai.dto.EmployeeDto;
import com.taskflow.ai.dto.EmployeeUpdateRequest;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.service.AuthService;
import com.taskflow.ai.service.EmployeeService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/employees")
@Tag(name = "Employee Management", description = "Endpoints for managing workspace employees/members, creating sub-users, adjusting details, and deleting records.")
public class EmployeeController {

    private final EmployeeService employeeService;
    private final AuthService authService;

    public EmployeeController(EmployeeService employeeService, AuthService authService) {
        this.employeeService = employeeService;
        this.authService = authService;
    }

    @GetMapping
    @Operation(summary = "Get all workspace employees", description = "Retrieves a listing of all registered users or employees belonging to the logged-in user's active tenant organization.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved employees list")
    public ResponseEntity<List<EmployeeDto>> getEmployees() {
        User currentUser = authService.getCurrentUserProfile();
        List<EmployeeDto> employees = employeeService.getEmployeesByOrg(currentUser.getOrganization().getId());
        return ResponseEntity.ok(employees);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get employee by ID", description = "Retrieves profile details for a specific employee by ID, scoped to the current active tenant.")
    @ApiResponse(responseCode = "200", description = "Employee found")
    @ApiResponse(responseCode = "404", description = "Employee not found in workspace")
    public ResponseEntity<EmployeeDto> getEmployeeById(@PathVariable Long id) {
        User currentUser = authService.getCurrentUserProfile();
        EmployeeDto employee = employeeService.getEmployeeById(currentUser.getOrganization().getId(), id);
        return ResponseEntity.ok(employee);
    }

    @PostMapping
    @Operation(summary = "Add/Create new employee", description = "Adds a new team member to the current tenant organization and generates their initial login credentials.")
    @ApiResponse(responseCode = "201", description = "Employee created successfully")
    @ApiResponse(responseCode = "400", description = "Validation errors or email already in use")
    public ResponseEntity<EmployeeDto> createEmployee(@Valid @RequestBody EmployeeCreateRequest request) {
        User currentUser = authService.getCurrentUserProfile();
        EmployeeDto created = employeeService.createEmployee(currentUser.getOrganization().getId(), request);
        return new ResponseEntity<>(created, HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update employee details", description = "Modifies profile or roles of a specific employee, guarded by workspace tenancy limits.")
    @ApiResponse(responseCode = "200", description = "Employee updated successfully")
    @ApiResponse(responseCode = "404", description = "Employee not found")
    public ResponseEntity<EmployeeDto> updateEmployee(@PathVariable Long id, @Valid @RequestBody EmployeeUpdateRequest request) {
        User currentUser = authService.getCurrentUserProfile();
        EmployeeDto updated = employeeService.updateEmployee(currentUser.getOrganization().getId(), id, request);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Remove employee from tenant", description = "Deactivates and removes an employee record completely from the active tenant database.")
    @ApiResponse(responseCode = "204", description = "Employee deleted successfully")
    @ApiResponse(responseCode = "404", description = "Employee not found")
    public ResponseEntity<Void> deleteEmployee(@PathVariable Long id) {
        User currentUser = authService.getCurrentUserProfile();
        employeeService.deleteEmployee(currentUser.getOrganization().getId(), id);
        return ResponseEntity.noContent().build();
    }
}
