# TaskFlow AI: Multi-Tenant Enterprise Agile Project Management Platform

TaskFlow AI is a robust, multi-tenant enterprise-grade Agile Project Management and Collaboration platform designed for high-performance teams. It seamlessly integrates Agile sprints, custom Kanban boards, real-time Stomp/WebSocket chat, transactional employee timesheet tracking, and advanced Gemini-powered AI features.

---

## Table of Contents
1. [Project Overview](#project-overview)
2. [Visual Previews (Screenshots)](#visual-previews-screenshots)
3. [Tech Stack](#tech-stack)
4. [Prerequisites](#prerequisites)
5. [Local Development Setup](#local-development-setup)
6. [Docker Deployment (Compose)](#docker-deployment-compose)
7. [Environment Variables Reference](#environment-variables-reference)
8. [API Endpoints Summary (Swagger/OpenAPI)](#api-endpoints-summary-swaggeropenapi)
9. [Gemini AI Features Guide](#gemini-ai-features-guide)
10. [Cloud Production Deployment Guide](#cloud-production-deployment-guide)

---

## Project Overview

TaskFlow AI organizes operational tasks into a secure, isolated multi-tenant hierarchy. Each subscriber belongs to an **Organization** containing multiple **Departments** and high-performance **Teams**.

Key architectural features:
* **Multi-Tenant Security:** Total workspace isolation, secure JWT token sessions, and role-based access control.
* **Agile Sprints & Burndown:** Formulate sprint milestones with exact story point metrics, real-time burndown calculations, and velocity chart series.
* **Kanban & DnD:** Drag-and-drop task movement mapped across progress lanes with automated horizontal list order positioning.
* **Time Tracking & Timesheets:** Stop/start work timers with manual logs aggregated into beautiful daily, weekly, or monthly reports.
* **Real-time Chat Stream:** Live communication with Stomp/WebSocket channels supporting emoji reactions.
* **AI Copilot Workspace:** Smart task breakdown generators, sprint delay danger warnings, automatic meeting summary categorizers, and general chat.

---

## Visual Previews (Screenshots)

### 📊 Executive Dashboard
`[Screenshot Placeholder: Executive Dashboard - Recharts analytics, workload areas, and AI insights widget]`

### 📋 Collaborative Kanban
`[Screenshot Placeholder: Collaborative Kanban Board - @hello-pangea/dnd columns, task priorities, and assignees]`

### 💬 Unified Team Chat & AI Copilot
`[Screenshot Placeholder: Team Discussion & AI Chat - Live WebSockets, markdown summaries, and custom emoji reactions]`

---

## Tech Stack

### Backend Services
* **Language/Platform:** Java 21 (OpenJDK)
* **Framework:** Spring Boot 3.2.5 (Spring MVC, Spring Security, Spring WebSocket)
* **Database Access:** Spring Data JPA + Hibernate ORM
* **Security:** Stateless JSON Web Token (JWT) with custom security filters
* **API Documentation:** SpringDoc OpenAPI Starter (Swagger UI 3)
* **AI Engine:** @google/genai SDK wrapper integration (Gemini models)

### Frontend Interface
* **Language/Framework:** TypeScript + React 19 (Functional Hooks)
* **Build System:** Vite 6 + Tailwind CSS 4 (Theme configuration)
* **State Managers:** Redux Toolkit + React Query (TanStack Query v5)
* **UI Controls & Animation:** Lucide Icons + Motion Layout animations
* **Drag and Drop:** `@hello-pangea/dnd` for smooth transitions
* **Charts:** Recharts (Bar, Pie, Area visualizers)

### Database & Operations
* **Primary Store:** MySQL 8 Database Server
* **Operations Tools:** Docker Engine, Docker Compose, PhpMyAdmin (administration console)

---

## Prerequisites

Ensure the following tools are installed locally before launching the codebase:
* **Java Development Kit (JDK) 21** or higher
* **Apache Maven 3.9+** (if building without Docker)
* **Node.js 20+** (including npm or bun package managers)
* **Docker Engine & Docker Compose v2**

---

## Local Development Setup

### 1. Database Setup
Start a local MySQL server and create development databases:
```sql
CREATE DATABASE taskflow_dev;
```

### 2. Spring Boot Backend
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Configure database credentials in `src/main/resources/application.yml` under the `dev` profile.
3. Build and launch the application:
   ```bash
   mvn clean spring-boot:run
   ```
   The backend server starts running at `http://localhost:8080`.
   * **Swagger Docs:** `http://localhost:8080/swagger-ui.html`
   * **API Docs JSON:** `http://localhost:8080/v3/api-docs`

### 3. React Frontend
1. Return to the workspace root:
   ```bash
   cd ..
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite dev server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your web browser.

---

## Docker Deployment (Compose)

Deploy the entire stack (React, Spring Boot, MySQL, and phpMyAdmin) using a single command:

1. Setup host environment variables in a local `.env` file at the root.
2. Build and launch containers in detached mode:
   ```bash
   docker-compose up --build -d
   ```
3. Access services:
   * **React Frontend:** `http://localhost:80`
   * **Spring Boot API:** `http://localhost:8080`
   * **Swagger Documentation Console:** `http://localhost:8080/swagger-ui.html`
   * **phpMyAdmin Console:** `http://localhost:8081` (Login as user: `root`, password: `root_password`)

To turn off containers:
```bash
docker-compose down -v
```

---

## Environment Variables Reference

| Variable Name | Environment | Default Value | Description |
| :--- | :--- | :--- | :--- |
| `SPRING_PROFILES_ACTIVE` | Backend Container | `prod` | Spring active profile (`dev` or `prod`) |
| `DATABASE_URL` | Backend Container | `jdbc:mysql://mysql...` | MySQL JDBC connection string |
| `DATABASE_USERNAME` | Backend Container | `taskflow_user` | Database auth user |
| `DATABASE_PASSWORD` | Backend Container | `taskflow_pass` | Database auth password |
| `JWT_SECRET` | Backend Container | Generated | 256-bit Hex signature key for JWT tokens |
| `GEMINI_API_KEY` | Backend / Host | None (Required) | API Key to request Google Gemini endpoints |
| `GEMINI_MODEL` | Backend Container | `gemini-3.5-flash` | Selected Gemini model deployment |
| `CLOUDINARY_CLOUD_NAME`| Backend Container | `dev-cloud` | Cloudinary storage identifier |
| `CLOUDINARY_API_KEY` | Backend Container | `dev-key` | Cloudinary upload credential |
| `CLOUDINARY_API_SECRET`| Backend Container | `dev-secret` | Cloudinary secure secret |
| `SENDGRID_API_KEY` | Backend Container | `dev-sendgrid` | Mail service transaction API key |

---

## API Endpoints Summary (Swagger/OpenAPI)

All endpoints require a stateless Bearer token except Auth routes. Include `Authorization: Bearer <your_token>` inside call headers.

### 🔐 Authentication Operations (`Auth Management`)
* `POST /api/auth/register` - Register organization & master executive account.
* `POST /api/auth/login` - Authenticate account and retrieve JWT session tokens.
* `POST /api/auth/refresh` - Refresh an expired access token.
* `GET /api/auth/me` - Fetch details of currently logged-in user.

### 📋 Project Operations (`Project Management`)
* `GET /api/projects` - Get a paginated listing of current tenant projects.
* `GET /api/projects/{id}` - Retrieve metadata details of a specific project.
* `POST /api/projects` - Create and launch a new project.
* `PUT /api/projects/{id}` - Modify project timeline and parameters.
* `DELETE /api/projects/{id}` - Cascade delete project files and associations.

### 📝 Task Operations (`Task Management`)
* `GET /api/tasks` - Get paginated list of organization tasks.
* `GET /api/tasks/project/{projectId}` - Fetch lists of task cards under a project.
* `POST /api/tasks` - Create a task card.
* `PUT /api/tasks/{id}` - Save edits to descriptions, priority, or assignees.
* `DELETE /api/tasks/{id}` - Remove task card.
* `PATCH /api/tasks/{id}/position` - Quick updates to status column and drag position.
* `POST /api/tasks/{id}/comments` - Add discussion feedback comments to task.

### 🏃 Sprint Cycle Operations (`Agile Sprints`)
* `GET /api/projects/{projectId}/sprints` - List all sprint cycles in project.
* `POST /api/sprints` - Spin up a new sprint block with target goals.
* `POST /api/sprints/{id}/tasks` - Link a list of tasks into the active sprint.
* `GET /api/sprints/{id}/burndown` - Retrieve burndown data points (ideal vs remaining).
* `GET /api/sprints/{id}/velocity` - Calculate completed story points velocity.

### ⏱️ Work Time logs (`Time Tracking`)
* `POST /api/timelogs/start` - Start work session timer on task.
* `POST /api/timelogs/{id}/stop` - Stop timer and log work hours.
* `POST /api/timelogs/manual` - Log manual hours.
* `GET /api/timelogs/weekly` - Assemble weekly timesheet grid report.

### 💬 Live Discussions (`Chat Operations`)
* `GET /api/chat/project/{projectId}` - Get historical project stream chat logs.
* `POST /api/chat/message/{messageId}/reaction` - Register an emoji on discussion message.
* `GET /api/chat/users/online` - Fetch current active workspace user IDs.

### 🤖 Smart Intelligence (`AI Consulting Operations`)
* `POST /api/ai/chat` - Interact with the conversational AI copilot.
* `POST /api/ai/generate-subtasks` - Generate broken-down subtasks lists for any parent card.
* `GET /api/ai/project-risk/{projectId}` - Run delay danger reports for projects.

---

## Gemini AI Features Guide

TaskFlow AI integrates the high-performance Google Gemini model to deliver real-time insights:

1. **AI Chat Copilot Widget:** Accessible on the Chat tab. Understands operational workspace variables (projects, teammates, priorities) to suggest solutions, answer general queries, or formulate documentation.
2. **Automated Subtask Generator:** Inside the Task detail panel. Scans the parent task title and descriptions, then invokes Gemini to generate a sequence of structured subtasks to quickly seed checklists.
3. **Automated Risk Analytics Engine:** Evaluates timelines, remaining open tasks, sprint velocities, and remaining story points to output comprehensive risk analysis descriptions.

---

## Cloud Production Deployment Guide

### Option A: Deploying Spring Boot Backend on Render (via Docker)
1. Commit your codebase to a personal GitHub Repository.
2. Log into the [Render Console](https://dashboard.render.com).
3. Select **New** → **Blueprint** and link your repository.
4. Render will parse `/render.yaml` automatically to spin up the web service and provision custom database variables.

### Option B: Deploying React Frontend on Vercel
1. Log into your [Vercel Dashboard](https://vercel.com).
2. Choose **Add New** → **Project**, importing the repository root.
3. Keep the default build configurations (Vercel automatically detects the Vite React setup and outputs SPA static assets).
4. Vercel automatically maps SPA routing via rules declared in `/vercel.json`.

---

## Support & Contributions

For questions, troubleshooting DB migrations, or feedback on AI consulting reports, contact `admin@taskflow.ai` or submit a secure GitHub Issue.
