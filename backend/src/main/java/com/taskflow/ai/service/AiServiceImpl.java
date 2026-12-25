package com.taskflow.ai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.taskflow.ai.config.AiConfig;
import com.taskflow.ai.dto.*;
import com.taskflow.ai.entity.Project;
import com.taskflow.ai.entity.Task;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.enums.TaskPriority;
import com.taskflow.ai.enums.TaskStatus;
import com.taskflow.ai.exception.ResourceNotFoundException;
import com.taskflow.ai.repository.ProjectRepository;
import com.taskflow.ai.repository.TaskRepository;
import com.taskflow.ai.repository.UserRepository;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
public class AiServiceImpl implements AiService {

    private final AiConfig aiConfig;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final ProjectRepository projectRepository;
    private final TaskRepository taskRepository;
    private final UserRepository userRepository;

    // Thread-safe rate limiter and cache structures
    private final ConcurrentHashMap<String, List<Long>> rateLimitTracker = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, CacheEntry> cache = new ConcurrentHashMap<>();

    private static final int MAX_REQUESTS_PER_MINUTE = 15;
    private static final long CACHE_TTL_MS = 300000; // 5 minutes cache TTL

    public AiServiceImpl(AiConfig aiConfig,
                          RestTemplate restTemplate,
                          ObjectMapper objectMapper,
                          ProjectRepository projectRepository,
                          TaskRepository taskRepository,
                          UserRepository userRepository) {
        this.aiConfig = aiConfig;
        this.restTemplate = restTemplate;
        this.objectMapper = objectMapper;
        this.projectRepository = projectRepository;
        this.taskRepository = taskRepository;
        this.userRepository = userRepository;
    }

    private static class CacheEntry {
        final Object value;
        final long timestamp;

        CacheEntry(Object value) {
            this.value = value;
            this.timestamp = System.currentTimeMillis();
        }

        boolean isExpired() {
            return System.currentTimeMillis() - timestamp > CACHE_TTL_MS;
        }
    }

    private void checkRateLimit(String trackerKey) {
        long now = System.currentTimeMillis();
        rateLimitTracker.compute(trackerKey, (key, timestamps) -> {
            if (timestamps == null) {
                timestamps = new ArrayList<>();
            }
            // Remove older than 1 minute (60000ms)
            timestamps.removeIf(timestamp -> now - timestamp > 60000);
            if (timestamps.size() >= MAX_REQUESTS_PER_MINUTE) {
                throw new RuntimeException("AI API rate limit exceeded. Please try again in a minute.");
            }
            timestamps.add(now);
            return timestamps;
        });
    }

    private <T> T callGemini(String prompt, Class<T> responseType, String cacheKey, String trackerKey, T fallbackValue) {
        if (cacheKey != null) {
            CacheEntry entry = cache.get(cacheKey);
            if (entry != null && !entry.isExpired()) {
                return responseType.cast(entry.value);
            }
        }

        if (trackerKey != null) {
            checkRateLimit(trackerKey);
        }

        String apiKey = aiConfig.getApiKey();
        String model = aiConfig.getModel();

        if (apiKey == null || apiKey.trim().isEmpty() || "dev-key".equals(apiKey) || apiKey.startsWith("MY_")) {
            // Fallback gracefully if API key is not configured or is placeholder
            if (cacheKey != null && fallbackValue != null) {
                cache.put(cacheKey, new CacheEntry(fallbackValue));
            }
            return fallbackValue;
        }

        try {
            String url = String.format("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s", model, apiKey);

            // Build payload map
            Map<String, Object> part = Map.of("text", prompt);
            Map<String, Object> content = Map.of("parts", List.of(part));
            Map<String, Object> generationConfig = Map.of(
                    "responseMimeType", "application/json",
                    "temperature", 0.2
            );
            Map<String, Object> payload = Map.of(
                    "contents", List.of(content),
                    "generationConfig", generationConfig
            );

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            HttpEntity<Map<String, Object>> requestEntity = new HttpEntity<>(payload, headers);

            ResponseEntity<String> response = restTemplate.postForEntity(url, requestEntity, String.class);
            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                JsonNode root = objectMapper.readTree(response.getBody());
                JsonNode textNode = root.path("candidates").get(0).path("content").path("parts").get(0).path("text");
                if (textNode.isMissingNode()) {
                    throw new RuntimeException("No text in Gemini response");
                }

                String jsonText = textNode.asText();
                // Strip markdown backticks
                if (jsonText.startsWith("```json")) {
                    jsonText = jsonText.substring(7);
                } else if (jsonText.startsWith("```")) {
                    jsonText = jsonText.substring(3);
                }
                if (jsonText.endsWith("```")) {
                    jsonText = jsonText.substring(0, jsonText.length() - 3);
                }
                jsonText = jsonText.trim();

                T result = objectMapper.readValue(jsonText, responseType);
                if (cacheKey != null) {
                    cache.put(cacheKey, new CacheEntry(result));
                }
                return result;
            } else {
                throw new RuntimeException("Gemini API call failed with status: " + response.getStatusCode());
            }
        } catch (Exception e) {
            System.err.println("Gemini API call failed: " + e.getMessage());
            e.printStackTrace();
            return fallbackValue;
        }
    }

    @Override
    @Transactional(readOnly = true)
    public ProjectPlanDto generateProjectPlan(Long orgId, String projectDescription) {
        String cacheKey = "project_plan_" + projectDescription.hashCode();
        String trackerKey = "org_" + orgId;

        String prompt = String.format(
                "Given this project description, generate a detailed project plan with phases, modules, tasks, subtasks, timeline, priorities, estimated hours, dependencies, and suggested team composition. " +
                "Return as structured JSON matching this schema: " +
                "{\n" +
                "  \"phases\": [\n" +
                "    {\n" +
                "      \"name\": \"string\",\n" +
                "      \"description\": \"string\",\n" +
                "      \"modules\": [\n" +
                "        {\n" +
                "          \"name\": \"string\",\n" +
                "          \"description\": \"string\",\n" +
                "          \"tasks\": [\n" +
                "            {\n" +
                "              \"title\": \"string\",\n" +
                "              \"description\": \"string\",\n" +
                "              \"priority\": \"LOW|MEDIUM|HIGH|CRITICAL\",\n" +
                "              \"estimatedHours\": 0.0,\n" +
                "              \"dependencies\": [\"string\"],\n" +
                "              \"subtasks\": [\"string\"]\n" +
                "            }\n" +
                "          ]\n" +
                "        }\n" +
                "      ]\n" +
                "    }\n" +
                "  ],\n" +
                "  \"suggestedTimeline\": \"string\",\n" +
                "  \"suggestedTeamComposition\": [\"string\"]\n" +
                "}\n\n" +
                "Project Description: %s", projectDescription
        );

        // Professional baseline fallback
        ProjectPlanDto fallback = ProjectPlanDto.builder()
                .suggestedTimeline("12 Weeks")
                .suggestedTeamComposition(List.of("Project Manager", "Lead Backend Developer", "Frontend Developer", "QA Engineer"))
                .phases(List.of(
                        ProjectPlanDto.PhasePlanDto.builder()
                                .name("Phase 1: Initiation and Requirements Gathering")
                                .description("Focuses on clarifying project objectives, requirements, and foundational architecture.")
                                .modules(List.of(
                                        ProjectPlanDto.ModulePlanDto.builder()
                                                .name("Setup and Analysis")
                                                .description("Core setup tasks and requirement definitions.")
                                                .tasks(List.of(
                                                        ProjectPlanDto.TaskPlanDto.builder()
                                                                .title("Design Database Schema")
                                                                .description("Model the entities, fields, relationships, and constraints.")
                                                                .priority("HIGH")
                                                                .estimatedHours(16.0)
                                                                .dependencies(List.of())
                                                                .subtasks(List.of("Identify tables", "Define primary and foreign keys", "Create ER diagram"))
                                                                .build(),
                                                        ProjectPlanDto.TaskPlanDto.builder()
                                                                .title("Setup Backend Base Project")
                                                                .description("Initialize Spring Boot project structure with required dependencies.")
                                                                .priority("CRITICAL")
                                                                .estimatedHours(8.0)
                                                                .dependencies(List.of("Design Database Schema"))
                                                                .subtasks(List.of("Initialize Spring Boot", "Configure application.yml", "Test database connectivity"))
                                                                .build()
                                                ))
                                                .build()
                                ))
                                .build(),
                        ProjectPlanDto.PhasePlanDto.builder()
                                .name("Phase 2: Execution & Core Development")
                                .description("Focuses on actual implementation of core features.")
                                .modules(List.of(
                                        ProjectPlanDto.ModulePlanDto.builder()
                                                .name("Core REST APIs")
                                                .description("Developing business services and database repositories.")
                                                .tasks(List.of(
                                                        ProjectPlanDto.TaskPlanDto.builder()
                                                                .title("Implement Authentication and Authorization")
                                                                .description("Set up Spring Security, JWT token provider, and user registration endpoints.")
                                                                .priority("CRITICAL")
                                                                .estimatedHours(24.0)
                                                                .dependencies(List.of("Setup Backend Base Project"))
                                                                .subtasks(List.of("Create security configuration", "Implement login API", "Set up role checking"))
                                                                .build()
                                                ))
                                                .build()
                                ))
                                .build()
                ))
                .build();

        return callGemini(prompt, ProjectPlanDto.class, cacheKey, trackerKey, fallback);
    }

    @Override
    @Transactional(readOnly = true)
    public SprintPlanDto generateSprintPlan(Long orgId, String projectScope, int sprintDuration) {
        String cacheKey = "sprint_plan_" + projectScope.hashCode() + "_" + sprintDuration;
        String trackerKey = "org_" + orgId;

        String prompt = String.format(
                "Given this project scope and sprint duration of %d days, generate a sprint backlog with user stories, story points, tasks, priorities, and acceptance criteria. " +
                "Return as structured JSON matching this schema: " +
                "{\n" +
                "  \"sprintGoal\": \"string\",\n" +
                "  \"totalStoryPoints\": 0.0,\n" +
                "  \"stories\": [\n" +
                "    {\n" +
                "      \"title\": \"string\",\n" +
                "      \"description\": \"string\",\n" +
                "      \"storyPoints\": 0,\n" +
                "      \"priority\": \"LOW|MEDIUM|HIGH|CRITICAL\",\n" +
                "      \"acceptanceCriteria\": [\"string\"],\n" +
                "      \"tasks\": [\"string\"]\n" +
                "    }\n" +
                "  ]\n" +
                "}\n\n" +
                "Project Scope: %s", sprintDuration, projectScope
        );

        SprintPlanDto fallback = SprintPlanDto.builder()
                .sprintGoal("Complete core backend infrastructure and user onboarding")
                .totalStoryPoints(13.0)
                .stories(List.of(
                        SprintPlanDto.UserStoryDto.builder()
                                .title("User Login & Registration")
                                .description("As an employee, I want to sign up and log in securely so that I can access my workspace.")
                                .storyPoints(5)
                                .priority("CRITICAL")
                                .acceptanceCriteria(List.of(
                                        "User can register with valid email and strong password.",
                                        "User can login and receive a valid JWT token.",
                                        "Passwords must be encrypted using BCrypt in the database."
                                ))
                                .tasks(List.of("Implement User entity and repository", "Develop register & login REST endpoints", "Verify JWT verification filter"))
                                .build(),
                        SprintPlanDto.UserStoryDto.builder()
                                .title("Database Schema Migration")
                                .description("As a developer, I want database migrations set up so that schema updates are automated.")
                                .storyPoints(3)
                                .priority("HIGH")
                                .acceptanceCriteria(List.of(
                                        "Migrations run successfully on application start.",
                                        "Table structures match our UML design exactly."
                                ))
                                .tasks(List.of("Integrate migration tool", "Create initial migration script"))
                                .build()
                ))
                .build();

        return callGemini(prompt, SprintPlanDto.class, cacheKey, trackerKey, fallback);
    }

    @Override
    @Transactional(readOnly = true)
    public MeetingSummaryDto summarizeMeeting(Long orgId, String meetingNotes) {
        String cacheKey = "meeting_summary_" + meetingNotes.hashCode();
        String trackerKey = "org_" + orgId;

        String prompt = String.format(
                "Analyze the following meeting notes and return a summary, action items, assigned members, and deadlines. " +
                "Return as structured JSON matching this schema: " +
                "{\n" +
                "  \"summary\": \"string\",\n" +
                "  \"keyDecisions\": [\"string\"],\n" +
                "  \"actionItems\": [\n" +
                "    {\n" +
                "      \"taskTitle\": \"string\",\n" +
                "      \"description\": \"string\",\n" +
                "      \"assignee\": \"string\",\n" +
                "      \"deadline\": \"string\"\n" +
                "    }\n" +
                "  ]\n" +
                "}\n\n" +
                "Meeting Notes:\n%s", meetingNotes
        );

        MeetingSummaryDto fallback = MeetingSummaryDto.builder()
                .summary("The team aligned on the timeline and key deliverables for the upcoming release.")
                .keyDecisions(List.of(
                        "Adopt Spring Security with JWT for authentication.",
                        "Store uploaded assets securely on Cloudinary.",
                        "Launch beta trial version in exactly 4 weeks."
                ))
                .actionItems(List.of(
                        MeetingSummaryDto.ActionItemDto.builder()
                                .taskTitle("Set up GitHub repository structure")
                                .description("Initialize main repo, protect master branch, and add CI workflows.")
                                .assignee("DevOps Lead")
                                .deadline("Next Tuesday")
                                .build(),
                        MeetingSummaryDto.ActionItemDto.builder()
                                .taskTitle("Draft REST API specs")
                                .description("Document all required endpoints in Swagger/OpenAPI format.")
                                .assignee("Technical Architect")
                                .deadline("Friday EOD")
                                .build()
                ))
                .build();

        return callGemini(prompt, MeetingSummaryDto.class, cacheKey, trackerKey, fallback);
    }

    @Override
    @Transactional(readOnly = true)
    public CodeExplanationDto codingAssistant(Long orgId, String codeOrError) {
        String cacheKey = "coding_assist_" + codeOrError.hashCode();
        String trackerKey = "org_" + orgId;

        String prompt = String.format(
                "You are an expert coding assistant. Analyze the following code or error and identify the cause, solution, best practices, and optimized code. " +
                "Return as structured JSON matching this schema: " +
                "{\n" +
                "  \"cause\": \"string\",\n" +
                "  \"solution\": \"string\",\n" +
                "  \"bestPractices\": [\"string\"],\n" +
                "  \"optimizedCode\": \"string\"\n" +
                "}\n\n" +
                "Code or Error:\n%s", codeOrError
        );

        CodeExplanationDto fallback = CodeExplanationDto.builder()
                .cause("Potential issues include NullPointerException or missing annotations/imports, or database query synchronization issues.")
                .solution("Validate input arguments using standard validation frameworks and ensure that proper exception handling or defensive null checks are in place.")
                .bestPractices(List.of(
                        "Always use Optionals to handle possibly empty values.",
                        "Check for null before dereferencing variables.",
                        "Log exceptions with full stack traces in service boundaries."
                ))
                .optimizedCode("// Optimized / Clean implementation\npublic Optional<User> getUserSafely(Long id) {\n    if (id == null) return Optional.empty();\n    return userRepository.findById(id);\n}")
                .build();

        return callGemini(prompt, CodeExplanationDto.class, cacheKey, trackerKey, fallback);
    }

    @Override
    @Transactional(readOnly = true)
    public ProjectHealthDto projectHealthAnalysis(Long orgId, Long projectId) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found with ID: " + projectId));

        if (!project.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("Project does not belong to the requested organization");
        }

        List<Task> tasks = taskRepository.findByProjectId(projectId);
        long total = tasks.size();
        long done = tasks.stream().filter(t -> t.getStatus() == TaskStatus.DONE).count();
        long overdue = tasks.stream().filter(t -> t.getDueDate() != null && t.getDueDate().isBefore(LocalDate.now()) && t.getStatus() != TaskStatus.DONE).count();
        long critical = tasks.stream().filter(t -> t.getPriority() == TaskPriority.CRITICAL || t.getPriority() == TaskPriority.HIGH).count();

        int baseScore = 100;
        if (total > 0) {
            double progressPct = (double) done / total;
            baseScore = (int) (progressPct * 100);
        }
        if (overdue > 0) {
            baseScore -= overdue * 10;
        }
        if (critical > 0) {
            long pendingCritical = tasks.stream().filter(t -> (t.getPriority() == TaskPriority.CRITICAL || t.getPriority() == TaskPriority.HIGH) && t.getStatus() != TaskStatus.DONE).count();
            baseScore -= pendingCritical * 5;
        }
        baseScore = Math.max(0, Math.min(100, baseScore));

        String cacheKey = "project_health_" + projectId;
        String trackerKey = "org_" + orgId;

        String prompt = String.format(
                "Analyze the following project status data to evaluate project health. " +
                "Identify specific delay risks, workload bottlenecks, and provide clear recommendations. " +
                "Return as structured JSON matching this schema: " +
                "{\n" +
                "  \"healthScore\": 0,\n" +
                "  \"statusSummary\": \"string\",\n" +
                "  \"delayRisks\": [\"string\"],\n" +
                "  \"workloadBottlenecks\": [\"string\"],\n" +
                "  \"recommendations\": [\"string\"]\n" +
                "}\n\n" +
                "Project Data:\n" +
                "- Name: %s\n" +
                "- Description: %s\n" +
                "- Total Tasks: %d\n" +
                "- Completed Tasks: %d\n" +
                "- Overdue Tasks: %d\n" +
                "- High/Critical Priority Tasks: %d\n" +
                "- Calculated Base Health Score: %d",
                project.getName(), project.getDescription(), total, done, overdue, critical, baseScore
        );

        ProjectHealthDto fallback = ProjectHealthDto.builder()
                .healthScore(baseScore)
                .statusSummary(String.format("The project is in %s state with %d%% tasks completed.", (baseScore > 75 ? "HEALTHY" : baseScore > 50 ? "WARNING" : "CRITICAL"), (total > 0 ? (done * 100 / total) : 100)))
                .delayRisks(overdue > 0 ? List.of(overdue + " task(s) are past their due date and remain incomplete.") : List.of("No major overdue tasks identified."))
                .workloadBottlenecks(List.of("Assignee workload check: Monitor bottleneck allocation across team members."))
                .recommendations(List.of(
                        "Reassign overdue or high priority items to idle members.",
                        "Adjust sprint/timeline targets based on current completion rates.",
                        "Schedule a backlog grooming to clean up stale tasks."
                ))
                .build();

        return callGemini(prompt, ProjectHealthDto.class, cacheKey, trackerKey, fallback);
    }

    @Override
    @Transactional(readOnly = true)
    public StandupReportDto generateDailyReport(Long orgId, Long userId, Long projectId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (!user.getOrganization().getId().equals(orgId)) {
            throw new IllegalArgumentException("User does not belong to the requested organization");
        }

        List<Task> tasks = taskRepository.findByAssigneeId(userId);
        if (projectId != null) {
            tasks = tasks.stream()
                    .filter(t -> t.getProject().getId().equals(projectId))
                    .collect(Collectors.toList());
        }

        List<Task> doneTasks = tasks.stream().filter(t -> t.getStatus() == TaskStatus.DONE).collect(Collectors.toList());
        List<Task> inProgressTasks = tasks.stream().filter(t -> t.getStatus() == TaskStatus.IN_PROGRESS).collect(Collectors.toList());
        List<Task> todoTasks = tasks.stream().filter(t -> t.getStatus() == TaskStatus.TODO).collect(Collectors.toList());

        String doneTasksStr = doneTasks.stream().map(t -> "- " + t.getTitle()).collect(Collectors.joining("\n"));
        String inProgressTasksStr = inProgressTasks.stream().map(t -> "- " + t.getTitle()).collect(Collectors.joining("\n"));
        String todoTasksStr = todoTasks.stream().map(t -> "- " + t.getTitle()).collect(Collectors.joining("\n"));

        String cacheKey = "standup_" + userId + "_" + projectId;
        String trackerKey = "org_" + orgId;

        String prompt = String.format(
                "You are an AI standup assistant. Given the user details and their assigned tasks, auto-generate a daily standup report matching the standard agile standup format (What did I do yesterday, What will I do today, Any impediments/blockers). " +
                "Return as structured JSON matching this schema: " +
                "{\n" +
                "  \"yesterday\": \"string\",\n" +
                "  \"today\": \"string\",\n" +
                "  \"impediments\": \"string\",\n" +
                "  \"summary\": \"string\"\n" +
                "}\n\n" +
                "User: %s %s\n" +
                "Tasks Completed (DONE):\n%s\n" +
                "Tasks In Progress (IN_PROGRESS):\n%s\n" +
                "Tasks Pending (TODO):\n%s",
                user.getFirstName(), user.getLastName(),
                doneTasksStr.isEmpty() ? "(No tasks completed recently)" : doneTasksStr,
                inProgressTasksStr.isEmpty() ? "(No tasks actively in progress)" : inProgressTasksStr,
                todoTasksStr.isEmpty() ? "(No tasks pending)" : todoTasksStr
        );

        StandupReportDto fallback = StandupReportDto.builder()
                .yesterday(doneTasks.isEmpty() ? "Aligned task backlogs and synchronized dashboard metrics." : "Completed: " + doneTasks.get(0).getTitle())
                .today(inProgressTasks.isEmpty() ? "Pick up pending tasks from the project backlog queue." : "Work on: " + inProgressTasks.get(0).getTitle())
                .impediments("None reported so far.")
                .summary("Daily standup logged based on current sprint tasks status.")
                .build();

        return callGemini(prompt, StandupReportDto.class, cacheKey, trackerKey, fallback);
    }

    @Override
    @Transactional(readOnly = true)
    public AiChatResponse aiChat(Long orgId, String userQuery, ProjectContext context) {
        StringBuilder contextStr = new StringBuilder();
        if (context != null) {
            contextStr.append("Project: ").append(context.getProjectName()).append("\n");
            if (context.getProjectDescription() != null) {
                contextStr.append("Description: ").append(context.getProjectDescription()).append("\n");
            }
            if (context.getTasks() != null && !context.getTasks().isEmpty()) {
                contextStr.append("Tasks in project:\n");
                for (TaskDto t : context.getTasks()) {
                    contextStr.append(String.format("- [%s] %s (Priority: %s, Due: %s)\n", t.getStatus(), t.getTitle(), t.getPriority(), t.getDueDate()));
                }
            }
        }

        String cacheKey = "chat_" + userQuery.hashCode() + "_" + (context != null ? context.hashCode() : 0);
        String trackerKey = "org_" + orgId;

        String prompt = String.format(
                "You are TaskFlow AI, an intelligent project workspace assistant. Answer the user query in the context of the provided project data. " +
                "Return as structured JSON matching this schema: " +
                "{\n" +
                "  \"answer\": \"string\",\n" +
                "  \"suggestedActions\": [\"string\"]\n" +
                "}\n\n" +
                "Context:\n%s\n" +
                "User Query: %s",
                contextStr.toString(), userQuery
        );

        AiChatResponse fallback = AiChatResponse.builder()
                .answer("Hello! I am TaskFlow AI. I am here to help you coordinate, track, and complete tasks. Let me know how I can assist with your project details.")
                .suggestedActions(List.of("Generate a project plan", "Analyze project health", "Draft a standup report"))
                .build();

        return callGemini(prompt, AiChatResponse.class, cacheKey, trackerKey, fallback);
    }
}
