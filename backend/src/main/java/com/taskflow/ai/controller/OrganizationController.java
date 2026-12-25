package com.taskflow.ai.controller;

import com.taskflow.ai.dto.DepartmentDto;
import com.taskflow.ai.dto.OrganizationDto;
import com.taskflow.ai.dto.TeamDto;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.service.AuthService;
import com.taskflow.ai.service.OrganizationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/organization")
@Tag(name = "Organization Management", description = "Endpoints for administering multi-tenant workspace profile variables, departments structure, and taskforces/teams.")
public class OrganizationController {

    private final OrganizationService organizationService;
    private final AuthService authService;

    public OrganizationController(OrganizationService organizationService, AuthService authService) {
        this.organizationService = organizationService;
        this.authService = authService;
    }

    @GetMapping("/profile")
    @Operation(summary = "Get organization/tenant profile", description = "Retrieves the general enterprise metadata, name, logo, and active limits for the current authenticated tenant.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved organization profile")
    public ResponseEntity<OrganizationDto> getProfile() {
        User currentUser = authService.getCurrentUserProfile();
        OrganizationDto profile = organizationService.getOrganizationById(currentUser.getOrganization().getId());
        return ResponseEntity.ok(profile);
    }

    @PutMapping("/profile")
    @Operation(summary = "Update organization settings", description = "Saves edits to the corporate name, branding rules, or localized configurations.")
    @ApiResponse(responseCode = "200", description = "Organization profile updated successfully")
    public ResponseEntity<OrganizationDto> updateProfile(@Valid @RequestBody OrganizationDto dto) {
        User currentUser = authService.getCurrentUserProfile();
        OrganizationDto updated = organizationService.updateOrganization(currentUser.getOrganization().getId(), dto);
        return ResponseEntity.ok(updated);
    }

    // Departments
    @GetMapping("/departments")
    @Operation(summary = "List workspace departments", description = "Retrieves all departments defined under the tenant organization.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved departments list")
    public ResponseEntity<List<DepartmentDto>> getDepartments() {
        User currentUser = authService.getCurrentUserProfile();
        List<DepartmentDto> list = organizationService.getDepartmentsByOrg(currentUser.getOrganization().getId());
        return ResponseEntity.ok(list);
    }

    @PostMapping("/departments")
    @Operation(summary = "Create department", description = "Spins up a new department subdivision within the active organization.")
    @ApiResponse(responseCode = "201", description = "Department created successfully")
    public ResponseEntity<DepartmentDto> createDepartment(@Valid @RequestBody DepartmentDto dto) {
        User currentUser = authService.getCurrentUserProfile();
        DepartmentDto created = organizationService.createDepartment(currentUser.getOrganization().getId(), dto);
        return new ResponseEntity<>(created, HttpStatus.CREATED);
    }

    @PutMapping("/departments/{deptId}")
    @Operation(summary = "Update department variables", description = "Updates target variables (e.g., name, lead manager) of a specific department.")
    @ApiResponse(responseCode = "200", description = "Department updated successfully")
    public ResponseEntity<DepartmentDto> updateDepartment(@PathVariable Long deptId, @Valid @RequestBody DepartmentDto dto) {
        User currentUser = authService.getCurrentUserProfile();
        DepartmentDto updated = organizationService.updateDepartment(currentUser.getOrganization().getId(), deptId, dto);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/departments/{deptId}")
    @Operation(summary = "Remove department", description = "Deletes a specific department given its ID. Fails if dependent teams are attached.")
    @ApiResponse(responseCode = "204", description = "Department removed successfully")
    public ResponseEntity<Void> deleteDepartment(@PathVariable Long deptId) {
        User currentUser = authService.getCurrentUserProfile();
        organizationService.deleteDepartment(currentUser.getOrganization().getId(), deptId);
        return ResponseEntity.noContent().build();
    }

    // Teams
    @GetMapping("/teams")
    @Operation(summary = "List workspace teams", description = "Fetches all high-performance project teams or taskforces inside the organization.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved teams list")
    public ResponseEntity<List<TeamDto>> getTeams() {
        User currentUser = authService.getCurrentUserProfile();
        List<TeamDto> list = organizationService.getTeamsByOrg(currentUser.getOrganization().getId());
        return ResponseEntity.ok(list);
    }

    @GetMapping("/departments/{deptId}/teams")
    @Operation(summary = "List teams inside department", description = "Filters and retrieves teams linked under a specific corporate department ID.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved department teams")
    public ResponseEntity<List<TeamDto>> getTeamsByDepartment(@PathVariable Long deptId) {
        User currentUser = authService.getCurrentUserProfile();
        List<TeamDto> list = organizationService.getTeamsByDepartment(currentUser.getOrganization().getId(), deptId);
        return ResponseEntity.ok(list);
    }

    @PostMapping("/teams")
    @Operation(summary = "Create workspace team", description = "Spasms a new team/pod and defines its initial division/department connection.")
    @ApiResponse(responseCode = "201", description = "Team created successfully")
    public ResponseEntity<TeamDto> createTeam(@Valid @RequestBody TeamDto dto) {
        User currentUser = authService.getCurrentUserProfile();
        TeamDto created = organizationService.createTeam(currentUser.getOrganization().getId(), dto);
        return new ResponseEntity<>(created, HttpStatus.CREATED);
    }

    @PutMapping("/teams/{teamId}")
    @Operation(summary = "Update team configurations", description = "Updates fields or assigned members belonging to a specific project team.")
    @ApiResponse(responseCode = "200", description = "Team updated successfully")
    public ResponseEntity<TeamDto> updateTeam(@PathVariable Long teamId, @Valid @RequestBody TeamDto dto) {
        User currentUser = authService.getCurrentUserProfile();
        TeamDto updated = organizationService.updateTeam(currentUser.getOrganization().getId(), teamId, dto);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/teams/{teamId}")
    @Operation(summary = "Delete workspace team", description = "Deletes a specific team pod from the organization configuration records.")
    @ApiResponse(responseCode = "204", description = "Team deleted successfully")
    public ResponseEntity<Void> deleteTeam(@PathVariable Long teamId) {
        User currentUser = authService.getCurrentUserProfile();
        organizationService.deleteTeam(currentUser.getOrganization().getId(), teamId);
        return ResponseEntity.noContent().build();
    }
}
