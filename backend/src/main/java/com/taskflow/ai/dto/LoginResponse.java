package com.taskflow.ai.dto;

import com.taskflow.ai.enums.Role;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LoginResponse {
    private Long id;
    private String accessToken;
    private String refreshToken;
    private String email;
    private Role role;
    private String firstName;
    private String lastName;
    private Long organizationId;
}
