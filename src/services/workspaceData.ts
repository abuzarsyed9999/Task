import api from './api';
import {
  ActiveTaskTimer,
  ActivityEntry,
  ChecklistItem,
  Comment,
  GitBranch,
  GitCommit,
  Project,
  ProjectFile,
  ProjectStatus,
  PullRequest,
  PullRequestStatus,
  RepoTreeFile,
  Sprint,
  SprintStatus,
  Task,
  TaskPriority,
  TaskStatus,
  TaskType,
  TimeLogEntry,
  User,
} from '../types';

const STORAGE_KEY = 'taskflow_workspace_v1';
const SEED_MIGRATION_KEY = 'taskflow_workspace_seed_v2_migrated';
const TEAM_SEED_MIGRATION_KEY = 'taskflow_team_seed_v3_migrated';

export interface WorkspaceStoreData {
  projects: Project[];
  tasks: Task[];
  sprints: Sprint[];
  comments: Comment[];
  files: ProjectFile[];
  branches: GitBranch[];
  commits: GitCommit[];
  pullRequests: PullRequest[];
  repoFiles: RepoTreeFile[];
  employees: User[];
  activities: ActivityEntry[];
  activeTimer?: ActiveTaskTimer | null;
}

const slugify = (name: string) =>
  name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'project-repo';

const shortHash = () => Math.random().toString(16).slice(2, 9);

let lastGeneratedId = 0;
const nextUniqueId = (existing?: Array<{ id?: number }>): number => {
  let candidate = Math.max(Date.now(), lastGeneratedId + 1);
  if (existing && existing.length > 0) {
    const maxExisting = existing.reduce(
      (max, item) => (typeof item.id === 'number' && item.id > max ? item.id : max),
      0
    );
    if (candidate <= maxExisting) {
      candidate = maxExisting + 1;
    }
  }
  lastGeneratedId = candidate;
  return candidate;
};

const ensureUniqueIds = <T extends { id: number }>(items: T[]): T[] => {
  const seen = new Set<number>();
  return items.map((item) => {
    const validId = typeof item.id === 'number' && Number.isFinite(item.id) ? item.id : 0;
    if (validId > 0 && !seen.has(validId)) {
      seen.add(validId);
      return item;
    }
    let nextId = nextUniqueId(items);
    while (seen.has(nextId)) {
      nextId = nextUniqueId();
    }
    seen.add(nextId);
    return { ...item, id: nextId };
  });
};

const createDefaultSeed = (): WorkspaceStoreData => {
  const now = new Date();
  const iso = (daysOffset = 0, hoursOffset = 0) =>
    new Date(now.getTime() + daysOffset * 86400000 + hoursOffset * 3600000).toISOString();
  const dateStr = (daysOffset = 0) =>
    new Date(now.getTime() + daysOffset * 86400000).toISOString().split('T')[0];

  const employees: User[] = [];

  const projects: Project[] = [
    {
      id: 1,
      name: 'Reference Workspace Project',
      description:
        'Single starter reference project demonstrating agile issue tracking, Git branches, pull requests, and sprints. Create your own projects anytime.',
      objectives:
        'Track tasks, link branches and pull requests, and deliver sprint milestones.',
      budget: 25000,
      status: 'ACTIVE',
      priority: 'MEDIUM',
      category: 'Software',
      tags: 'reference,starter',
      repoSlug: 'acme-inc/reference-workspace-project',
      visibility: 'PRIVATE',
      defaultBranch: 'main',
      stars: 1,
      starredByCurrentUser: false,
      readme: `# Reference Workspace Project

This single starter project is provided for reference. Create your own projects and tasks to track real work.

## Included Workflow
- **Issues & Sprints**: Track tasks, checklists, time logs, and milestone progress.
- **Branches & Pull Requests**: Create feature branches, commit updates, and merge pull requests.`,
      startDate: dateStr(-7),
      endDate: dateStr(30),
      managerName: 'Workspace Owner',
      teamName: 'Engineering Core',
      createdAt: iso(-7),
      updatedAt: iso(-1),
    },
  ];

  const sprints: Sprint[] = [
    {
      id: 1,
      name: 'Reference Sprint 1',
      goal: 'Starter milestone for exploring sprint planning and task tracking.',
      status: 'ACTIVE',
      startDate: dateStr(-3),
      endDate: dateStr(11),
      projectId: 1,
      projectName: 'Reference Workspace Project',
      createdAt: iso(-3),
      updatedAt: iso(-1),
    },
  ];

  const tasks: Task[] = [
    {
      id: 101,
      issueNumber: 101,
      title: 'Sample reference task — explore workflow',
      description:
        'Use this single reference task to explore checklists, timers, dependencies, and PR linking, or create your own tasks.',
      taskType: 'TASK',
      labels: ['reference'],
      branchName: 'main',
      status: 'TODO',
      priority: 'MEDIUM',
      dueDate: dateStr(5),
      estimatedHours: 4,
      actualHours: 0,
      storyPoints: 3,
      blockedByTaskIds: [],
      timeLogs: [],
      watchers: [],
      projectId: 1,
      projectName: 'Reference Workspace Project',
      assigneeId: undefined,
      assigneeName: undefined,
      sprintId: 1,
      sprintName: 'Reference Sprint 1',
      checklist: [
        { id: 1, title: 'Review starter workflow and create your first project or task', done: false },
      ],
      createdAt: iso(-2),
      updatedAt: iso(-1),
    },
  ];

  const comments: Comment[] = [
    {
      id: 1,
      content: 'Starter reference comment thread. Post updates or review feedback on any task.',
      taskId: 101,
      userId: 0,
      userName: 'Workspace Owner',
      createdAt: iso(-1),
    },
  ];

  const files: ProjectFile[] = [
    {
      id: 1,
      projectId: 1,
      name: 'reference_notes.md',
      size: '0.4 KB',
      fileType: 'MD',
      uploader: 'Workspace Owner',
      content: '# Reference Notes\n\nStarter reference attachment for your workspace.\n',
      createdAt: iso(-2),
    },
  ];

  const branches: GitBranch[] = [
    {
      id: 1,
      projectId: 1,
      name: 'main',
      baseBranch: 'main',
      lastCommitMessage: 'chore: initialize reference workspace',
      lastCommitHash: 'a1b2c3d',
      ahead: 0,
      behind: 0,
      updatedAt: iso(-2),
    },
  ];

  const commits: GitCommit[] = [
    {
      id: 1,
      projectId: 1,
      branch: 'main',
      hash: 'a1b2c3d',
      message: 'chore: initialize reference workspace',
      author: 'Workspace Owner',
      filesChanged: 1,
      additions: 8,
      deletions: 0,
      createdAt: iso(-2),
    },
  ];

  const pullRequests: PullRequest[] = [
    {
      id: 1,
      number: 1,
      projectId: 1,
      title: 'docs: starter reference pull request',
      description: 'Reference pull request linked to starter issue #101.',
      sourceBranch: 'main',
      targetBranch: 'main',
      status: 'OPEN',
      author: 'Workspace Owner',
      reviewers: [],
      linkedTaskIds: [101],
      checksPassed: true,
      createdAt: iso(-1),
      updatedAt: iso(-1),
    },
  ];

  const repoFiles: RepoTreeFile[] = [
    {
      id: 1,
      projectId: 1,
      branch: 'main',
      path: 'README.md',
      name: 'README.md',
      language: 'Markdown',
      lastCommit: 'chore: initialize reference workspace',
      updatedAt: iso(-2),
      content: projects[0].readme || '',
    },
  ];

  const activities: ActivityEntry[] = [
    {
      id: 1,
      actor: 'Workspace Owner',
      action: 'initialized reference project',
      target: 'Reference Workspace Project',
      projectId: 1,
      projectName: 'Reference Workspace Project',
      type: 'PROJECT',
      createdAt: iso(-2),
    },
  ];

  return {
    projects,
    tasks,
    sprints,
    comments,
    files,
    branches,
    commits,
    pullRequests,
    repoFiles,
    employees,
    activities,
    activeTimer: null,
  };
};

const OLD_V1_PROJECT_NAMES = new Set([
  'TaskFlow Web App',
  'AI Sprint Assistant',
  'Analytics Pipeline v2',
  'Cloud Native Migration',
]);

const OLD_V1_TASK_TITLES = new Set([
  'Draft system design & database schema blueprint',
  'Fix WebSocket STOMP reconnect race condition',
  'Implement GitHub-style PR review & branch switcher',
  'Verify TLS certificate rotation & reverse proxy headers',
  'Enforce strict JWT refresh rotation & revoke list',
  'Refine NLP auto-summarization & label predictor',
]);

const OLD_V1_SPRINT_NAMES = new Set([
  'v1.4 Core Platform & Git Workflows',
  'v1.5 Performance & Security Audit',
  'Milestone 1: Issue Triage Classifier',
]);

const OLD_V1_EMPLOYEE_EMAILS = new Set([
  'john@taskflow.ai',
  'jane@taskflow.ai',
  'alice@taskflow.ai',
  'bob@taskflow.ai',
]);

const AUTO_SYNCED_NON_INVITED_EMAILS = new Set([
  'alex@taskflow.ai',
  'admin@taskflow.ai',
  'pm@taskflow.ai',
  'dev@taskflow.ai',
]);

const migrateTeamSeedV3IfNeeded = (data: WorkspaceStoreData): WorkspaceStoreData => {
  if (localStorage.getItem(TEAM_SEED_MIGRATION_KEY) === '1') {
    return data;
  }

  let currentUserEmail = '';
  try {
    const rawUser = localStorage.getItem('user');
    if (rawUser) {
      currentUserEmail = String(JSON.parse(rawUser).email || '').toLowerCase();
    }
  } catch {
    // ignore
  }

  const cleanedEmployees = data.employees.filter((e) => {
    if (e.isInvited) return true;
    const email = (e.email || '').toLowerCase();
    if (AUTO_SYNCED_NON_INVITED_EMAILS.has(email)) return false;
    if (currentUserEmail && email === currentUserEmail) return false;
    return true;
  });

  const validEmpIds = new Set(cleanedEmployees.map((e) => e.id));
  const cleanedTasks = data.tasks.map((t) =>
    t.assigneeId && !validEmpIds.has(t.assigneeId)
      ? { ...t, assigneeId: undefined, assigneeName: undefined }
      : t
  );

  const nextData: WorkspaceStoreData = {
    ...data,
    employees: cleanedEmployees,
    tasks: cleanedTasks,
  };

  localStorage.setItem(TEAM_SEED_MIGRATION_KEY, '1');
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextData));
  return nextData;
};

const migrateV1SeedIfNeeded = (parsed: Partial<WorkspaceStoreData>): WorkspaceStoreData => {
  const seed = createDefaultSeed();
  const base: WorkspaceStoreData = {
    projects: parsed.projects ?? seed.projects,
    tasks: parsed.tasks ?? seed.tasks,
    sprints: parsed.sprints ?? seed.sprints,
    comments: parsed.comments ?? seed.comments,
    files: parsed.files ?? seed.files,
    branches: parsed.branches ?? seed.branches,
    commits: parsed.commits ?? seed.commits,
    pullRequests: parsed.pullRequests ?? seed.pullRequests,
    repoFiles: parsed.repoFiles ?? seed.repoFiles,
    employees: parsed.employees ?? seed.employees,
    activities: parsed.activities ?? seed.activities,
    activeTimer: parsed.activeTimer ?? null,
  };

  if (localStorage.getItem(SEED_MIGRATION_KEY) === '1') {
    return migrateTeamSeedV3IfNeeded(base);
  }

  // Prune old multi-item v1 seed records while preserving ALL user/developer-created data
  const removedProjectIds = new Set(
    base.projects
      .filter((p) => OLD_V1_PROJECT_NAMES.has(p.name) && [1, 2, 3, 4].includes(p.id))
      .map((p) => p.id)
  );
  const removedTaskIds = new Set(
    base.tasks
      .filter((t) => OLD_V1_TASK_TITLES.has(t.title) && [101, 102, 103, 104, 105, 106].includes(t.id))
      .map((t) => t.id)
  );

  const userProjects = base.projects.filter((p) => !removedProjectIds.has(p.id));
  const userTasks = base.tasks.filter((t) => !removedTaskIds.has(t.id));
  const userSprints = base.sprints.filter(
    (sp) => !(OLD_V1_SPRINT_NAMES.has(sp.name) && [1, 2, 3].includes(sp.id))
  );
  const userComments = base.comments.filter((c) => !removedTaskIds.has(c.taskId));
  const userFiles = base.files.filter((f) => !(removedProjectIds.has(f.projectId) && [1, 2, 3].includes(f.id)));
  const userBranches = base.branches.filter((b) => !(removedProjectIds.has(b.projectId) && [1, 2, 3, 4, 5].includes(b.id)));
  const userCommits = base.commits.filter((c) => !(removedProjectIds.has(c.projectId) && [1, 2, 3, 4].includes(c.id)));
  const userPullRequests = base.pullRequests.filter(
    (pr) => !(removedProjectIds.has(pr.projectId) && [1, 2, 3].includes(pr.id))
  );
  const userRepoFiles = base.repoFiles.filter(
    (rf) => !(removedProjectIds.has(rf.projectId) && [1, 2, 3].includes(rf.id))
  );
  const userEmployees = base.employees.filter((e) => !OLD_V1_EMPLOYEE_EMAILS.has(e.email));
  const userActivities = base.activities.filter(
    (a) => !((a.projectId !== undefined && removedProjectIds.has(a.projectId)) && [1, 2, 3].includes(a.id))
  );

  const hadUserCreatedProjects = userProjects.length > 0;
  const hadUserCreatedTasks = userTasks.length > 0;

  const migrated: WorkspaceStoreData = {
    projects: hadUserCreatedProjects ? userProjects : seed.projects,
    tasks: hadUserCreatedTasks ? userTasks : hadUserCreatedProjects ? [] : seed.tasks,
    sprints: userSprints.length > 0 ? userSprints : hadUserCreatedProjects ? [] : seed.sprints,
    comments: userComments.length > 0 ? userComments : hadUserCreatedTasks ? [] : seed.comments,
    files: userFiles.length > 0 ? userFiles : hadUserCreatedProjects ? [] : seed.files,
    branches: userBranches.length > 0 ? userBranches : hadUserCreatedProjects ? [] : seed.branches,
    commits: userCommits.length > 0 ? userCommits : hadUserCreatedProjects ? [] : seed.commits,
    pullRequests:
      userPullRequests.length > 0 ? userPullRequests : hadUserCreatedProjects ? [] : seed.pullRequests,
    repoFiles:
      userRepoFiles.length > 0 ? userRepoFiles : hadUserCreatedProjects ? [] : seed.repoFiles,
    employees: userEmployees,
    activities: userActivities.length > 0 ? userActivities : seed.activities,
    activeTimer:
      base.activeTimer && !removedTaskIds.has(base.activeTimer.taskId) ? base.activeTimer : null,
  };

  localStorage.setItem(SEED_MIGRATION_KEY, '1');
  localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
  return migrateTeamSeedV3IfNeeded(migrated);
};

const notifyWorkspaceChange = () => {
  window.dispatchEvent(new CustomEvent('taskflow:workspace-updated'));
};

export const readStore = (): WorkspaceStoreData => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createDefaultSeed();
      localStorage.setItem(SEED_MIGRATION_KEY, '1');
      localStorage.setItem(TEAM_SEED_MIGRATION_KEY, '1');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<WorkspaceStoreData>;
    const migrated = migrateV1SeedIfNeeded(parsed);
    return {
      ...migrated,
      projects: ensureUniqueIds(migrated.projects),
      tasks: ensureUniqueIds(migrated.tasks),
      employees: ensureUniqueIds(migrated.employees),
      activities: ensureUniqueIds(migrated.activities),
    };
  } catch {
    const seed = createDefaultSeed();
    localStorage.setItem(SEED_MIGRATION_KEY, '1');
    localStorage.setItem(TEAM_SEED_MIGRATION_KEY, '1');
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }
};

export const writeStore = (data: WorkspaceStoreData) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  notifyWorkspaceChange();
};

const isMockSession = (): boolean => {
  const token = localStorage.getItem('token');
  return !token || token.startsWith('mock_access_token_');
};

const getCurrentActorName = (): string => {
  try {
    const rawUser = localStorage.getItem('user');
    if (rawUser) {
      const u = JSON.parse(rawUser);
      if (u.firstName || u.lastName) {
        return `${u.firstName || ''} ${u.lastName || ''}`.trim();
      }
      if (u.username) return u.username;
    }
  } catch {
    // ignore
  }
  return 'Workspace Owner';
};

const getCurrentActorId = (): number => {
  try {
    const rawUser = localStorage.getItem('user');
    if (rawUser) {
      const u = JSON.parse(rawUser);
      if (typeof u.id === 'number' && !Number.isNaN(u.id)) {
        return u.id;
      }
    }
  } catch {
    // ignore
  }
  return 1;
};

export const syncAuthenticatedUser = (user: User): User => {
  const s = readStore();
  // Only sync details if this user was explicitly invited into the team roster; never auto-add uninvited users
  const existingIdx = s.employees.findIndex(
    (e) => e.email.toLowerCase() === user.email.toLowerCase()
  );
  if (existingIdx >= 0) {
    const merged: User = {
      ...s.employees[existingIdx],
      ...user,
      id: s.employees[existingIdx].id,
      isInvited: true,
      updatedAt: new Date().toISOString(),
    };
    s.employees[existingIdx] = merged;
    writeStore(s);
    return merged;
  }
  return {
    ...user,
    id: user.id && user.id > 0 ? user.id : Date.now(),
  };
};

const unwrapList = <T>(payload: unknown): T[] | null => {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === 'object' && Array.isArray((payload as { content?: unknown }).content)) {
    return (payload as { content: T[] }).content;
  }
  return null;
};

const normalizeProjectFromApi = (p: any): Project => ({
  ...p,
  status: p.status === 'ARCHIVED' ? 'CANCELLED' : p.status,
  visibility: p.visibility || 'PRIVATE',
  repoSlug: p.repoSlug || `acme-inc/${slugify(p.name || 'project')}`,
  defaultBranch: p.defaultBranch || 'main',
});

const serializeProjectForApi = (input: Partial<Project>) => ({
  ...input,
  status: input.status === 'CANCELLED' ? 'ARCHIVED' : input.status || 'ACTIVE',
  priority: input.priority || 'MEDIUM',
});

const normalizeTaskFromApi = (t: any): Task => ({
  ...t,
  status: t.status === 'IN_REVIEW' || t.status === 'BLOCKED' ? (t.status === 'IN_REVIEW' ? 'REVIEW' : 'TODO') : t.status,
  issueNumber: t.issueNumber || t.id,
  labels: Array.isArray(t.labels) ? t.labels : [],
  checklist: Array.isArray(t.checklist) ? t.checklist : [],
  timeLogs: Array.isArray(t.timeLogs) ? t.timeLogs : [],
  blockedByTaskIds: Array.isArray(t.blockedByTaskIds) ? t.blockedByTaskIds : [],
});

const serializeTaskForApi = (input: Partial<Task>) => ({
  ...input,
  status: input.status === 'REVIEW' ? 'IN_REVIEW' : input.status,
});

const appendActivity = (
  storeData: WorkspaceStoreData,
  entry: Omit<ActivityEntry, 'id' | 'createdAt' | 'actor'> & { actor?: string }
) => {
  const item: ActivityEntry = {
    id: nextUniqueId(storeData.activities),
    actor: entry.actor || getCurrentActorName(),
    action: entry.action,
    target: entry.target,
    projectId: entry.projectId,
    projectName: entry.projectName,
    taskId: entry.taskId,
    type: entry.type,
    createdAt: new Date().toISOString(),
  };
  storeData.activities = [item, ...storeData.activities].slice(0, 80);
};

// ================= PROJECTS =================

export const listProjects = async (): Promise<Project[]> => {
  if (!isMockSession()) {
    try {
      const res = await api.get('/projects');
      const list = unwrapList<any>(res.data);
      if (list) {
        const normalized = list.map(normalizeProjectFromApi);
        const current = readStore();
        current.projects = normalized;
        writeStore(current);
        return normalized;
      }
    } catch {
      // Fallback to local store
    }
  }
  return readStore().projects;
};

export const getProjectById = async (id: number): Promise<Project | null> => {
  if (!isMockSession()) {
    try {
      const res = await api.get(`/projects/${id}`);
      if (res.data) return normalizeProjectFromApi(res.data);
    } catch {
      // Fallback to local store
    }
  }
  const storeData = readStore();
  return storeData.projects.find((p) => p.id === id) || null;
};

export interface CreateProjectInput {
  name: string;
  description: string;
  objectives?: string;
  budget?: number;
  startDate?: string;
  endDate?: string;
  status?: ProjectStatus;
  priority?: TaskPriority;
  category?: string;
  tags?: string;
  visibility?: 'PUBLIC' | 'PRIVATE';
  teamName?: string;
}

export const createProjectRecord = async (input: CreateProjectInput): Promise<Project> => {
  const actor = getCurrentActorName();
  if (!isMockSession()) {
    try {
      const res = await api.post('/projects', serializeProjectForApi(input));
      if (res.data) {
        const created = normalizeProjectFromApi(res.data);
        const s = readStore();
        s.projects = [created, ...s.projects.filter((p) => p.id !== created.id)];
        if (!s.branches.some((b) => b.projectId === created.id)) {
          const initHash = shortHash();
          const nowIso = new Date().toISOString();
          s.branches.unshift({
            id: Date.now() + 1,
            projectId: created.id,
            name: 'main',
            baseBranch: 'main',
            lastCommitMessage: `chore: initialize ${created.name} repository`,
            lastCommitHash: initHash,
            ahead: 0,
            behind: 0,
            updatedAt: nowIso,
          });
          s.commits.unshift({
            id: Date.now() + 2,
            projectId: created.id,
            branch: 'main',
            hash: initHash,
            message: `chore: initialize ${created.name} repository`,
            author: actor,
            filesChanged: 1,
            additions: 12,
            deletions: 0,
            createdAt: nowIso,
          });
          s.repoFiles.unshift({
            id: Date.now() + 3,
            projectId: created.id,
            branch: 'main',
            path: 'README.md',
            name: 'README.md',
            language: 'Markdown',
            lastCommit: `chore: initialize ${created.name} repository`,
            updatedAt: nowIso,
            content: `# ${created.name}\n\n${created.description || 'Project repository workspace.'}`,
          });
        }
        writeStore(s);
        return created;
      }
    } catch {
      // Continue to local creation
    }
  }

  const s = readStore();
  const nextId = s.projects.reduce((max, p) => Math.max(max, p.id), 0) + 1;
  const nowIso = new Date().toISOString();
  const slug = slugify(input.name);

  const newProject: Project = {
    id: nextId,
    name: input.name.trim(),
    description: input.description?.trim() || 'Project workspace initialized manually.',
    objectives: input.objectives?.trim() || 'Define milestones, track issues, and deliver on schedule.',
    budget: input.budget ? Number(input.budget) : undefined,
    startDate: input.startDate || nowIso.split('T')[0],
    endDate: input.endDate || undefined,
    status: input.status || 'ACTIVE',
    priority: input.priority || 'MEDIUM',
    category: input.category || 'Software',
    tags: input.tags || '',
    repoSlug: `acme-inc/${slug}`,
    visibility: input.visibility || 'PRIVATE',
    defaultBranch: 'main',
    stars: 0,
    starredByCurrentUser: false,
    readme: `# ${input.name.trim()}\n\n${input.description?.trim() || 'Project repository workspace.'}\n\n## Objectives\n${input.objectives?.trim() || '- Track tasks, branches, and pull requests.'}`,
    managerName: actor,
    teamName: input.teamName || 'Engineering Core',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  s.projects = [newProject, ...s.projects];

  // Seed initial Git main branch, initial commit & README file so GitHub features work out-of-the-box on any newly created project!
  const initHash = shortHash();
  s.branches.unshift({
    id: Date.now() + 1,
    projectId: newProject.id,
    name: 'main',
    baseBranch: 'main',
    lastCommitMessage: `chore: initialize ${newProject.name} repository`,
    lastCommitHash: initHash,
    ahead: 0,
    behind: 0,
    updatedAt: nowIso,
  });
  s.commits.unshift({
    id: Date.now() + 2,
    projectId: newProject.id,
    branch: 'main',
    hash: initHash,
    message: `chore: initialize ${newProject.name} repository`,
    author: actor,
    filesChanged: 1,
    additions: 18,
    deletions: 0,
    createdAt: nowIso,
  });
  s.repoFiles.unshift({
    id: Date.now() + 3,
    projectId: newProject.id,
    branch: 'main',
    path: 'README.md',
    name: 'README.md',
    language: 'Markdown',
    lastCommit: `chore: initialize ${newProject.name} repository`,
    updatedAt: nowIso,
    content: newProject.readme || `# ${newProject.name}`,
  });

  appendActivity(s, {
    actor,
    action: 'created project repository',
    target: newProject.name,
    projectId: newProject.id,
    projectName: newProject.name,
    type: 'PROJECT',
  });

  writeStore(s);
  return newProject;
};

export const updateProjectRecord = async (
  projectId: number,
  updates: Partial<Project>
): Promise<Project | null> => {
  if (!isMockSession()) {
    try {
      const currentProj = readStore().projects.find((p) => p.id === projectId);
      const res = await api.put(
        `/projects/${projectId}`,
        serializeProjectForApi({ ...currentProj, ...updates })
      );
      if (res.data) {
        const normalized = normalizeProjectFromApi(res.data);
        const s = readStore();
        s.projects = s.projects.map((p) => (p.id === projectId ? { ...p, ...normalized } : p));
        writeStore(s);
        return normalized;
      }
    } catch {
      // Fallback to local update
    }
  }

  const s = readStore();
  let updatedProj: Project | null = null;
  s.projects = s.projects.map((p) => {
    if (p.id !== projectId) return p;
    updatedProj = {
      ...p,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    return updatedProj;
  });

  if (updatedProj) {
    // Sync projectName across tasks/sprints if name changed
    if (updates.name) {
      s.tasks = s.tasks.map((t) =>
        t.projectId === projectId ? { ...t, projectName: updates.name } : t
      );
      s.sprints = s.sprints.map((sp) =>
        sp.projectId === projectId ? { ...sp, projectName: updates.name } : sp
      );
    }
    appendActivity(s, {
      action: 'updated project settings for',
      target: updatedProj.name,
      projectId,
      projectName: updatedProj.name,
      type: 'PROJECT',
    });
    writeStore(s);
  }
  return updatedProj;
};

export const toggleProjectStar = async (projectId: number): Promise<Project | null> => {
  const s = readStore();
  let updated: Project | null = null;
  s.projects = s.projects.map((p) => {
    if (p.id !== projectId) return p;
    const starred = !p.starredByCurrentUser;
    const stars = Math.max(0, (p.stars || 0) + (starred ? 1 : -1));
    updated = { ...p, starredByCurrentUser: starred, stars };
    return updated;
  });
  writeStore(s);
  return updated;
};

export const deleteProjectRecord = async (projectId: number): Promise<void> => {
  if (!isMockSession()) {
    try {
      await api.delete(`/projects/${projectId}`);
    } catch {
      // Fallback to local deletion
    }
  }

  const s = readStore();
  const deleted = s.projects.find((p) => p.id === projectId);
  s.projects = s.projects.filter((p) => p.id !== projectId);
  s.tasks = s.tasks.filter((t) => t.projectId !== projectId);
  s.sprints = s.sprints.filter((sp) => sp.projectId !== projectId);
  s.files = s.files.filter((f) => f.projectId !== projectId);
  s.branches = s.branches.filter((b) => b.projectId !== projectId);
  s.commits = s.commits.filter((c) => c.projectId !== projectId);
  s.pullRequests = s.pullRequests.filter((pr) => pr.projectId !== projectId);
  s.repoFiles = s.repoFiles.filter((rf) => rf.projectId !== projectId);

  if (deleted) {
    appendActivity(s, {
      action: 'deleted project',
      target: deleted.name,
      type: 'PROJECT',
    });
  }
  writeStore(s);
};

// ================= TASKS / ISSUES =================

export const listTasks = async (projectId?: number): Promise<Task[]> => {
  if (!isMockSession()) {
    try {
      const endpoint = projectId ? `/tasks/project/${projectId}` : '/tasks';
      const res = await api.get(endpoint);
      const data = unwrapList<any>(res.data);
      if (data) return data.map(normalizeTaskFromApi);
    } catch {
      // Fallback
    }
  }

  const all = readStore().tasks;
  return projectId ? all.filter((t) => t.projectId === projectId) : all;
};

export const getTaskById = async (taskId: number): Promise<Task | null> => {
  if (!isMockSession()) {
    try {
      const res = await api.get(`/tasks/${taskId}`);
      if (res.data) return normalizeTaskFromApi(res.data);
    } catch {
      // Fallback
    }
  }
  return readStore().tasks.find((t) => t.id === taskId) || null;
};

export interface CreateTaskInput {
  title: string;
  description?: string;
  priority?: TaskPriority;
  status?: TaskStatus;
  taskType?: TaskType;
  labels?: string[];
  branchName?: string;
  dueDate?: string;
  estimatedHours?: number;
  actualHours?: number;
  storyPoints?: number;
  blockedByTaskIds?: number[];
  projectId?: number;
  assigneeId?: number;
  sprintId?: number;
}

export const createTaskRecord = async (input: CreateTaskInput): Promise<Task> => {
  if (!isMockSession() && input.projectId) {
    try {
      const res = await api.post('/tasks', serializeTaskForApi(input));
      if (res.data) {
        const created = normalizeTaskFromApi(res.data);
        const s = readStore();
        s.tasks = [created, ...s.tasks.filter((t) => t.id !== created.id)];
        writeStore(s);
        return created;
      }
    } catch {
      // Fallback
    }
  }

  const s = readStore();
  const nextId = s.tasks.reduce((max, t) => Math.max(max, t.id), 100) + 1;
  const nextIssueNum = s.tasks.reduce((max, t) => Math.max(max, t.issueNumber || t.id), 100) + 1;
  const proj = input.projectId ? s.projects.find((p) => p.id === input.projectId) : undefined;
  const assignee = input.assigneeId ? s.employees.find((e) => e.id === input.assigneeId) : undefined;
  const sprint = input.sprintId ? s.sprints.find((sp) => sp.id === input.sprintId) : undefined;
  const nowIso = new Date().toISOString();

  const newTask: Task = {
    id: nextId,
    issueNumber: nextIssueNum,
    title: input.title.trim(),
    description: input.description?.trim() || '',
    taskType: input.taskType || 'ISSUE',
    labels: input.labels && input.labels.length > 0 ? input.labels : ['enhancement'],
    branchName: input.branchName || '',
    priority: input.priority || 'MEDIUM',
    status: input.status || 'TODO',
    dueDate: input.dueDate || undefined,
    estimatedHours: input.estimatedHours ?? 8,
    actualHours: input.actualHours ?? 0,
    storyPoints: input.storyPoints ?? 3,
    blockedByTaskIds: input.blockedByTaskIds || [],
    timeLogs: [],
    watchers: [getCurrentActorName()],
    projectId: proj?.id,
    projectName: proj?.name || 'Independent',
    assigneeId: assignee?.id,
    assigneeName: assignee ? `${assignee.firstName} ${assignee.lastName}` : undefined,
    sprintId: sprint?.id,
    sprintName: sprint?.name,
    checklist: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  s.tasks = [newTask, ...s.tasks];
  appendActivity(s, {
    action: `opened #${newTask.issueNumber}`,
    target: newTask.title,
    projectId: proj?.id,
    projectName: proj?.name,
    taskId: newTask.id,
    type: 'TASK',
  });
  writeStore(s);
  return newTask;
};

export const updateTaskRecord = async (
  taskId: number,
  updates: Partial<Task>
): Promise<Task | null> => {
  if (!isMockSession()) {
    try {
      const currentTask = readStore().tasks.find((t) => t.id === taskId);
      const mergedPayload = serializeTaskForApi({ ...currentTask, ...updates });
      if (mergedPayload.projectId) {
        const res = await api.put(`/tasks/${taskId}`, mergedPayload);
        if (res.data) {
          const normalized = normalizeTaskFromApi(res.data);
          const s = readStore();
          s.tasks = s.tasks.map((t) => (t.id === taskId ? { ...t, ...normalized } : t));
          writeStore(s);
          return normalized;
        }
      }
    } catch {
      // Fallback
    }
  }

  const s = readStore();
  let updated: Task | null = null;
  let prevStatus: TaskStatus | undefined;

  s.tasks = s.tasks.map((t) => {
    if (t.id !== taskId) return t;
    prevStatus = t.status;
    const proj =
      updates.projectId !== undefined
        ? s.projects.find((p) => p.id === updates.projectId)
        : s.projects.find((p) => p.id === t.projectId);
    const emp =
      updates.assigneeId !== undefined
        ? s.employees.find((e) => e.id === updates.assigneeId)
        : s.employees.find((e) => e.id === t.assigneeId);
    const sp =
      updates.sprintId !== undefined
        ? s.sprints.find((item) => item.id === updates.sprintId)
        : s.sprints.find((item) => item.id === t.sprintId);

    updated = {
      ...t,
      ...updates,
      projectName: updates.projectId === undefined ? t.projectName : proj?.name || 'Independent',
      assigneeName:
        updates.assigneeId === undefined
          ? t.assigneeName
          : emp
          ? `${emp.firstName} ${emp.lastName}`
          : undefined,
      sprintName: updates.sprintId === undefined ? t.sprintName : sp?.name,
      updatedAt: new Date().toISOString(),
    };
    return updated;
  });

  if (updated) {
    if (updates.status && updates.status !== prevStatus) {
      appendActivity(s, {
        action:
          updates.status === 'DONE'
            ? `closed #${updated.issueNumber || updated.id}`
            : `moved #${updated.issueNumber || updated.id} to ${updates.status}`,
        target: updated.title,
        projectId: updated.projectId,
        projectName: updated.projectName,
        taskId: updated.id,
        type: 'TASK',
      });
    } else if (updates.assigneeId !== undefined) {
      appendActivity(s, {
        action: `assigned #${updated.issueNumber || updated.id} to`,
        target: updated.assigneeName || 'Unassigned',
        projectId: updated.projectId,
        projectName: updated.projectName,
        taskId: updated.id,
        type: 'TASK',
      });
    } else if (updates.priority) {
      appendActivity(s, {
        action: `set priority on #${updated.issueNumber || updated.id} to`,
        target: updates.priority,
        projectId: updated.projectId,
        projectName: updated.projectName,
        taskId: updated.id,
        type: 'TASK',
      });
    }
    writeStore(s);
  }
  return updated;
};

export const moveTaskStatus = async (taskId: number, status: TaskStatus): Promise<Task | null> => {
  if (!isMockSession()) {
    try {
      await api.patch(`/tasks/${taskId}/position`, {
        status: status === 'REVIEW' ? 'IN_REVIEW' : status,
        position: 0,
      });
    } catch {
      // Fallback
    }
  }
  return updateTaskRecord(taskId, { status });
};

export const deleteTaskRecord = async (taskId: number): Promise<void> => {
  if (!isMockSession()) {
    try {
      await api.delete(`/tasks/${taskId}`);
    } catch {
      // Fallback
    }
  }
  const s = readStore();
  const target = s.tasks.find((t) => t.id === taskId);
  s.tasks = s.tasks
    .filter((t) => t.id !== taskId)
    .map((t) =>
      t.blockedByTaskIds?.includes(taskId)
        ? { ...t, blockedByTaskIds: t.blockedByTaskIds.filter((id) => id !== taskId) }
        : t
    );
  s.comments = s.comments.filter((c) => c.taskId !== taskId);
  s.files = s.files.filter((f) => f.taskId !== taskId);
  if (s.activeTimer?.taskId === taskId) {
    s.activeTimer = null;
  }
  if (target) {
    appendActivity(s, {
      action: `removed #${target.issueNumber || target.id}`,
      target: target.title,
      projectId: target.projectId,
      projectName: target.projectName,
      type: 'TASK',
    });
  }
  writeStore(s);
};

// ================= CHECKLIST & COMMENTS =================

export const updateTaskChecklist = async (
  taskId: number,
  checklist: ChecklistItem[]
): Promise<Task | null> => {
  return updateTaskRecord(taskId, { checklist });
};

export const listTaskComments = async (taskId: number): Promise<Comment[]> => {
  if (!isMockSession()) {
    try {
      const res = await api.get(`/tasks/${taskId}/comments`);
      const list = unwrapList<Comment>(res.data);
      if (list) return list;
    } catch {
      // Fallback
    }
  }
  return readStore().comments.filter((c) => c.taskId === taskId);
};

export const addTaskComment = async (taskId: number, content: string): Promise<Comment> => {
  if (!isMockSession()) {
    try {
      const res = await api.post(`/tasks/${taskId}/comments`, { content });
      if (res.data) return res.data;
    } catch {
      // Fallback
    }
  }
  const s = readStore();
  const task = s.tasks.find((t) => t.id === taskId);
  const newComment: Comment = {
    id: Date.now() + Math.floor(Math.random() * 1000),
    content,
    taskId,
    userId: getCurrentActorId(),
    userName: getCurrentActorName(),
    createdAt: new Date().toISOString(),
  };
  s.comments = [...s.comments, newComment];
  appendActivity(s, {
    action: `commented on #${task?.issueNumber || taskId}`,
    target: content.slice(0, 60),
    projectId: task?.projectId,
    projectName: task?.projectName,
    taskId,
    type: 'COMMENT',
  });
  writeStore(s);
  return newComment;
};

// ================= SPRINTS / MILESTONES =================

export const listProjectSprints = async (projectId?: number): Promise<Sprint[]> => {
  if (!isMockSession() && projectId) {
    try {
      const res = await api.get(`/projects/${projectId}/sprints`);
      const list = unwrapList<Sprint>(res.data);
      if (list) return list;
    } catch {
      // Fallback
    }
  }
  const all = readStore().sprints;
  return projectId ? all.filter((sp) => sp.projectId === projectId) : all;
};

export const createSprintRecord = async (input: {
  projectId: number;
  name: string;
  goal?: string;
  startDate?: string;
  endDate?: string;
  status?: SprintStatus;
}): Promise<Sprint> => {
  const s = readStore();
  const proj = s.projects.find((p) => p.id === input.projectId);
  const nextId = s.sprints.reduce((m, sp) => Math.max(m, sp.id), 0) + 1;
  const nowIso = new Date().toISOString();

  const sprint: Sprint = {
    id: nextId,
    name: input.name.trim(),
    goal: input.goal?.trim() || 'Complete milestone deliverables.',
    startDate: input.startDate || nowIso.split('T')[0],
    endDate: input.endDate || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    status: input.status || 'FUTURE',
    projectId: input.projectId,
    projectName: proj?.name,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  s.sprints = [...s.sprints, sprint];
  appendActivity(s, {
    action: 'created milestone',
    target: sprint.name,
    projectId: input.projectId,
    projectName: proj?.name,
    type: 'SPRINT',
  });
  writeStore(s);
  return sprint;
};

export const updateSprintStatus = async (
  sprintId: number,
  status: SprintStatus
): Promise<Sprint | null> => {
  const s = readStore();
  let updated: Sprint | null = null;
  s.sprints = s.sprints.map((sp) => {
    if (sp.id !== sprintId) return sp;
    updated = { ...sp, status, updatedAt: new Date().toISOString() };
    return updated;
  });
  if (updated) {
    appendActivity(s, {
      action: `marked milestone ${status.toLowerCase()}`,
      target: updated.name,
      projectId: updated.projectId,
      projectName: updated.projectName,
      type: 'SPRINT',
    });
    writeStore(s);
  }
  return updated;
};

export const deleteSprintRecord = async (sprintId: number): Promise<void> => {
  const s = readStore();
  s.sprints = s.sprints.filter((sp) => sp.id !== sprintId);
  s.tasks = s.tasks.map((t) =>
    t.sprintId === sprintId ? { ...t, sprintId: undefined, sprintName: undefined } : t
  );
  writeStore(s);
};

// ================= PROJECT FILES =================

export const listProjectFiles = (projectId: number, taskId?: number): ProjectFile[] => {
  const all = readStore().files.filter((f) => f.projectId === projectId);
  return taskId ? all.filter((f) => f.taskId === taskId) : all;
};

export const addProjectFileRecord = (input: {
  projectId: number;
  taskId?: number;
  name: string;
  size: string;
  fileType: string;
  content?: string;
  dataUrl?: string;
}): ProjectFile => {
  const s = readStore();
  const proj = s.projects.find((p) => p.id === input.projectId);
  const file: ProjectFile = {
    id: Date.now() + Math.floor(Math.random() * 1000),
    projectId: input.projectId,
    taskId: input.taskId,
    name: input.name,
    size: input.size,
    fileType: input.fileType,
    uploader: getCurrentActorName(),
    content: input.content,
    dataUrl: input.dataUrl,
    createdAt: new Date().toISOString(),
  };
  s.files = [file, ...s.files];
  appendActivity(s, {
    action: 'uploaded artifact',
    target: file.name,
    projectId: input.projectId,
    projectName: proj?.name,
    type: 'FILE',
  });
  writeStore(s);
  return file;
};

export const deleteProjectFileRecord = (fileId: number) => {
  const s = readStore();
  s.files = s.files.filter((f) => f.id !== fileId);
  writeStore(s);
};

// ================= GITHUB-STYLE REPO / BRANCHES / COMMITS / PRS =================

export const listProjectBranches = (projectId: number): GitBranch[] =>
  readStore().branches.filter((b) => b.projectId === projectId);

export const listProjectCommits = (projectId: number, branch?: string): GitCommit[] => {
  const all = readStore().commits.filter((c) => c.projectId === projectId);
  return branch ? all.filter((c) => c.branch === branch) : all;
};

export const listProjectPullRequests = (projectId: number): PullRequest[] =>
  readStore().pullRequests.filter((pr) => pr.projectId === projectId);

export const listProjectRepoFiles = (projectId: number, branch = 'main'): RepoTreeFile[] => {
  const all = readStore().repoFiles.filter((rf) => rf.projectId === projectId);
  const onBranch = all.filter((rf) => rf.branch === branch);
  if (onBranch.length > 0) return onBranch;
  return all.filter((rf) => rf.branch === 'main');
};

export const createBranchRecord = (
  projectId: number,
  name: string,
  baseBranch = 'main'
): GitBranch => {
  const s = readStore();
  const cleanName = name.trim().replace(/\s+/g, '-');
  const proj = s.projects.find((p) => p.id === projectId);
  const base = s.branches.find((b) => b.projectId === projectId && b.name === baseBranch);
  const hash = shortHash();
  const branch: GitBranch = {
    id: nextUniqueId(s.branches),
    projectId,
    name: cleanName,
    baseBranch,
    lastCommitMessage: base?.lastCommitMessage || `branch created from ${baseBranch}`,
    lastCommitHash: hash,
    ahead: 0,
    behind: 0,
    updatedAt: new Date().toISOString(),
  };

  s.branches = [...s.branches, branch];
  // Clone repo files to branch so edits on branch remain isolated until merge
  const baseFiles = s.repoFiles.filter((f) => f.projectId === projectId && f.branch === baseBranch);
  const cloned = baseFiles.map((f) => ({
    ...f,
    id: nextUniqueId(s.repoFiles),
    branch: cleanName,
  }));
  s.repoFiles = [...s.repoFiles, ...cloned];

  appendActivity(s, {
    action: 'created branch',
    target: `${cleanName} (from ${baseBranch})`,
    projectId,
    projectName: proj?.name,
    type: 'COMMIT',
  });
  writeStore(s);
  return branch;
};

export const commitFileChangeRecord = (input: {
  projectId: number;
  branch: string;
  path: string;
  content: string;
  commitMessage: string;
  linkedIssueId?: number;
}): GitCommit => {
  const s = readStore();
  const proj = s.projects.find((p) => p.id === input.projectId);
  const actor = getCurrentActorName();
  const hash = shortHash();
  const nowIso = new Date().toISOString();
  const fileName = input.path.split('/').pop() || input.path;
  const ext = fileName.split('.').pop()?.toUpperCase() || 'TXT';
  const langMap: Record<string, string> = {
    TS: 'TypeScript',
    TSX: 'TypeScript',
    JS: 'JavaScript',
    MD: 'Markdown',
    YML: 'YAML',
    YAML: 'YAML',
    SQL: 'SQL',
    JAVA: 'Java',
    JSON: 'JSON',
  };

  const existing = s.repoFiles.find(
    (f) => f.projectId === input.projectId && f.branch === input.branch && f.path === input.path
  );
  if (existing) {
    existing.content = input.content;
    existing.lastCommit = input.commitMessage;
    existing.updatedAt = nowIso;
  } else {
    s.repoFiles.unshift({
      id: nextUniqueId(s.repoFiles),
      projectId: input.projectId,
      branch: input.branch,
      path: input.path,
      name: fileName,
      language: langMap[ext] || 'Text',
      lastCommit: input.commitMessage,
      updatedAt: nowIso,
      content: input.content,
    });
  }

  const commit: GitCommit = {
    id: nextUniqueId(s.commits),
    projectId: input.projectId,
    branch: input.branch,
    hash,
    message: input.commitMessage,
    author: actor,
    filesChanged: 1,
    additions: Math.max(1, input.content.split('\n').length),
    deletions: existing ? 2 : 0,
    createdAt: nowIso,
  };
  s.commits = [commit, ...s.commits];

  s.branches = s.branches.map((b) =>
    b.projectId === input.projectId && b.name === input.branch
      ? {
          ...b,
          lastCommitHash: hash,
          lastCommitMessage: input.commitMessage,
          ahead: b.name === (proj?.defaultBranch || 'main') ? b.ahead : b.ahead + 1,
          updatedAt: nowIso,
        }
      : b
  );

  if (fileName.toLowerCase() === 'readme.md' && input.branch === (proj?.defaultBranch || 'main')) {
    s.projects = s.projects.map((p) =>
      p.id === input.projectId ? { ...p, readme: input.content, updatedAt: nowIso } : p
    );
  }

  appendActivity(s, {
    actor,
    action: `committed ${hash} to ${input.branch}`,
    target: input.commitMessage,
    projectId: input.projectId,
    projectName: proj?.name,
    type: 'COMMIT',
  });
  writeStore(s);
  return commit;
};

export const createPullRequestRecord = (input: {
  projectId: number;
  title: string;
  description: string;
  sourceBranch: string;
  targetBranch: string;
  linkedTaskIds?: number[];
  reviewers?: string[];
}): PullRequest => {
  const s = readStore();
  const proj = s.projects.find((p) => p.id === input.projectId);
  const nextNumber = s.pullRequests.reduce((max, pr) => Math.max(max, pr.number), 40) + 1;
  const nowIso = new Date().toISOString();
  const pr: PullRequest = {
    id: nextUniqueId(s.pullRequests),
    number: nextNumber,
    projectId: input.projectId,
    title: input.title.trim(),
    description: input.description.trim(),
    sourceBranch: input.sourceBranch,
    targetBranch: input.targetBranch,
    status: 'OPEN',
    author: getCurrentActorName(),
    reviewers: input.reviewers || [],
    linkedTaskIds: input.linkedTaskIds || [],
    checksPassed: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  s.pullRequests = [pr, ...s.pullRequests];
  appendActivity(s, {
    action: `opened PR #${pr.number}`,
    target: pr.title,
    projectId: input.projectId,
    projectName: proj?.name,
    type: 'PR',
  });
  writeStore(s);
  return pr;
};

export const updatePullRequestStatus = (
  prId: number,
  status: PullRequestStatus,
  closeLinkedTasks = true
): PullRequest | null => {
  const s = readStore();
  let updated: PullRequest | null = null;
  const nowIso = new Date().toISOString();

  s.pullRequests = s.pullRequests.map((pr) => {
    if (pr.id !== prId) return pr;
    updated = { ...pr, status, updatedAt: nowIso };
    return updated;
  });

  if (updated) {
    const proj = s.projects.find((p) => p.id === updated!.projectId);
    if (status === 'MERGED') {
      // Create merge commit on target branch
      const mergeHash = shortHash();
      s.commits = [
        {
          id: nextUniqueId(s.commits),
          projectId: updated.projectId,
          branch: updated.targetBranch,
          hash: mergeHash,
          message: `Merge pull request #${updated.number} from ${updated.sourceBranch}`,
          author: getCurrentActorName(),
          filesChanged: 3,
          additions: 64,
          deletions: 12,
          createdAt: nowIso,
        },
        ...s.commits,
      ];
      // Sync modified files from sourceBranch into targetBranch
      const srcFiles = s.repoFiles.filter(
        (f) => f.projectId === updated!.projectId && f.branch === updated!.sourceBranch
      );
      srcFiles.forEach((sf) => {
        const targetFile = s.repoFiles.find(
          (tf) =>
            tf.projectId === updated!.projectId &&
            tf.branch === updated!.targetBranch &&
            tf.path === sf.path
        );
        if (targetFile) {
          targetFile.content = sf.content;
          targetFile.lastCommit = `Merge PR #${updated!.number}`;
          targetFile.updatedAt = nowIso;
        } else {
          s.repoFiles.push({
            ...sf,
            id: nextUniqueId(s.repoFiles),
            branch: updated!.targetBranch,
            updatedAt: nowIso,
          });
        }
      });

      s.branches = s.branches.map((b) =>
        b.projectId === updated!.projectId && b.name === updated!.sourceBranch
          ? { ...b, ahead: 0, behind: 0 }
          : b
      );

      if (closeLinkedTasks && updated.linkedTaskIds.length > 0) {
        s.tasks = s.tasks.map((t) =>
          updated!.linkedTaskIds.includes(t.id)
            ? { ...t, status: 'DONE', updatedAt: nowIso }
            : t
        );
      }
    }

    appendActivity(s, {
      action: `${status.toLowerCase()} PR #${updated.number}`,
      target: updated.title,
      projectId: updated.projectId,
      projectName: proj?.name,
      type: 'PR',
    });
    writeStore(s);
  }
  return updated;
};

// ================= TEAM / EMPLOYEES =================

export const listEmployees = async (): Promise<User[]> => {
  if (!isMockSession()) {
    try {
      const res = await api.get('/employees');
      const list = unwrapList<User>(res.data);
      if (list) {
        const s = readStore();
        s.employees = list;
        writeStore(s);
        return list;
      }
    } catch {
      // Fallback
    }
  }
  return readStore().employees;
};

export const inviteEmployeeRecord = async (input: {
  email: string;
  firstName: string;
  lastName: string;
  role: User['role'];
}): Promise<User> => {
  const cleanEmail = input.email.trim();
  const s = readStore();
  if (s.employees.some((e) => e.email.toLowerCase() === cleanEmail.toLowerCase())) {
    throw new Error('A team member with this email has already been invited.');
  }

  if (!isMockSession()) {
    try {
      const tempPassword =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `Tf!${crypto.randomUUID().slice(0, 12)}`
          : `Tf!${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      const res = await api.post('/employees', {
        email: cleanEmail,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        password: tempPassword,
        role: input.role.replace(/^ROLE_/, ''),
        username: cleanEmail.split('@')[0],
      });
      if (res.data) {
        const invited: User = { ...res.data, isInvited: true };
        s.employees = [...s.employees, invited];
        writeStore(s);
        return invited;
      }
    } catch (err: any) {
      const status = err?.response?.status;
      if (status && status >= 400 && status < 500) {
        throw new Error(err?.response?.data?.message || 'Unable to invite team member.');
      }
    }
  }

  const nextId = s.employees.reduce((m, e) => Math.max(m, e.id), 0) + 1;
  const nowIso = new Date().toISOString();
  const user: User = {
    id: nextId,
    username: cleanEmail.split('@')[0],
    email: cleanEmail,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    role: input.role,
    isInvited: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  s.employees = [...s.employees, user];
  appendActivity(s, {
    action: 'invited team member',
    target: `${user.firstName} ${user.lastName}`,
    type: 'PROJECT',
  });
  writeStore(s);
  return user;
};

export const updateEmployeeRoleRecord = async (
  employeeId: number,
  role: User['role']
): Promise<User | null> => {
  const s = readStore();
  const target = s.employees.find((e) => e.id === employeeId);
  if (!target) return null;

  if (!isMockSession()) {
    try {
      await api.put(`/employees/${employeeId}`, {
        firstName: target.firstName,
        lastName: target.lastName,
        role: role.replace(/^ROLE_/, ''),
        isActive: true,
      });
    } catch {
      // Fall back to local role update
    }
  }

  let updated: User | null = null;
  s.employees = s.employees.map((e) => {
    if (e.id !== employeeId) return e;
    updated = { ...e, role, updatedAt: new Date().toISOString() };
    return updated;
  });
  if (updated) {
    writeStore(s);
  }
  return updated;
};

export const deleteEmployeeRecord = async (employeeId: number): Promise<void> => {
  if (!isMockSession()) {
    try {
      await api.delete(`/employees/${employeeId}`);
    } catch {
      // Fall back to local removal
    }
  }

  const s = readStore();
  const removed = s.employees.find((e) => e.id === employeeId);
  s.employees = s.employees.filter((e) => e.id !== employeeId);
  s.tasks = s.tasks.map((t) =>
    t.assigneeId === employeeId ? { ...t, assigneeId: undefined, assigneeName: undefined } : t
  );
  if (removed) {
    appendActivity(s, {
      action: 'removed team member',
      target: `${removed.firstName} ${removed.lastName}`,
      type: 'PROJECT',
    });
  }
  writeStore(s);
};

// ================= ACTIVITIES & POWER TASK OPERATIONS =================

export const listActivities = (projectId?: number): ActivityEntry[] => {
  const all = readStore().activities;
  return projectId ? all.filter((a) => a.projectId === projectId) : all;
};

export const listTaskActivities = (taskId: number): ActivityEntry[] => {
  return readStore().activities.filter((a) => a.taskId === taskId);
};

export const listAllFiles = (): ProjectFile[] => readStore().files;

export const listTaskPullRequests = (taskId: number): PullRequest[] =>
  readStore().pullRequests.filter((pr) => pr.linkedTaskIds.includes(taskId));

export const duplicateTaskRecord = async (taskId: number): Promise<Task | null> => {
  const s = readStore();
  const orig = s.tasks.find((t) => t.id === taskId);
  if (!orig) return null;

  const nextId = s.tasks.reduce((max, t) => Math.max(max, t.id), 100) + 1;
  const nextIssueNum = s.tasks.reduce((max, t) => Math.max(max, t.issueNumber || t.id), 100) + 1;
  const nowIso = new Date().toISOString();

  const clone: Task = {
    ...orig,
    id: nextId,
    issueNumber: nextIssueNum,
    title: `${orig.title} (Copy)`,
    status: 'TODO',
    actualHours: 0,
    timeLogs: [],
    checklist: (orig.checklist || []).map((c) => ({
      id: nextUniqueId(orig.checklist),
      title: c.title,
      done: false,
    })),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  s.tasks = [clone, ...s.tasks];
  appendActivity(s, {
    action: `cloned #${orig.issueNumber || orig.id} into #${clone.issueNumber}`,
    target: clone.title,
    projectId: clone.projectId,
    projectName: clone.projectName,
    taskId: clone.id,
    type: 'TASK',
  });
  writeStore(s);
  return clone;
};

export const bulkUpdateTasks = async (
  taskIds: number[],
  updates: Partial<Task>
): Promise<void> => {
  if (taskIds.length === 0) return;
  const s = readStore();
  const idSet = new Set(taskIds);
  const emp = updates.assigneeId !== undefined
    ? s.employees.find((e) => e.id === updates.assigneeId)
    : undefined;
  const sp = updates.sprintId !== undefined
    ? s.sprints.find((item) => item.id === updates.sprintId)
    : undefined;
  const nowIso = new Date().toISOString();

  s.tasks = s.tasks.map((t) => {
    if (!idSet.has(t.id)) return t;
    return {
      ...t,
      ...updates,
      assigneeName:
        updates.assigneeId === undefined
          ? t.assigneeName
          : emp
          ? `${emp.firstName} ${emp.lastName}`
          : undefined,
      sprintName: updates.sprintId === undefined ? t.sprintName : sp?.name,
      updatedAt: nowIso,
    };
  });

  appendActivity(s, {
    action: `bulk updated ${taskIds.length} task${taskIds.length > 1 ? 's' : ''}`,
    target: updates.status ? `Status → ${updates.status}` : updates.priority ? `Priority → ${updates.priority}` : 'Fields updated',
    type: 'TASK',
  });
  writeStore(s);
};

export const bulkDeleteTasks = async (taskIds: number[]): Promise<void> => {
  if (taskIds.length === 0) return;
  const s = readStore();
  const idSet = new Set(taskIds);
  s.tasks = s.tasks
    .filter((t) => !idSet.has(t.id))
    .map((t) =>
      t.blockedByTaskIds?.some((bid) => idSet.has(bid))
        ? { ...t, blockedByTaskIds: t.blockedByTaskIds.filter((bid) => !idSet.has(bid)) }
        : t
    );
  s.comments = s.comments.filter((c) => !idSet.has(c.taskId));
  s.files = s.files.filter((f) => !f.taskId || !idSet.has(f.taskId));
  if (s.activeTimer && idSet.has(s.activeTimer.taskId)) {
    s.activeTimer = null;
  }
  appendActivity(s, {
    action: `deleted ${taskIds.length} task${taskIds.length > 1 ? 's' : ''}`,
    target: 'Bulk cleanup',
    type: 'TASK',
  });
  writeStore(s);
};

export const getActiveTimer = (): ActiveTaskTimer | null => readStore().activeTimer || null;

export const startTaskTimer = (taskId: number): ActiveTaskTimer => {
  const s = readStore();
  const timer: ActiveTaskTimer = {
    taskId,
    startedAt: new Date().toISOString(),
  };
  s.activeTimer = timer;
  writeStore(s);
  return timer;
};

export const stopTaskTimer = (note = 'Tracked via live task timer'): TimeLogEntry | null => {
  const s = readStore();
  const timer = s.activeTimer;
  if (!timer) return null;

  const elapsedMs = Math.max(0, Date.now() - new Date(timer.startedAt).getTime());
  const rawHours = elapsedMs / 3600000;
  const loggedHours = Number(Math.max(0.1, rawHours).toFixed(2));
  const actor = getCurrentActorName();
  const entry: TimeLogEntry = {
    id: nextUniqueId(),
    taskId: timer.taskId,
    actor,
    hours: loggedHours,
    note,
    createdAt: new Date().toISOString(),
  };

  let targetTask: Task | undefined;
  s.tasks = s.tasks.map((t) => {
    if (t.id !== timer.taskId) return t;
    targetTask = {
      ...t,
      actualHours: Number(((t.actualHours || 0) + loggedHours).toFixed(2)),
      timeLogs: [entry, ...(t.timeLogs || [])],
      updatedAt: new Date().toISOString(),
    };
    return targetTask;
  });

  s.activeTimer = null;
  if (targetTask) {
    appendActivity(s, {
      actor,
      action: `logged ${loggedHours}h on #${targetTask.issueNumber || targetTask.id}`,
      target: note,
      projectId: targetTask.projectId,
      projectName: targetTask.projectName,
      taskId: targetTask.id,
      type: 'TASK',
    });
  }
  writeStore(s);
  return entry;
};

export const logManualTaskTime = (
  taskId: number,
  hours: number,
  note: string
): TimeLogEntry | null => {
  if (!hours || hours <= 0) return null;
  const s = readStore();
  const actor = getCurrentActorName();
  const cleanHours = Number(hours.toFixed(2));
  const entry: TimeLogEntry = {
    id: Date.now() + Math.floor(Math.random() * 1000),
    taskId,
    actor,
    hours: cleanHours,
    note: note.trim() || 'Manual worklog entry',
    createdAt: new Date().toISOString(),
  };

  let targetTask: Task | undefined;
  s.tasks = s.tasks.map((t) => {
    if (t.id !== taskId) return t;
    targetTask = {
      ...t,
      actualHours: Number(((t.actualHours || 0) + cleanHours).toFixed(2)),
      timeLogs: [entry, ...(t.timeLogs || [])],
      updatedAt: new Date().toISOString(),
    };
    return targetTask;
  });

  if (targetTask) {
    appendActivity(s, {
      actor,
      action: `logged ${cleanHours}h on #${targetTask.issueNumber || targetTask.id}`,
      target: entry.note,
      projectId: targetTask.projectId,
      projectName: targetTask.projectName,
      taskId,
      type: 'TASK',
    });
    writeStore(s);
  }
  return entry;
};

export const toggleTaskDependency = async (
  taskId: number,
  blockerTaskId: number
): Promise<Task | null> => {
  if (taskId === blockerTaskId) return null;
  const s = readStore();
  let updated: Task | null = null;
  s.tasks = s.tasks.map((t) => {
    if (t.id !== taskId) return t;
    const current = t.blockedByTaskIds || [];
    const exists = current.includes(blockerTaskId);
    const next = exists
      ? current.filter((id) => id !== blockerTaskId)
      : [...current, blockerTaskId];
    updated = { ...t, blockedByTaskIds: next, updatedAt: new Date().toISOString() };
    return updated;
  });
  if (updated) {
    writeStore(s);
  }
  return updated;
};

export const createBranchFromTask = (taskId: number): GitBranch | null => {
  const s = readStore();
  const task = s.tasks.find((t) => t.id === taskId);
  if (!task || !task.projectId) return null;

  const prefix = task.taskType === 'BUG' ? 'fix' : 'feat';
  const branchSlug = `${prefix}/${task.issueNumber || task.id}-${slugify(task.title).slice(0, 28)}`;

  const existing = s.branches.find(
    (b) => b.projectId === task.projectId && b.name === branchSlug
  );
  const createdBranch =
    existing || createBranchRecord(task.projectId, branchSlug, 'main');

  const freshStore = readStore();
  freshStore.tasks = freshStore.tasks.map((t) =>
    t.id === taskId
      ? { ...t, branchName: createdBranch.name, updatedAt: new Date().toISOString() }
      : t
  );
  appendActivity(freshStore, {
    action: `linked branch to #${task.issueNumber || task.id}`,
    target: createdBranch.name,
    projectId: task.projectId,
    projectName: task.projectName,
    taskId,
    type: 'COMMIT',
  });
  writeStore(freshStore);
  return createdBranch;
};

