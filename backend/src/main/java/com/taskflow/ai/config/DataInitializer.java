package com.taskflow.ai.config;

import com.taskflow.ai.entity.Organization;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.enums.Role;
import com.taskflow.ai.repository.OrganizationRepository;
import com.taskflow.ai.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) throws Exception {
        if (organizationRepository.count() == 0) {
            log.info("Seeding default Organization and Admin/User accounts...");

            Organization defaultOrg = Organization.builder()
                    .name("TaskFlow Global")
                    .domain("taskflow.ai")
                    .plan("ENTERPRISE_TRIAL")
                    .build();

            defaultOrg = organizationRepository.save(defaultOrg);

            // 1. Organization Admin Account
            User admin = User.builder()
                    .firstName("TaskFlow")
                    .lastName("Admin")
                    .email("admin@taskflow.ai")
                    .username("admin")
                    .password(passwordEncoder.encode("Password123!"))
                    .role(Role.ORGANIZATION_ADMIN)
                    .organization(defaultOrg)
                    .isActive(true)
                    .emailVerified(true)
                    .build();

            userRepository.save(admin);

            // 2. Project Manager Account
            User projectManager = User.builder()
                    .firstName("Sarah")
                    .lastName("Connor")
                    .email("pm@taskflow.ai")
                    .username("pm_user")
                    .password(passwordEncoder.encode("Password123!"))
                    .role(Role.PROJECT_MANAGER)
                    .organization(defaultOrg)
                    .isActive(true)
                    .emailVerified(true)
                    .build();

            userRepository.save(projectManager);

            // 3. Regular Developer User Account
            User developer = User.builder()
                    .firstName("Alex")
                    .lastName("Dev")
                    .email("dev@taskflow.ai")
                    .username("dev_user")
                    .password(passwordEncoder.encode("Password123!"))
                    .role(Role.DEVELOPER)
                    .organization(defaultOrg)
                    .isActive(true)
                    .emailVerified(true)
                    .build();

            userRepository.save(developer);

            log.info("Default seed accounts successfully initialized!");
        }
    }
}
