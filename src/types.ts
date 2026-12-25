export interface User {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  role:
    | 'ROLE_SUPER_ADMIN'
    | 'ROLE_ORGANIZATION_ADMIN'
    | 'ROLE_PROJECT_MANAGER'
    | 'ROLE_TEAM_LEAD'
    | 'ROLE_DEVELOPER'
    | 'ROLE_TEAM_MEMBER'
    | 'ROLE_UI_UX_DESIGNER'
    | 'ROLE_QA_TESTER'
    | 'ROLE_HR'
    | 'ROLE_CLIENT'
    | 'ROLE_ADMIN';
  avatar?: string;
  organizationId?: number;
  isInvited?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
}

export interface ThemeState {
  darkMode: boolean;
}

export interface Notification {
  id: number;
  userId: number;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationState {
  notifications: Notification[];
  unreadCount: number;
  loading: boolean;
}

export type ProjectStatus = 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type TaskStatus = 'BACKLOG' | 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE';
export type SprintStatus = 'FUTURE' | 'ACTIVE' | 'COMPLETED';
export type TaskType = 'ISSUE' | 'BUG' | 'FEATURE' | 'TASK';
export type PullRequestStatus = 'OPEN' | 'MERGED' | 'CLOSED';

export interface ChecklistItem {
  id: number;
  title: string;
  done: boolean;
}

export interface TimeLogEntry {
  id: number;
  taskId: number;
  actor: string;
  hours: number;
  note: string;
  createdAt: string;
}

export interface ActiveTaskTimer {
  taskId: number;
  startedAt: string;
}

export interface ActivityEntry {
  id: number;
  actor: string;
  action: string;
  target: string;
  projectId?: number;
  projectName?: string;
  taskId?: number;
  type: 'PROJECT' | 'TASK' | 'PR' | 'COMMIT' | 'SPRINT' | 'FILE' | 'COMMENT';
  createdAt: string;
}

export interface ProjectFile {
  id: number;
  projectId: number;
  taskId?: number;
  name: string;
  size: string;
  fileType: string;
  uploader: string;
  content?: string;
  dataUrl?: string;
  createdAt: string;
}

export interface GitBranch {
  id: number;
  projectId: number;
  name: string;
  baseBranch: string;
  lastCommitMessage: string;
  lastCommitHash: string;
  ahead: number;
  behind: number;
  updatedAt: string;
}

export interface GitCommit {
  id: number;
  projectId: number;
  branch: string;
  hash: string;
  message: string;
  author: string;
  filesChanged: number;
  additions: number;
  deletions: number;
  createdAt: string;
}

export interface PullRequest {
  id: number;
  number: number;
  projectId: number;
  title: string;
  description: string;
  sourceBranch: string;
  targetBranch: string;
  status: PullRequestStatus;
  author: string;
  reviewers: string[];
  linkedTaskIds: number[];
  checksPassed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RepoTreeFile {
  id: number;
  projectId: number;
  branch: string;
  path: string;
  name: string;
  language: string;
  lastCommit: string;
  updatedAt: string;
  content: string;
}

export interface Project {
  id: number;
  name: string;
  description: string;
  objectives?: string;
  budget?: number;
  startDate?: string;
  endDate?: string;
  status: ProjectStatus;
  priority: TaskPriority;
  category?: string;
  tags?: string;
  repoSlug?: string;
  visibility?: 'PUBLIC' | 'PRIVATE';
  defaultBranch?: string;
  stars?: number;
  starredByCurrentUser?: boolean;
  readme?: string;
  organizationId?: number;
  managerId?: number;
  managerName?: string;
  teamId?: number;
  teamName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: number;
  issueNumber?: number;
  title: string;
  description?: string;
  taskType?: TaskType;
  labels?: string[];
  branchName?: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate?: string;
  estimatedHours?: number;
  actualHours?: number;
  storyPoints?: number;
  blockedByTaskIds?: number[];
  timeLogs?: TimeLogEntry[];
  watchers?: string[];
  projectId?: number;
  projectName?: string;
  assigneeId?: number;
  assigneeName?: string;
  sprintId?: number;
  sprintName?: string;
  parentTaskId?: number;
  parentTaskTitle?: string;
  position?: number;
  subtasks?: Task[];
  checklist?: ChecklistItem[];
  createdAt: string;
  updatedAt: string;
}

export interface Comment {
  id: number;
  content: string;
  taskId: number;
  userId: number;
  userName: string;
  userAvatar?: string;
  createdAt: string;
}

export interface Sprint {
  id: number;
  name: string;
  goal?: string;
  startDate?: string;
  endDate?: string;
  status: SprintStatus;
  projectId: number;
  projectName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: number;
  senderId: number;
  senderName: string;
  senderAvatar?: string;
  receiverId?: number;
  projectId?: number;
  teamId?: number;
  content: string;
  type: 'TEXT' | 'IMAGE' | 'FILE' | 'AI_PROMPT' | 'AI_RESPONSE';
  parentMessageId?: number;
  reactions?: MessageReaction[];
  createdAt: string;
  editedAt?: string;
}

export interface MessageReaction {
  id: number;
  messageId?: number;
  userId: number;
  userName?: string;
  username?: string;
  emoji: string;
}

export interface Team {
  id: number;
  name: string;
  description?: string;
  organizationId: number;
}
