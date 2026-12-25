package com.taskflow.ai.dto;

import com.taskflow.ai.enums.Role;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserDto {
    private Long id;
    private String firstName;
    private String lastName;
    private String email;
    private String username;
    private Role role;
    private String avatar;
    private Long organizationId;
    private String organizationName;
    private boolean isActive;
    private boolean emailVerified;
    private LocalDateTime createdAt;
}
