import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CheckSquare,
  Trello,
  Layers,
  File as FileIcon,
  BarChart3,
  Settings as SettingsIcon,
  Plus,
  Search,
  Calendar,
  Clock,
  Sparkles,
  FileText,
  UploadCloud,
  Download,
  Trash2,
  Check,
  Code2,
  GitBranch as GitBranchIcon,
  GitPullRequest,
  GitCommit as GitCommitIcon,
  GitMerge,
  Star,
  Lock,
  Globe,
  Play,
  CheckCircle2,
  XCircle,
  Tag,
  Edit3,
  ArrowLeft,
  Save,
  AlertTriangle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
} from 'recharts';
import api from '../services/api';
import {
  ActivityEntry,
  GitBranch,
  GitCommit,
  Project,
  ProjectFile,
  ProjectStatus,
  PullRequest,
  RepoTreeFile,
  Sprint,
  SprintStatus,
  Task,
  TaskPriority,
  TaskStatus,
  TaskType,
  User,
} from '../types';
import {
  addProjectFileRecord,
  commitFileChangeRecord,
  createBranchRecord,
  createPullRequestRecord,
  createSprintRecord,
  createTaskRecord,
  deleteProjectFileRecord,
  deleteProjectRecord,
  deleteSprintRecord,
  deleteTaskRecord,
  getProjectById,
  listActivities,
  listEmployees,
  listProjectBranches,
  listProjectCommits,
  listProjectFiles,
  listProjectPullRequests,
  listProjectRepoFiles,
  listProjectSprints,
  listTasks,
  moveTaskStatus,
  toggleProjectStar,
  updateProjectRecord,
  updatePullRequestStatus,
  updateSprintStatus,
  updateTaskRecord,
} from '../services/workspaceData';
import TaskDetailModal from '../components/TaskDetailModal';

type TabId = 'overview' | 'code' | 'pulls' | 'tasks' | 'kanban' | 'sprints' | 'files' | 'reports' | 'settings';

export const ProjectDetail: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const numericProjectId = Number(projectId);
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [loading, setLoading] = useState(true);

  // Core workspace entities
  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [branches, setBranches] = useState<GitBranch[]>([]);
  const [commits, setCommits] = useState<GitCommit[]>([]);
  const [pullRequests, setPullRequests] = useState<PullRequest[]>([]);
  const [repoFiles, setRepoFiles] = useState<RepoTreeFile[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [activities, setActivities] = useState<ActivityEntry[]>([]);

  // Overview README edit
  const [editingReadme, setEditingReadme] = useState(false);
  const [readmeDraft, setReadmeDraft] = useState('');

  // AI Health & Sprint planner + feedback notices
  const [aiHealth, setAiHealth] = useState<any>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [aiHealthError, setAiHealthError] = useState<string | null>(null);
  const [sprintPlanningLoading, setSprintPlanningLoading] = useState(false);
  const [sprintError, setSprintError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Task Modal & Filters
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [taskSearch, setTaskSearch] = useState('');
  const [taskStatusFilter, setTaskStatusFilter] = useState<string>('ALL');
  const [taskLabelFilter, setTaskLabelFilter] = useState<string>('ALL');

  // Create Task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('MEDIUM');
  const [taskStatus, setTaskStatus] = useState<TaskStatus>('TODO');
  const [taskType, setTaskType] = useState<TaskType>('ISSUE');
  const [taskLabels, setTaskLabels] = useState('enhancement');
  const [taskAssigneeId, setTaskAssigneeId] = useState<number | ''>('');
  const [taskSprintId, setTaskSprintId] = useState<number | ''>('');
  const [taskBranchName, setTaskBranchName] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskEstHours, setTaskEstHours] = useState('8');

  // Create Sprint modal
  const [showCreateSprint, setShowCreateSprint] = useState(false);
  const [sprintName, setSprintName] = useState('');
  const [sprintGoal, setSprintGoal] = useState('');
  const [sprintStart, setSprintStart] = useState(new Date().toISOString().split('T')[0]);
  const [sprintEnd, setSprintEnd] = useState(
    new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]
  );
  const [sprintInitStatus, setSprintInitStatus] = useState<SprintStatus>('FUTURE');

  // GitHub Code tab state
  const [selectedBranch, setSelectedBranch] = useState('main');
  const [selectedRepoFile, setSelectedRepoFile] = useState<RepoTreeFile | null>(null);
  const [fileEditorContent, setFileEditorContent] = useState('');
  const [commitMsg, setCommitMsg] = useState('');
  const [showNewBranchModal, setShowNewBranchModal] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [showNewRepoFileModal, setShowNewRepoFileModal] = useState(false);
  const [newFilePath, setNewFilePath] = useState('');
  const [newFileContent, setNewFileContent] = useState('');
  const [newFileCommitMsg, setNewFileCommitMsg] = useState('');

  // GitHub Pull Requests tab state
  const [prFilter, setPrFilter] = useState<'ALL' | 'OPEN' | 'CLOSED_MERGED'>('ALL');
  const [showCreatePr, setShowCreatePr] = useState(false);
  const [prTitle, setPrTitle] = useState('');
  const [prDesc, setPrDesc] = useState('');
  const [prSourceBranch, setPrSourceBranch] = useState('');
  const [prTargetBranch, setPrTargetBranch] = useState('main');
  const [prLinkedTasks, setPrLinkedTasks] = useState<number[]>([]);

  // Files upload ref
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOverUpload, setDragOverUpload] = useState(false);

  // Settings controlled form state
  const [settingsName, setSettingsName] = useState('');
  const [settingsDesc, setSettingsDesc] = useState('');
  const [settingsObjectives, setSettingsObjectives] = useState('');
  const [settingsCategory, setSettingsCategory] = useState('');
  const [settingsTeamName, setSettingsTeamName] = useState('');
  const [settingsBudget, setSettingsBudget] = useState('');
  const [settingsStatus, setSettingsStatus] = useState<ProjectStatus>('ACTIVE');
  const [settingsPriority, setSettingsPriority] = useState<TaskPriority>('MEDIUM');
  const [settingsVisibility, setSettingsVisibility] = useState<'PRIVATE' | 'PUBLIC'>('PRIVATE');
  const [settingsStartDate, setSettingsStartDate] = useState('');
  const [settingsEndDate, setSettingsEndDate] = useState('');
  const [settingsSavedNotice, setSettingsSavedNotice] = useState(false);
  const [showDeleteProjectModal, setShowDeleteProjectModal] = useState(false);

  const syncSettingsFromProject = (proj: Project) => {
    setSettingsName(proj.name);
    setSettingsDesc(proj.description || '');
    setSettingsObjectives(proj.objectives || '');
    setSettingsCategory(proj.category || 'Software');
    setSettingsTeamName(proj.teamName || 'Engineering Core');
    setSettingsBudget(proj.budget ? String(proj.budget) : '');
    setSettingsStatus(proj.status);
    setSettingsPriority(proj.priority);
    setSettingsVisibility(proj.visibility || 'PRIVATE');
    setSettingsStartDate(proj.startDate || '');
    setSettingsEndDate(proj.endDate || '');
    setReadmeDraft(proj.readme || `# ${proj.name}\n\n${proj.description || ''}`);
  };

  const selectedBranchRef = useRef('main');
  const selectedRepoFilePathRef = useRef<string | null>(null);

  const showActionNotice = useCallback((msg: string) => {
    setActionNotice(msg);
    setTimeout(() => {
      setActionNotice((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  // Reset per-project UI state whenever route :projectId changes
  useEffect(() => {
    selectedBranchRef.current = 'main';
    selectedRepoFilePathRef.current = null;
    setSelectedBranch('main');
    setSelectedRepoFile(null);
    setFileEditorContent('');
    setAiHealth(null);
    setAiHealthError(null);
    setSprintError(null);
    setLoading(true);
  }, [numericProjectId]);

  const loadWorkspaceData = useCallback(async () => {
    if (!numericProjectId || Number.isNaN(numericProjectId)) {
      setLoading(false);
      return;
    }
    try {
      const [projData, taskData, sprintData, empData] = await Promise.all([
        getProjectById(numericProjectId),
        listTasks(numericProjectId),
        listProjectSprints(numericProjectId),
        listEmployees(),
      ]);

      setProject(projData);
      if (projData) {
        syncSettingsFromProject(projData);
      }
      setTasks(taskData);
      setSprints(sprintData);
      setEmployees(empData);
      setFiles(listProjectFiles(numericProjectId));

      const projBranches = listProjectBranches(numericProjectId);
      setBranches(projBranches);
      const currentBr = selectedBranchRef.current;
      const activeBr = projBranches.some((b) => b.name === currentBr)
        ? currentBr
        : projBranches[0]?.name || 'main';
      selectedBranchRef.current = activeBr;
      setSelectedBranch(activeBr);

      setCommits(listProjectCommits(numericProjectId));
      setPullRequests(listProjectPullRequests(numericProjectId));

      const rfList = listProjectRepoFiles(numericProjectId, activeBr);
      setRepoFiles(rfList);
      if (rfList.length > 0) {
        const matchedFile = selectedRepoFilePathRef.current
          ? rfList.find((f) => f.path === selectedRepoFilePathRef.current)
          : null;
        const nextFile = matchedFile || rfList[0];
        selectedRepoFilePathRef.current = nextFile.path;
        setSelectedRepoFile(nextFile);
        setFileEditorContent(nextFile.content);
      } else {
        selectedRepoFilePathRef.current = null;
        setSelectedRepoFile(null);
        setFileEditorContent('');
      }

      setActivities(listActivities(numericProjectId));
    } finally {
      setLoading(false);
    }
  }, [numericProjectId]);

  useEffect(() => {
    loadWorkspaceData();
    const handleSync = () => loadWorkspaceData();
    window.addEventListener('taskflow:workspace-updated', handleSync);
    return () => window.removeEventListener('taskflow:workspace-updated', handleSync);
  }, [loadWorkspaceData]);

  // Switch branch in Code tab
  const handleSelectBranch = (branchName: string) => {
    selectedBranchRef.current = branchName;
    setSelectedBranch(branchName);
    const branchFiles = listProjectRepoFiles(numericProjectId, branchName);
    setRepoFiles(branchFiles);
    if (branchFiles.length > 0) {
      selectedRepoFilePathRef.current = branchFiles[0].path;
      setSelectedRepoFile(branchFiles[0]);
      setFileEditorContent(branchFiles[0].content);
    } else {
      selectedRepoFilePathRef.current = null;
      setSelectedRepoFile(null);
      setFileEditorContent('');
    }
  };

  const handleStarProject = async () => {
    if (!project) return;
    await toggleProjectStar(project.id);
    await loadWorkspaceData();
  };

  // AI Health Check
  const handleProjectHealthCheck = async () => {
    if (!project) return;
    setHealthLoading(true);
    setAiHealthError(null);
    try {
      const response = await api.post('/ai/project-health', {
        projectId: project.id,
        snapshot: {
          name: project.name,
          status: project.status,
          priority: project.priority,
          startDate: project.startDate,
          endDate: project.endDate,
          objectives: project.objectives,
          totalTasks: tasks.length,
          openTasks: tasks
            .filter((t) => t.status !== 'DONE')
            .slice(0, 20)
            .map((t) => ({
              id: t.issueNumber || t.id,
              title: t.title,
              status: t.status,
              priority: t.priority,
              dueDate: t.dueDate,
              assigned: Boolean(t.assigneeId),
              blockedByCount: (t.blockedByTaskIds || []).length,
            })),
          closedTasksCount: tasks.filter((t) => t.status === 'DONE').length,
          openPullRequestsCount: pullRequests.filter((pr) => pr.status === 'OPEN').length,
          activeSprints: sprints.map((s) => ({ name: s.name, status: s.status, endDate: s.endDate })),
          recentCommitsCount: commits.length,
        },
      });
      const d = response.data || {};
      const score =
        typeof d.healthScore === 'number'
          ? d.healthScore
          : typeof d.score === 'number'
          ? d.score
          : 85;
      const riskFactors: string[] = Array.isArray(d.riskFactors) ? d.riskFactors : [];
      const recommendationsText = Array.isArray(d.recommendations)
        ? d.recommendations.join(' • ')
        : d.recommendations || d.statusSummary || 'Pipeline velocity looks steady.';

      setAiHealth({
        status: d.status || (score >= 85 ? 'HEALTHY' : 'WARNING'),
        score,
        riskFactors:
          riskFactors.length > 0
            ? riskFactors
            : ['No immediate delivery blockers detected in active milestone'],
        recommendations: recommendationsText,
      });
    } catch (err: any) {
      setAiHealthError(
        err?.response?.data?.message || err?.message || 'Unable to run Gemini health diagnostics.'
      );
    } finally {
      setHealthLoading(false);
    }
  };

  // AI Sprint Planner (persisted)
  const handleAiSprintPlan = async () => {
    if (!project) return;
    setSprintPlanningLoading(true);
    setSprintError(null);
    try {
      const response = await api.post('/ai/generate-sprint', {
        projectName: project.name,
        projectScope: project.objectives || project.description || '',
        sprintDuration: 14,
        openTasks: tasks
          .filter((t) => t.status !== 'DONE')
          .slice(0, 15)
          .map((t) => ({
            id: t.issueNumber || t.id,
            title: t.title,
            priority: t.priority,
          })),
      });
      const sprintTitle = response.data?.sprintName;
      const goal = response.data?.sprintGoal;
      if (!sprintTitle || !goal) {
        throw new Error('Gemini returned an incomplete sprint plan.');
      }
      await createSprintRecord({
        projectId: project.id,
        name: sprintTitle,
        goal,
        status: 'FUTURE',
      });
      await loadWorkspaceData();
      showActionNotice(`AI created sprint "${sprintTitle}".`);
    } catch (err: any) {
      setSprintError(
        err?.response?.data?.message || err?.message || 'Unable to generate AI sprint plan.'
      );
    } finally {
      setSprintPlanningLoading(false);
    }
  };

  // Manual Create Sprint
  const handleCreateSprintSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !sprintName.trim()) return;
    const createdName = sprintName.trim();
    await createSprintRecord({
      projectId: project.id,
      name: createdName,
      goal: sprintGoal,
      startDate: sprintStart,
      endDate: sprintEnd,
      status: sprintInitStatus,
    });
    setShowCreateSprint(false);
    setSprintName('');
    setSprintGoal('');
    await loadWorkspaceData();
    showActionNotice(`Created milestone "${createdName}".`);
  };

  // Create Task handler
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !taskTitle.trim()) return;
    const labels = taskLabels
      .split(',')
      .map((l) => l.trim())
      .filter(Boolean);

    await createTaskRecord({
      title: taskTitle,
      description: taskDesc,
      priority: taskPriority,
      status: taskStatus,
      taskType,
      labels,
      assigneeId: taskAssigneeId ? Number(taskAssigneeId) : undefined,
      sprintId: taskSprintId ? Number(taskSprintId) : undefined,
      branchName: taskBranchName.trim() || undefined,
      dueDate: taskDueDate || undefined,
      estimatedHours: Number(taskEstHours) || 8,
      projectId: project.id,
    });

    setShowCreateTask(false);
    setTaskTitle('');
    setTaskDesc('');
    setTaskPriority('MEDIUM');
    setTaskStatus('TODO');
    setTaskAssigneeId('');
    setTaskSprintId('');
    setTaskBranchName('');
    setTaskDueDate('');
    setTaskEstHours('8');
    await loadWorkspaceData();
    showActionNotice('Task added to project backlog.');
  };

  // Overview README save
  const handleSaveReadme = async () => {
    if (!project) return;
    await updateProjectRecord(project.id, { readme: readmeDraft });
    commitFileChangeRecord({
      projectId: project.id,
      branch: selectedBranch,
      path: 'README.md',
      content: readmeDraft,
      commitMessage: 'docs: update README.md overview',
    });
    setEditingReadme(false);
    await loadWorkspaceData();
    showActionNotice('Committed README.md changes.');
  };

  // Code tab handlers
  const handleCreateBranchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !newBranchName.trim()) return;
    const created = createBranchRecord(project.id, newBranchName, selectedBranch);
    setShowNewBranchModal(false);
    setNewBranchName('');
    handleSelectBranch(created.name);
    await loadWorkspaceData();
    showActionNotice(`Switched to new branch "${created.name}".`);
  };

  const handleCommitExistingFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !selectedRepoFile) return;
    const pathToSave = selectedRepoFile.path;
    commitFileChangeRecord({
      projectId: project.id,
      branch: selectedBranch,
      path: pathToSave,
      content: fileEditorContent,
      commitMessage: commitMsg.trim() || `chore: update ${pathToSave}`,
    });
    setCommitMsg('');
    await loadWorkspaceData();
    showActionNotice(`Committed changes to ${pathToSave} on ${selectedBranch}.`);
  };

  const handleCreateNewRepoFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !newFilePath.trim()) return;
    const createdPath = newFilePath.trim();
    commitFileChangeRecord({
      projectId: project.id,
      branch: selectedBranch,
      path: createdPath,
      content: newFileContent,
      commitMessage: newFileCommitMsg.trim() || `feat: add ${createdPath}`,
    });
    selectedRepoFilePathRef.current = createdPath;
    setShowNewRepoFileModal(false);
    setNewFilePath('');
    setNewFileContent('');
    setNewFileCommitMsg('');
    await loadWorkspaceData();
    showActionNotice(`Committed new file "${createdPath}" to ${selectedBranch}.`);
  };

  // PR handlers
  const openPrModal = () => {
    const nonMain = branches.find((b) => b.name !== (project?.defaultBranch || 'main'));
    setPrSourceBranch(nonMain?.name || selectedBranch);
    setPrTargetBranch(project?.defaultBranch || 'main');
    setPrTitle('');
    setPrDesc('');
    setPrLinkedTasks([]);
    setShowCreatePr(true);
  };

  const handleCreatePrSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !prTitle.trim() || !prSourceBranch) return;
    const createdPrTitle = prTitle.trim();
    createPullRequestRecord({
      projectId: project.id,
      title: createdPrTitle,
      description: prDesc,
      sourceBranch: prSourceBranch,
      targetBranch: prTargetBranch,
      linkedTaskIds: prLinkedTasks,
      reviewers: employees.slice(0, 2).map((u) => `${u.firstName} ${u.lastName}`),
    });
    setShowCreatePr(false);
    await loadWorkspaceData();
    showActionNotice(`Opened Pull Request "${createdPrTitle}".`);
  };

  const handlePrAction = async (prId: number, status: 'OPEN' | 'MERGED' | 'CLOSED') => {
    updatePullRequestStatus(prId, status, true);
    await loadWorkspaceData();
    showActionNotice(`Pull Request marked as ${status}.`);
  };

  // File Upload & Download handlers
  const handleFilesSelected = (fileList: FileList | null) => {
    if (!project || !fileList || fileList.length === 0) return;
    Array.from(fileList).forEach((f) => {
      const reader = new FileReader();
      reader.onload = () => {
        const sizeLabel =
          f.size > 1024 * 1024
            ? `${(f.size / (1024 * 1024)).toFixed(1)} MB`
            : `${Math.max(1, Math.round(f.size / 1024))} KB`;
        const ext = f.name.split('.').pop()?.toUpperCase() || 'FILE';
        addProjectFileRecord({
          projectId: project.id,
          name: f.name,
          size: sizeLabel,
          fileType: ext,
          dataUrl: typeof reader.result === 'string' ? reader.result : undefined,
        });
        loadWorkspaceData();
      };
      reader.readAsDataURL(f);
    });
  };

  const handleDownloadFile = (file: ProjectFile) => {
    const href =
      file.dataUrl ||
      URL.createObjectURL(
        new Blob([file.content || `Artifact: ${file.name}`], { type: 'text/plain' })
      );
    const a = document.createElement('a');
    a.href = href;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  // Drag & Drop Kanban
  const onDragStart = (e: React.DragEvent, tId: number) => {
    e.dataTransfer.setData('text/plain', tId.toString());
  };

  const onDragOver = (e: React.DragEvent) => e.preventDefault();

  const onDrop = async (e: React.DragEvent, targetStatus: TaskStatus) => {
    e.preventDefault();
    const idStr = e.dataTransfer.getData('text/plain');
    if (!idStr) return;
    const tId = Number(idStr);
    setTasks((prev) => prev.map((t) => (t.id === tId ? { ...t, status: targetStatus } : t)));
    await moveTaskStatus(tId, targetStatus);
  };

  // Save Project Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !settingsName.trim()) return;
    await updateProjectRecord(project.id, {
      name: settingsName,
      description: settingsDesc,
      objectives: settingsObjectives,
      category: settingsCategory,
      teamName: settingsTeamName,
      budget: settingsBudget ? Number(settingsBudget) : undefined,
      status: settingsStatus,
      priority: settingsPriority,
      visibility: settingsVisibility,
      startDate: settingsStartDate || undefined,
      endDate: settingsEndDate || undefined,
    });
    setSettingsSavedNotice(true);
    setTimeout(() => setSettingsSavedNotice(false), 2500);
    await loadWorkspaceData();
  };

  const handleDeleteProject = async () => {
    if (!project) return;
    await deleteProjectRecord(project.id);
    navigate('/projects');
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-36 space-y-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
        <p className="text-xs text-gray-500 dark:text-gray-400">Loading project workspace...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4 text-center">
        <AlertTriangle size={36} className="text-amber-500" />
        <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">Project Workspace Not Found</h2>
        <p className="text-xs text-gray-500 dark:text-slate-400 max-w-sm">
          This project may have been deleted or does not exist in the current workspace.
        </p>
        <button
          onClick={() => navigate('/projects')}
          className="inline-flex items-center space-x-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
        >
          <ArrowLeft size={14} />
          <span>Back to Projects</span>
        </button>
      </div>
    );
  }

  // Computed metrics
  const openTasks = tasks.filter((t) => t.status !== 'DONE');
  const closedTasks = tasks.filter((t) => t.status === 'DONE');
  const openPrs = pullRequests.filter((pr) => pr.status === 'OPEN');
  const activeSprint = sprints.find((s) => s.status === 'ACTIVE') || sprints[0];
  const activeSprintTasks = activeSprint
    ? tasks.filter((t) => t.sprintId === activeSprint.id)
    : tasks;
  const activeSprintDone = activeSprintTasks.filter((t) => t.status === 'DONE').length;
  const activeSprintPct =
    activeSprintTasks.length > 0
      ? Math.round((activeSprintDone / activeSprintTasks.length) * 100)
      : tasks.length > 0
      ? Math.round((closedTasks.length / tasks.length) * 100)
      : 0;

  const branchCommits = commits.filter((c) => c.branch === selectedBranch);

  const tabs: { id: TabId; label: string; icon: any; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'code', label: 'Code & Branches', icon: Code2, count: branches.length },
    { id: 'pulls', label: 'Pull Requests', icon: GitPullRequest, count: openPrs.length },
    { id: 'tasks', label: 'Issues & Tasks', icon: CheckSquare, count: openTasks.length },
    { id: 'kanban', label: 'Kanban', icon: Trello },
    { id: 'sprints', label: 'Milestones', icon: Layers, count: sprints.length },
    { id: 'files', label: 'Files', icon: FileIcon, count: files.length },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: SettingsIcon },
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      // ================= OVERVIEW TAB =================
      case 'overview':
        return (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-6">
              {/* Objectives & Team Details */}
              <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-gray-900 dark:text-white uppercase tracking-wider">
                    Objectives & Scope
                  </h3>
                  <button
                    onClick={() => setActiveTab('settings')}
                    className="text-xs font-bold text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Edit Details
                  </button>
                </div>
                <p className="mt-3 text-xs text-gray-600 dark:text-slate-300 leading-relaxed font-medium">
                  {project.objectives || 'No detailed business objectives specified yet.'}
                </p>
                <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-gray-100 pt-5 dark:border-slate-800">
                  <div>
                    <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Team</span>
                    <span className="text-xs font-bold text-gray-800 dark:text-slate-200 mt-1 block">
                      {project.teamName || 'Engineering Core'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Allocation</span>
                    <span className="text-xs font-bold text-gray-800 dark:text-slate-200 mt-1 block tabular-nums">
                      {project.budget ? `$${project.budget.toLocaleString()}` : 'Unallocated'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Open Issues</span>
                    <span className="text-xs font-bold text-gray-800 dark:text-slate-200 mt-1 block tabular-nums">
                      {openTasks.length} open / {closedTasks.length} closed
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Pull Requests</span>
                    <span className="text-xs font-bold text-gray-800 dark:text-slate-200 mt-1 block tabular-nums">
                      {openPrs.length} open
                    </span>
                  </div>
                </div>
              </div>

              {/* Active Milestone Progress */}
              <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-extrabold text-gray-900 dark:text-white uppercase tracking-wider">
                    {activeSprint ? activeSprint.name : 'Project Delivery Progress'}
                  </h3>
                  <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-md dark:bg-blue-950/40 dark:text-blue-400">
                    {activeSprint ? activeSprint.status : 'OVERALL'}
                  </span>
                </div>
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between text-xs text-gray-600 dark:text-slate-300 mb-1.5 font-semibold tabular-nums">
                      <span>{activeSprint?.goal || 'All tasks tracked in project backlog & pipeline'}</span>
                      <span>{activeSprintPct}% complete</span>
                    </div>
                    <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden dark:bg-slate-800">
                      <div
                        className="bg-blue-600 h-2.5 rounded-full transition-all duration-300"
                        style={{ width: `${activeSprintPct}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex justify-between text-[11px] font-bold text-gray-500 dark:text-slate-400 tabular-nums">
                    <span className="flex items-center">
                      <Clock size={12} className="mr-1" />
                      {activeSprint?.endDate
                        ? `Target: ${activeSprint.endDate}`
                        : project.endDate
                        ? `Target: ${project.endDate}`
                        : 'Ongoing milestone'}
                    </span>
                    <span>
                      {activeSprintDone} completed • {activeSprintTasks.length - activeSprintDone} pending
                    </span>
                  </div>
                </div>
              </div>

              {/* Repository README.md Viewer / Editor */}
              <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between border-b border-gray-100 pb-3 dark:border-slate-800">
                  <div className="flex items-center space-x-2">
                    <FileText size={15} className="text-gray-500" />
                    <span className="text-xs font-mono font-bold text-gray-800 dark:text-slate-200">README.md</span>
                  </div>
                  {editingReadme ? (
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => setEditingReadme(false)}
                        className="rounded-lg border border-gray-200 px-2.5 py-1 text-[11px] font-bold text-gray-600 dark:border-slate-700 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSaveReadme}
                        className="inline-flex items-center space-x-1 rounded-lg bg-blue-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-blue-700"
                      >
                        <Save size={12} />
                        <span>Commit README</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setReadmeDraft(project.readme || '');
                        setEditingReadme(true);
                      }}
                      className="inline-flex items-center space-x-1 text-xs font-bold text-gray-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
                    >
                      <Edit3 size={13} />
                      <span>Edit README</span>
                    </button>
                  )}
                </div>
                {editingReadme ? (
                  <textarea
                    value={readmeDraft}
                    onChange={(e) => setReadmeDraft(e.target.value)}
                    rows={8}
                    className="mt-4 w-full rounded-xl border border-gray-200 bg-gray-50 p-3 font-mono text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                ) : (
                  <pre className="mt-4 whitespace-pre-wrap font-sans text-xs leading-relaxed text-gray-700 dark:text-slate-300">
                    {project.readme || `# ${project.name}\n\n${project.description}`}
                  </pre>
                )}
              </div>
            </div>

            {/* Sidebar: AI Health + Activity */}
            <div className="space-y-6">
              <div className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/50 to-white p-6 shadow-xs dark:border-blue-950/30 dark:from-slate-900 dark:to-slate-900">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md dark:bg-blue-500">
                  <Sparkles size={18} />
                </div>
                <h3 className="mt-4 text-sm font-extrabold text-gray-900 dark:text-white">
                  Project Health Diagnostics
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-gray-500 dark:text-slate-400">
                  Evaluate open issue priorities, unassigned blockers, and pending pull requests.
                </p>

                <button
                  onClick={handleProjectHealthCheck}
                  disabled={healthLoading}
                  className="mt-5 inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-500 dark:hover:bg-blue-600"
                >
                  {healthLoading ? 'Analyzing Workspace...' : 'Run Health Check'}
                </button>

                {aiHealthError && (
                  <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
                    {aiHealthError}
                  </div>
                )}

                <AnimatePresence>
                  {aiHealth && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-5 border-t border-gray-100 pt-4 dark:border-slate-800 space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-gray-700 dark:text-slate-300">Health Score:</span>
                        <span className="text-sm font-black text-amber-600 dark:text-amber-400 tabular-nums">
                          {aiHealth.score}/100
                        </span>
                      </div>
                      <div className="space-y-2">
                        <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                          Findings:
                        </span>
                        {(aiHealth.riskFactors || []).map((f: string, i: number) => (
                          <div key={i} className="flex items-start space-x-1.5 text-[11px] font-semibold text-gray-600 dark:text-slate-300">
                            <span className="text-amber-500 shrink-0">•</span>
                            <span>{f}</span>
                          </div>
                        ))}
                      </div>
                      <div className="bg-blue-50 p-3 rounded-xl border border-blue-100 dark:bg-blue-950/20 dark:border-blue-900/30">
                        <span className="block text-[9px] font-bold text-blue-600 uppercase tracking-wider dark:text-blue-400">
                          Recommended Action:
                        </span>
                        <p className="mt-1 text-[11px] font-semibold leading-relaxed text-blue-800 dark:text-blue-300">
                          {aiHealth.recommendations}
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Project Activity Feed */}
              <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-xs font-extrabold text-gray-900 dark:text-white uppercase tracking-wider mb-3">
                  Recent Repository Activity
                </h3>
                <div className="space-y-3">
                  {activities.length === 0 ? (
                    <p className="text-xs text-gray-400">No repository events yet.</p>
                  ) : (
                    activities.slice(0, 6).map((act) => (
                      <div key={act.id} className="text-xs border-l-2 border-blue-500/40 pl-3 py-0.5">
                        <p className="font-semibold text-gray-800 dark:text-slate-200">
                          <span className="font-bold">{act.actor}</span> {act.action}{' '}
                          <span className="font-mono text-blue-600 dark:text-blue-400">{act.target}</span>
                        </p>
                        <span className="text-[10px] text-gray-400 font-mono">
                          {new Date(act.createdAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        );

      // ================= GITHUB CODE & BRANCHES TAB =================
      case 'code':
        return (
          <div className="space-y-6">
            {/* Branch Switcher Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center space-x-2">
                  <GitBranchIcon size={15} className="text-blue-600 dark:text-blue-400" />
                  <select
                    value={selectedBranch}
                    onChange={(e) => handleSelectBranch(e.target.value)}
                    className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-mono font-bold text-gray-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.name}>
                        {b.name} ({b.lastCommitHash})
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={() => setShowNewBranchModal(true)}
                  className="inline-flex items-center space-x-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Plus size={13} />
                  <span>New Branch</span>
                </button>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setShowNewRepoFileModal(true)}
                  className="inline-flex items-center space-x-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Plus size={13} />
                  <span>New File</span>
                </button>
                <button
                  onClick={openPrModal}
                  className="inline-flex items-center space-x-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <GitPullRequest size={13} />
                  <span>Compare & Pull Request</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Left: File Tree + Commit History */}
              <div className="space-y-6">
                <div className="rounded-2xl border border-gray-100 bg-white overflow-hidden shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="border-b border-gray-100 px-4 py-3 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-gray-800 dark:text-white">
                      Repository Files
                    </span>
                    <span className="text-[10px] font-mono text-gray-400 tabular-nums">{repoFiles.length} files</span>
                  </div>
                  <div className="divide-y divide-gray-50 dark:divide-slate-800">
                    {repoFiles.map((rf) => (
                      <button
                        key={rf.id}
                        onClick={() => {
                          selectedRepoFilePathRef.current = rf.path;
                          setSelectedRepoFile(rf);
                          setFileEditorContent(rf.content);
                        }}
                        className={`w-full text-left px-4 py-3 flex items-center justify-between transition-colors ${
                          selectedRepoFile?.id === rf.id
                            ? 'bg-blue-50/70 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300'
                            : 'hover:bg-gray-50 dark:hover:bg-slate-850/40'
                        }`}
                      >
                        <div className="flex items-center space-x-2 min-w-0">
                          <FileText size={14} className="shrink-0 text-gray-400" />
                          <span className="font-mono text-xs font-semibold truncate">{rf.path}</span>
                        </div>
                        <span className="text-[10px] font-mono text-gray-400 shrink-0">{rf.language}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Branch Commit Log */}
                <div className="rounded-2xl border border-gray-100 bg-white overflow-hidden shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="border-b border-gray-100 px-4 py-3 dark:border-slate-800">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-gray-800 dark:text-white">
                      Commits on <span className="font-mono text-blue-600 dark:text-blue-400">{selectedBranch}</span>
                    </span>
                  </div>
                  <div className="divide-y divide-gray-50 dark:divide-slate-800 max-h-72 overflow-y-auto">
                    {branchCommits.length === 0 ? (
                      <p className="p-4 text-xs text-gray-400">No commits on this branch yet.</p>
                    ) : (
                      branchCommits.map((c) => (
                        <div key={c.id} className="p-3.5 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-gray-900 dark:text-white truncate">{c.message}</span>
                            <span className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-gray-600 dark:bg-slate-800 dark:text-slate-300 shrink-0">
                              {c.hash}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-gray-500 dark:text-slate-400">
                            <span>{c.author}</span>
                            <span className="font-mono tabular-nums">
                              +{c.additions} / -{c.deletions}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Right: Source Viewer / Commit Form */}
              <div className="lg:col-span-2 rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 flex flex-col">
                {selectedRepoFile ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3 dark:border-slate-800">
                      <div className="flex items-center space-x-2">
                        <Code2 size={15} className="text-blue-600 dark:text-blue-400" />
                        <span className="font-mono text-xs font-extrabold text-gray-900 dark:text-white">
                          {selectedRepoFile.path}
                        </span>
                      </div>
                      <span className="text-[11px] text-gray-400">
                        Last commit: <span className="font-mono">{selectedRepoFile.lastCommit}</span>
                      </span>
                    </div>

                    <textarea
                      value={fileEditorContent}
                      onChange={(e) => setFileEditorContent(e.target.value)}
                      rows={15}
                      className="mt-4 w-full flex-1 rounded-xl border border-gray-200 bg-gray-50 p-4 font-mono text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                    />

                    <form onSubmit={handleCommitExistingFile} className="mt-4 flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        value={commitMsg}
                        onChange={(e) => setCommitMsg(e.target.value)}
                        placeholder={`Commit message (e.g. update ${selectedRepoFile.name})`}
                        className="flex-1 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center space-x-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 shrink-0"
                      >
                        <GitCommitIcon size={14} />
                        <span>Commit to {selectedBranch}</span>
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="py-16 text-center text-xs text-gray-400">
                    Select a file from the repository tree or create a new file.
                  </div>
                )}
              </div>
            </div>
          </div>
        );

      // ================= GITHUB PULL REQUESTS TAB =================
      case 'pulls': {
        const displayedPrs = pullRequests.filter((pr) => {
          if (prFilter === 'OPEN') return pr.status === 'OPEN';
          if (prFilter === 'CLOSED_MERGED') return pr.status !== 'OPEN';
          return true;
        });

        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setPrFilter('ALL')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold tabular-nums ${
                    prFilter === 'ALL'
                      ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400'
                      : 'text-gray-500 dark:text-slate-400'
                  }`}
                >
                  All ({pullRequests.length})
                </button>
                <button
                  onClick={() => setPrFilter('OPEN')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold tabular-nums ${
                    prFilter === 'OPEN'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                      : 'text-gray-500 dark:text-slate-400'
                  }`}
                >
                  Open ({openPrs.length})
                </button>
                <button
                  onClick={() => setPrFilter('CLOSED_MERGED')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold tabular-nums ${
                    prFilter === 'CLOSED_MERGED'
                      ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400'
                      : 'text-gray-500 dark:text-slate-400'
                  }`}
                >
                  Merged / Closed ({pullRequests.length - openPrs.length})
                </button>
              </div>

              <button
                onClick={openPrModal}
                className="inline-flex items-center space-x-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                <Plus size={14} />
                <span>New Pull Request</span>
              </button>
            </div>

            {displayedPrs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
                <GitPullRequest size={28} className="mx-auto text-gray-400" />
                <h4 className="mt-3 text-sm font-bold text-gray-900 dark:text-white">No Pull Requests found</h4>
                <p className="mt-1 text-xs text-gray-400">Create a branch and open a Pull Request to propose code changes.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {displayedPrs.map((pr) => (
                  <div
                    key={pr.id}
                    className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center space-x-1 rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wider border ${
                              pr.status === 'MERGED'
                                ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/30 dark:text-purple-300 dark:border-purple-800'
                                : pr.status === 'OPEN'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800'
                                : 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-300 dark:border-red-800'
                            }`}
                          >
                            {pr.status === 'MERGED' ? (
                              <GitMerge size={11} />
                            ) : pr.status === 'OPEN' ? (
                              <GitPullRequest size={11} />
                            ) : (
                              <XCircle size={11} />
                            )}
                            <span>{pr.status}</span>
                          </span>
                          <span className="font-mono text-xs font-bold text-gray-400">#{pr.number}</span>
                          <h4 className="text-sm font-extrabold text-gray-900 dark:text-white">{pr.title}</h4>
                        </div>

                        <p className="text-xs text-gray-600 dark:text-slate-300">{pr.description}</p>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-500 dark:text-slate-400 pt-1">
                          <span className="font-mono bg-gray-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                            {pr.sourceBranch} → {pr.targetBranch}
                          </span>
                          <span>Author: {pr.author}</span>
                          {pr.linkedTaskIds.length > 0 && (
                            <span className="text-blue-600 dark:text-blue-400 font-bold">
                              Linked Issues: {pr.linkedTaskIds.map((tid) => `#${tid}`).join(', ')}
                            </span>
                          )}
                          <span className="inline-flex items-center text-emerald-600 dark:text-emerald-400 font-semibold">
                            <CheckCircle2 size={12} className="mr-1" /> Checks passed
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        {pr.status === 'OPEN' && (
                          <>
                            <button
                              onClick={() => handlePrAction(pr.id, 'MERGED')}
                              className="inline-flex items-center space-x-1.5 rounded-xl bg-purple-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-purple-700"
                            >
                              <GitMerge size={13} />
                              <span>Merge PR</span>
                            </button>
                            <button
                              onClick={() => handlePrAction(pr.id, 'CLOSED')}
                              className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-bold text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:text-slate-300"
                            >
                              Close
                            </button>
                          </>
                        )}
                        {pr.status === 'CLOSED' && (
                          <button
                            onClick={() => handlePrAction(pr.id, 'OPEN')}
                            className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 dark:border-slate-700 dark:text-slate-300"
                          >
                            Reopen PR
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      // ================= TASKS / ISSUES TAB =================
      case 'tasks': {
        const projectLabels = Array.from(new Set(tasks.flatMap((t) => t.labels || []))).sort();
        const filteredProjectTasks = tasks.filter((t) => {
          const q = taskSearch.toLowerCase();
          const matchSearch =
            t.title.toLowerCase().includes(q) ||
            (t.description || '').toLowerCase().includes(q) ||
            `#${t.issueNumber || t.id}`.includes(q);
          const matchStatus =
            taskStatusFilter === 'ALL' ||
            (taskStatusFilter === 'OPEN' && t.status !== 'DONE') ||
            (taskStatusFilter === 'CLOSED' && t.status === 'DONE') ||
            t.status === taskStatusFilter;
          const matchLabel = taskLabelFilter === 'ALL' || (t.labels || []).includes(taskLabelFilter);
          return matchSearch && matchStatus && matchLabel;
        });

        return (
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white border border-gray-100 rounded-2xl p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center space-x-2 flex-1 max-w-md rounded-xl border border-gray-100 bg-gray-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
                <Search size={15} className="text-gray-400" />
                <input
                  type="text"
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                  placeholder="Filter issues & tasks by title, #number, description..."
                  className="w-full bg-transparent border-none outline-none text-xs font-semibold text-gray-900 dark:text-white placeholder:text-gray-400"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={taskStatusFilter}
                  onChange={(e) => setTaskStatusFilter(e.target.value)}
                  className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-2 text-xs font-bold text-gray-600 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                >
                  <option value="ALL">All ({tasks.length})</option>
                  <option value="OPEN">Open ({openTasks.length})</option>
                  <option value="CLOSED">Closed ({closedTasks.length})</option>
                  <option value="BACKLOG">Backlog</option>
                  <option value="TODO">To Do</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="REVIEW">Review</option>
                </select>

                <select
                  value={taskLabelFilter}
                  onChange={(e) => setTaskLabelFilter(e.target.value)}
                  className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-2 text-xs font-bold text-gray-600 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                >
                  <option value="ALL">All Labels</option>
                  {projectLabels.map((lbl) => (
                    <option key={lbl} value={lbl}>
                      #{lbl}
                    </option>
                  ))}
                </select>

                <button
                  onClick={() => {
                    setTaskStatus('TODO');
                    setShowCreateTask(true);
                  }}
                  className="inline-flex items-center space-x-1 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
                >
                  <Plus size={14} />
                  <span>Create Task</span>
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
              {filteredProjectTasks.length === 0 ? (
                <div className="p-12 text-center text-xs text-gray-500 dark:text-slate-400">
                  No tasks match this filter in {project.name}. Click "Create Task" to add one.
                </div>
              ) : (
                <div className="divide-y divide-gray-50 dark:divide-slate-800">
                  {filteredProjectTasks.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTaskId(t.id)}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 cursor-pointer hover:bg-gray-55/60 dark:hover:bg-slate-850/40 transition-colors gap-3"
                    >
                      <div className="flex items-start space-x-3 max-w-2xl">
                        <button
                          onClick={async (e) => {
                            e.stopPropagation();
                            await updateTaskRecord(t.id, {
                              status: t.status === 'DONE' ? 'TODO' : 'DONE',
                            });
                            await loadWorkspaceData();
                          }}
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border mt-0.5 ${
                            t.status === 'DONE'
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-gray-300 dark:border-slate-600'
                          }`}
                        >
                          {t.status === 'DONE' && <Check size={12} />}
                        </button>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-gray-400">
                              #{t.issueNumber || t.id}
                            </span>
                            <h4
                              className={`text-xs font-extrabold text-gray-900 dark:text-white ${
                                t.status === 'DONE' ? 'line-through text-gray-400' : ''
                              }`}
                            >
                              {t.title}
                            </h4>
                            {(t.labels || []).map((lbl) => (
                              <span
                                key={lbl}
                                className="inline-flex items-center rounded bg-purple-50 px-1.5 py-0.5 text-[9px] font-bold text-purple-700 dark:bg-purple-950/30 dark:text-purple-300"
                              >
                                <Tag size={9} className="mr-0.5" />
                                {lbl}
                              </span>
                            ))}
                          </div>
                          <p className="text-[11px] text-gray-500 dark:text-slate-400 font-medium line-clamp-1">
                            {t.description || 'No summary description.'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <span className="rounded-md bg-gray-100 px-2 py-0.5 text-[9px] font-black uppercase text-gray-600 dark:bg-slate-800 dark:text-slate-300">
                          {t.status.replace('_', ' ')}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[9px] font-black uppercase tracking-wider border ${
                            t.priority === 'CRITICAL' || t.priority === 'HIGH'
                              ? 'bg-red-50 text-red-600 border-red-100 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900'
                              : 'bg-gray-50 text-gray-500 border-gray-150 dark:bg-slate-850 dark:text-slate-400 dark:border-slate-750'
                          }`}
                        >
                          {t.priority}
                        </span>
                        <span className="text-[11px] font-bold text-gray-500 dark:text-slate-400">
                          {t.assigneeName || 'Unassigned'}
                        </span>
                        <span className="text-[10px] font-bold text-gray-400 dark:text-slate-500 font-mono tabular-nums">
                          {t.dueDate
                            ? new Date(t.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                            : 'No Due'}
                        </span>
                        <button
                          onClick={async (e) => {
                            e.stopPropagation();
                            await deleteTaskRecord(t.id);
                            await loadWorkspaceData();
                          }}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-800"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      }

      // ================= KANBAN TAB =================
      case 'kanban': {
        const columns: { label: string; status: TaskStatus }[] = [
          { label: 'Backlog', status: 'BACKLOG' },
          { label: 'To Do', status: 'TODO' },
          { label: 'In Progress', status: 'IN_PROGRESS' },
          { label: 'In Review', status: 'REVIEW' },
          { label: 'Completed', status: 'DONE' },
        ];

        return (
          <div className="grid grid-cols-1 gap-4 overflow-x-auto pb-4 md:grid-cols-5 min-w-[950px] scrollbar-thin">
            {columns.map((col) => {
              const columnTasks = tasks.filter((t) => t.status === col.status);
              return (
                <div
                  key={col.status}
                  onDragOver={onDragOver}
                  onDrop={(e) => onDrop(e, col.status)}
                  className="flex flex-col h-[68vh] rounded-2xl bg-gray-50 p-3.5 border border-gray-150/60 dark:bg-slate-900/40 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between mb-3.5 shrink-0 px-1">
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-wider">
                        {col.label}
                      </span>
                      <span className="rounded-full bg-gray-200/80 px-2 py-0.5 text-[10px] font-black text-gray-600 dark:bg-slate-800 dark:text-slate-400 tabular-nums">
                        {columnTasks.length}
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        setTaskStatus(col.status);
                        setShowCreateTask(true);
                      }}
                      className="p-1 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-white dark:hover:bg-slate-800"
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-3 scrollbar-thin">
                    {columnTasks.map((t) => (
                      <div
                        key={t.id}
                        draggable
                        onDragStart={(e) => onDragStart(e, t.id)}
                        onClick={() => setSelectedTaskId(t.id)}
                        className="rounded-xl border border-gray-150 bg-white p-4 shadow-sm cursor-grab active:cursor-grabbing hover:border-blue-500 dark:border-slate-800 dark:bg-slate-900 transition-all"
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-[8px] font-black tracking-wider px-1.5 py-0.5 rounded-sm uppercase border ${
                              t.priority === 'CRITICAL' || t.priority === 'HIGH'
                                ? 'bg-red-50 text-red-600 border-red-100 dark:bg-red-950/25 dark:text-red-400'
                                : 'bg-gray-50 text-gray-500 border-gray-100 dark:bg-slate-850 dark:text-slate-400'
                            }`}
                          >
                            {t.priority}
                          </span>
                          <span className="font-mono text-[10px] text-gray-400">#{t.issueNumber || t.id}</span>
                        </div>
                        <h5 className="mt-2 text-xs font-extrabold text-gray-900 dark:text-white line-clamp-2">
                          {t.title}
                        </h5>
                        <p className="mt-1 text-[10px] text-gray-400 leading-relaxed font-semibold line-clamp-2">
                          {t.description || 'No description provided.'}
                        </p>

                        <div
                          className="mt-3 flex items-center justify-between border-t border-gray-50 pt-2.5 dark:border-slate-800"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            aria-label="Change column"
                            value={t.status}
                            onChange={async (e) => {
                              const next = e.target.value as TaskStatus;
                              await moveTaskStatus(t.id, next);
                              await loadWorkspaceData();
                            }}
                            className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[9px] font-bold text-gray-600 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          >
                            {columns.map((c) => (
                              <option key={c.status} value={c.status}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                          <div
                            title={t.assigneeName || 'Unassigned'}
                            className="h-5 w-5 rounded-full bg-blue-100 text-blue-600 text-[9px] font-black flex items-center justify-center dark:bg-blue-950 dark:text-blue-400 uppercase"
                          >
                            {t.assigneeName?.charAt(0) || 'U'}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        );
      }

      // ================= MILESTONES / SPRINTS TAB =================
      case 'sprints': {
        const totalEstHours = tasks.reduce((sum, t) => sum + (t.estimatedHours || 6), 0);
        const doneEstHours = closedTasks.reduce((sum, t) => sum + (t.estimatedHours || 6), 0);
        const remainingHours = Math.max(0, totalEstHours - doneEstHours);
        const burndownData = [
          { day: 'Start', Ideal: totalEstHours, Actual: totalEstHours },
          { day: 'Mid', Ideal: Math.round(totalEstHours * 0.5), Actual: Math.round((totalEstHours + remainingHours) / 2) },
          { day: 'Now', Ideal: Math.round(totalEstHours * 0.2), Actual: remainingHours },
          { day: 'Target', Ideal: 0, Actual: remainingHours === 0 ? 0 : Math.round(remainingHours * 0.4) },
        ];

        return (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-6">
              <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
                  <div>
                    <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
                      Milestones & Sprints
                    </h3>
                    <p className="text-[11px] text-gray-400 font-semibold mt-0.5">
                      Create sprints manually, start/complete cycles, and track milestone completion
                    </p>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => setShowCreateSprint(true)}
                      className="inline-flex items-center space-x-1 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
                    >
                      <Plus size={13} />
                      <span>New Milestone</span>
                    </button>
                    <button
                      onClick={handleAiSprintPlan}
                      disabled={sprintPlanningLoading}
                      className="inline-flex items-center space-x-1.5 rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-600 hover:bg-blue-100 disabled:opacity-50 dark:border-blue-900 dark:bg-blue-950/20 dark:text-blue-400"
                    >
                      <Sparkles size={13} className={sprintPlanningLoading ? 'animate-pulse' : ''} />
                      <span>{sprintPlanningLoading ? 'Planning...' : 'AI Suggest'}</span>
                    </button>
                  </div>
                </div>

                {sprintError && (
                  <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
                    {sprintError}
                  </div>
                )}

                {sprints.length === 0 ? (
                  <p className="text-xs text-gray-400 py-8 text-center">
                    No milestones created yet. Click "New Milestone" to plan your first sprint.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {sprints.map((s) => {
                      const spTasks = tasks.filter((t) => t.sprintId === s.id);
                      const spDone = spTasks.filter((t) => t.status === 'DONE').length;
                      const pct = spTasks.length > 0 ? Math.round((spDone / spTasks.length) * 100) : 0;

                      return (
                        <div
                          key={s.id}
                          className="rounded-xl border border-gray-100 p-4 dark:border-slate-800 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <h4 className="text-xs font-black text-gray-900 dark:text-white">{s.name}</h4>
                              <p className="mt-1 text-[11px] text-gray-500 dark:text-slate-400 font-semibold">
                                {s.goal}
                              </p>
                            </div>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[9px] font-black uppercase tracking-wider border ${
                                s.status === 'ACTIVE'
                                  ? 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-950/20 dark:text-emerald-400'
                                  : s.status === 'COMPLETED'
                                  ? 'bg-purple-50 text-purple-600 border-purple-100 dark:bg-purple-950/20 dark:text-purple-400'
                                  : 'bg-gray-50 text-gray-500 border-gray-100 dark:bg-slate-800'
                              }`}
                            >
                              {s.status}
                            </span>
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px] font-bold text-gray-500 dark:text-slate-400 tabular-nums">
                              <span>{spDone} of {spTasks.length} assigned tasks completed</span>
                              <span>{pct}%</span>
                            </div>
                            <div className="w-full bg-gray-100 h-1.5 rounded-full overflow-hidden dark:bg-slate-800">
                              <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-50 dark:border-slate-800">
                            <span className="flex items-center text-[10px] text-gray-400 font-mono">
                              <Calendar size={12} className="mr-1" /> {s.startDate} to {s.endDate}
                            </span>

                            <div className="flex items-center space-x-2">
                              {s.status === 'FUTURE' && (
                                <button
                                  onClick={async () => {
                                    await updateSprintStatus(s.id, 'ACTIVE');
                                    await loadWorkspaceData();
                                  }}
                                  className="inline-flex items-center space-x-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300"
                                >
                                  <Play size={10} />
                                  <span>Start Sprint</span>
                                </button>
                              )}
                              {s.status === 'ACTIVE' && (
                                <button
                                  onClick={async () => {
                                    await updateSprintStatus(s.id, 'COMPLETED');
                                    await loadWorkspaceData();
                                  }}
                                  className="inline-flex items-center space-x-1 rounded-lg bg-purple-50 px-2.5 py-1 text-[10px] font-bold text-purple-700 hover:bg-purple-100 dark:bg-purple-950/40 dark:text-purple-300"
                                >
                                  <Check size={10} />
                                  <span>Complete</span>
                                </button>
                              )}
                              <button
                                onClick={async () => {
                                  await deleteSprintRecord(s.id);
                                  await loadWorkspaceData();
                                }}
                                className="p-1 rounded text-gray-400 hover:text-red-600"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Dynamic Burn-Down */}
            <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 h-fit">
              <h3 className="text-xs font-extrabold text-gray-900 dark:text-white uppercase tracking-wider mb-1">
                Project Burn-Down (Hrs)
              </h3>
              <p className="text-[11px] text-gray-400 mb-4 tabular-nums">
                {remainingHours}h remaining of {totalEstHours}h estimated
              </p>

              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <AreaChart data={burndownData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:stroke-slate-800/20" />
                    <XAxis dataKey="day" stroke="#94a3b8" fontSize={9} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} />
                    <Tooltip />
                    <Area type="monotone" dataKey="Actual" stroke="#3b82f6" fill="rgba(59, 130, 246, 0.08)" strokeWidth={2} />
                    <Area type="monotone" dataKey="Ideal" stroke="#94a3b8" strokeDasharray="4 4" fill="none" strokeWidth={1.5} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        );
      }

      // ================= FILES TAB =================
      case 'files':
        return (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-6">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => handleFilesSelected(e.target.files)}
              />
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverUpload(true);
                }}
                onDragLeave={() => setDragOverUpload(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverUpload(false);
                  handleFilesSelected(e.dataTransfer.files);
                }}
                className={`rounded-2xl border-2 border-dashed p-8 text-center shadow-xs transition-colors ${
                  dragOverUpload
                    ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/20'
                    : 'border-gray-200 bg-white dark:border-slate-800 dark:bg-slate-900/60'
                }`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 mx-auto">
                  <UploadCloud size={24} />
                </div>
                <h4 className="mt-4 text-xs font-extrabold text-gray-900 dark:text-white">
                  Drag & Drop files to upload to {project.name}
                </h4>
                <p className="mt-1 text-[11px] text-gray-400">
                  Upload specs, architecture diagrams, SQL migrations, or release assets.
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
                >
                  Select File
                </button>
              </div>

              <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-xs font-extrabold text-gray-900 dark:text-white uppercase tracking-wider mb-3">
                  Workspace Artifacts ({files.length})
                </h3>

                {files.length === 0 ? (
                  <p className="text-xs text-gray-400 py-4">No files uploaded yet.</p>
                ) : (
                  <div className="space-y-3">
                    {files.map((file) => (
                      <div
                        key={file.id}
                        className="flex items-center justify-between p-3.5 rounded-xl border border-gray-100 hover:border-blue-200 transition-colors dark:border-slate-800"
                      >
                        <div className="flex items-center space-x-3 overflow-hidden">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
                            <FileText size={18} />
                          </div>
                          <div className="truncate text-left">
                            <h5 className="text-xs font-extrabold text-gray-900 dark:text-white truncate">
                              {file.name}
                            </h5>
                            <span className="text-[10px] text-gray-400 font-semibold mt-0.5 block">
                              {file.size} • {file.fileType} • Uploaded by {file.uploader}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2 shrink-0">
                          <button
                            onClick={() => handleDownloadFile(file)}
                            title="Download artifact"
                            className="h-8 w-8 flex items-center justify-center rounded-lg border border-gray-100 text-gray-500 hover:text-blue-600 dark:border-slate-800 dark:hover:text-blue-400"
                          >
                            <Download size={14} />
                          </button>
                          <button
                            onClick={() => {
                              deleteProjectFileRecord(file.id);
                              loadWorkspaceData();
                            }}
                            title="Delete file"
                            className="h-8 w-8 flex items-center justify-center rounded-lg border border-gray-100 text-gray-400 hover:text-red-600 dark:border-slate-800 dark:hover:text-red-400"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );

      // ================= REPORTS TAB =================
      case 'reports': {
        const chartData =
          tasks.length > 0
            ? tasks.slice(0, 7).map((t) => ({
                name: `#${t.issueNumber || t.id}`,
                Estimated: t.estimatedHours || 8,
                Actual: t.actualHours || (t.status === 'DONE' ? t.estimatedHours || 8 : 2),
              }))
            : [{ name: 'No tasks', Estimated: 0, Actual: 0 }];

        const totalEst = tasks.reduce((s, t) => s + (t.estimatedHours || 8), 0);
        const totalActual = tasks.reduce((s, t) => s + (t.actualHours || 0), 0);
        const mergedPrCount = pullRequests.filter((pr) => pr.status === 'MERGED').length;

        return (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-xs font-extrabold text-gray-900 dark:text-white uppercase tracking-wider mb-4">
                Estimated vs Logged Hours by Issue
              </h3>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:stroke-slate-800/35" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                    <Tooltip />
                    <Bar dataKey="Estimated" fill="#e2e8f0" barSize={16} radius={[3, 3, 0, 0]} className="dark:fill-slate-800" />
                    <Bar dataKey="Actual" fill="#3b82f6" barSize={16} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
              <h3 className="text-xs font-extrabold text-gray-900 dark:text-white uppercase tracking-wider">
                Live Repository & Sprint Metrics
              </h3>

              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-gray-50/70 p-4 border border-gray-100 dark:bg-slate-950/30 dark:border-slate-800">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Completion Rate</span>
                  <p className="text-2xl font-black text-gray-900 dark:text-white mt-1 tabular-nums">
                    {tasks.length > 0 ? Math.round((closedTasks.length / tasks.length) * 100) : 0}%
                  </p>
                  <p className="text-[10px] text-gray-500 mt-1 font-semibold tabular-nums">
                    {closedTasks.length} of {tasks.length} issues closed
                  </p>
                </div>
                <div className="rounded-xl bg-gray-50/70 p-4 border border-gray-100 dark:bg-slate-950/30 dark:border-slate-800">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Hours Tracked</span>
                  <p className="text-2xl font-black text-gray-900 dark:text-white mt-1 tabular-nums">
                    {totalActual} / {totalEst}h
                  </p>
                  <p className="text-[10px] text-blue-600 dark:text-blue-400 mt-1 font-semibold">
                    Actual vs estimated effort
                  </p>
                </div>
                <div className="rounded-xl bg-gray-50/70 p-4 border border-gray-100 dark:bg-slate-950/30 dark:border-slate-800">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Merged Pull Requests</span>
                  <p className="text-2xl font-black text-gray-900 dark:text-white mt-1 tabular-nums">
                    {mergedPrCount}
                  </p>
                  <p className="text-[10px] text-emerald-600 mt-1 font-semibold tabular-nums">
                    {openPrs.length} open awaiting merge
                  </p>
                </div>
                <div className="rounded-xl bg-gray-50/70 p-4 border border-gray-100 dark:bg-slate-950/30 dark:border-slate-800">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Total Commits</span>
                  <p className="text-2xl font-black text-gray-900 dark:text-white mt-1 tabular-nums">
                    {commits.length}
                  </p>
                  <p className="text-[10px] text-gray-500 mt-1 font-semibold tabular-nums">
                    Across {branches.length} active branches
                  </p>
                </div>
              </div>
            </div>
          </div>
        );
      }

      // ================= SETTINGS TAB =================
      case 'settings':
        return (
          <div className="max-w-2xl space-y-6">
            <form
              onSubmit={handleSaveSettings}
              className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-gray-900 dark:text-white uppercase tracking-wider">
                    Project & Repository Settings
                  </h3>
                  <p className="text-xs text-gray-400 font-semibold mt-0.5">
                    Update workspace parameters, schedule, budget, and visibility
                  </p>
                </div>
                {settingsSavedNotice && (
                  <span className="inline-flex items-center space-x-1 rounded-lg bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <CheckCircle2 size={13} />
                    <span>Changes Saved</span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Project Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsName}
                    onChange={(e) => setSettingsName(e.target.value)}
                    className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-4 py-2.5 text-xs outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Business Description
                  </label>
                  <textarea
                    value={settingsDesc}
                    onChange={(e) => setSettingsDesc(e.target.value)}
                    rows={3}
                    className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-4 py-2.5 text-xs outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Objectives
                  </label>
                  <textarea
                    value={settingsObjectives}
                    onChange={(e) => setSettingsObjectives(e.target.value)}
                    rows={2}
                    className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-4 py-2.5 text-xs outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Status
                  </label>
                  <select
                    value={settingsStatus}
                    onChange={(e) => setSettingsStatus(e.target.value as ProjectStatus)}
                    className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="PLANNING">Planning</option>
                    <option value="ACTIVE">Active</option>
                    <option value="ON_HOLD">On Hold</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Priority
                  </label>
                  <select
                    value={settingsPriority}
                    onChange={(e) => setSettingsPriority(e.target.value as TaskPriority)}
                    className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Category
                  </label>
                  <input
                    type="text"
                    value={settingsCategory}
                    onChange={(e) => setSettingsCategory(e.target.value)}
                    className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Team Name
                  </label>
                  <input
                    type="text"
                    value={settingsTeamName}
                    onChange={(e) => setSettingsTeamName(e.target.value)}
                    className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Budget ($USD)
                  </label>
                  <input
                    type="number"
                    value={settingsBudget}
                    onChange={(e) => setSettingsBudget(e.target.value)}
                    className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Repository Visibility
                  </label>
                  <select
                    value={settingsVisibility}
                    onChange={(e) => setSettingsVisibility(e.target.value as 'PRIVATE' | 'PUBLIC')}
                    className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="PRIVATE">Private</option>
                    <option value="PUBLIC">Public</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={settingsStartDate}
                    onChange={(e) => setSettingsStartDate(e.target.value)}
                    className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={settingsEndDate}
                    onChange={(e) => setSettingsEndDate(e.target.value)}
                    className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-gray-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => syncSettingsFromProject(project)}
                  className="rounded-xl border border-gray-150 px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-50 dark:border-slate-800 dark:text-slate-400"
                >
                  Reset Form
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 dark:bg-blue-500"
                >
                  Save Changes
                </button>
              </div>
            </form>

            {/* Danger Zone */}
            <div className="rounded-2xl border border-red-200 bg-red-50/40 p-6 dark:border-red-900/50 dark:bg-red-950/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-red-700 dark:text-red-400">
                  Danger Zone
                </h4>
                <p className="text-xs text-red-600/80 dark:text-red-300/80 mt-1">
                  Deleting this project permanently erases its issues, milestones, pull requests, and files.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDeleteProjectModal(true)}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 shrink-0"
              >
                Delete Project
              </button>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Repository Breadcrumb & Action Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-3 border-b border-gray-100 dark:border-slate-800">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-slate-400">
            <button
              onClick={() => navigate('/projects')}
              className="font-bold hover:text-blue-600 dark:hover:text-blue-400"
            >
              Projects
            </button>
            <span>/</span>
            <span className="font-mono font-semibold">{project.repoSlug || `acme-inc/${project.name.toLowerCase().replace(/\s+/g, '-')}`}</span>
            <span className="inline-flex items-center rounded border border-gray-200 px-1.5 py-0.5 text-[10px] font-bold uppercase dark:border-slate-700">
              {project.visibility === 'PUBLIC' ? <Globe size={10} className="mr-1" /> : <Lock size={10} className="mr-1" />}
              {project.visibility || 'PRIVATE'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-black tracking-tight text-gray-900 dark:text-white md:text-2xl">
              {project.name}
            </h1>
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                project.status === 'ACTIVE'
                  ? 'bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-950/20 dark:text-blue-400'
                  : 'bg-purple-50 text-purple-600 border-purple-100 dark:bg-purple-950/20 dark:text-purple-400'
              }`}
            >
              {project.status}
            </span>
          </div>
          <p className="text-xs text-gray-500 dark:text-slate-400 font-medium leading-relaxed max-w-3xl">
            {project.description}
          </p>
        </div>

        <div className="flex items-center space-x-2.5 shrink-0">
          <button
            onClick={handleStarProject}
            className={`inline-flex items-center space-x-1.5 rounded-xl border px-3 py-2 text-xs font-bold tabular-nums transition-colors ${
              project.starredByCurrentUser
                ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300'
                : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <Star size={14} className={project.starredByCurrentUser ? 'fill-amber-500 text-amber-500' : ''} />
            <span>{project.starredByCurrentUser ? 'Starred' : 'Star'}</span>
            <span className="border-l border-current/20 pl-1.5">{project.stars || 0}</span>
          </button>

          <button
            onClick={() => {
              setTaskStatus('TODO');
              setShowCreateTask(true);
            }}
            className="inline-flex items-center space-x-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 dark:bg-blue-500 whitespace-nowrap"
          >
            <Plus size={14} />
            <span>New Issue / Task</span>
          </button>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex space-x-1 overflow-x-auto border-b border-gray-100 pb-px dark:border-slate-800 scrollbar-none">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center space-x-2 border-b-2 px-3.5 py-3 text-xs font-bold transition-all shrink-0 ${
                isActive
                  ? 'border-blue-600 text-blue-600 dark:border-blue-500 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-bold text-gray-600 dark:bg-slate-800 dark:text-slate-300 tabular-nums">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div>
        {actionNotice && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300">
            <span className="inline-flex items-center space-x-2">
              <CheckCircle2 size={14} />
              <span>{actionNotice}</span>
            </span>
          </div>
        )}
        {renderTabContent()}
      </div>

      {/* TASK DETAIL MODAL */}
      {selectedTaskId && (
        <TaskDetailModal
          taskId={selectedTaskId}
          isOpen={true}
          onClose={() => setSelectedTaskId(null)}
          onUpdate={loadWorkspaceData}
        />
      )}

      {/* CREATE TASK MODAL */}
      <AnimatePresence>
        {showCreateTask && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setShowCreateTask(false)} />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-gray-150 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Create Issue / Task in {project.name}</h3>
              <form onSubmit={handleCreateTask} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">Title *</label>
                  <input
                    type="text"
                    required
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder="e.g. Add webhook retry queue"
                    className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">Description</label>
                  <textarea
                    value={taskDesc}
                    onChange={(e) => setTaskDesc(e.target.value)}
                    rows={3}
                    placeholder="Scope, acceptance criteria, reproduction steps..."
                    className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">Assignee</label>
                    <select
                      value={taskAssigneeId}
                      onChange={(e) => setTaskAssigneeId(e.target.value === '' ? '' : Number(e.target.value))}
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="">Unassigned</option>
                      {employees.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.firstName} {u.lastName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">Milestone</label>
                    <select
                      value={taskSprintId}
                      onChange={(e) => setTaskSprintId(e.target.value === '' ? '' : Number(e.target.value))}
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="">No Milestone</option>
                      {sprints.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">Priority</label>
                    <select
                      value={taskPriority}
                      onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="CRITICAL">Critical</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">Issue Type</label>
                    <select
                      value={taskType}
                      onChange={(e) => setTaskType(e.target.value as TaskType)}
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="ISSUE">Issue</option>
                      <option value="BUG">Bug</option>
                      <option value="FEATURE">Feature</option>
                      <option value="TASK">Task</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">Labels</label>
                    <input
                      type="text"
                      value={taskLabels}
                      onChange={(e) => setTaskLabels(e.target.value)}
                      placeholder="bug, backend, docs"
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">Due Date</label>
                    <input
                      type="date"
                      value={taskDueDate}
                      onChange={(e) => setTaskDueDate(e.target.value)}
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">Branch Link</label>
                    <input
                      type="text"
                      value={taskBranchName}
                      onChange={(e) => setTaskBranchName(e.target.value)}
                      placeholder="feat/new-branch"
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs font-mono text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">Est. Hours</label>
                    <input
                      type="number"
                      min="1"
                      value={taskEstHours}
                      onChange={(e) => setTaskEstHours(e.target.value)}
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateTask(false)}
                    className="rounded-xl border border-gray-150 px-4 py-2 text-xs font-bold text-gray-600 dark:border-slate-800 dark:text-slate-400"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                  >
                    Create Task
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CREATE SPRINT MODAL */}
      <AnimatePresence>
        {showCreateSprint && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setShowCreateSprint(false)} />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-md rounded-2xl border border-gray-150 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Create Milestone / Sprint</h3>
              <form onSubmit={handleCreateSprintSubmit} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">Name *</label>
                  <input
                    type="text"
                    required
                    value={sprintName}
                    onChange={(e) => setSprintName(e.target.value)}
                    placeholder="e.g. v2.0 Production Hardening"
                    className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">Goal</label>
                  <textarea
                    value={sprintGoal}
                    onChange={(e) => setSprintGoal(e.target.value)}
                    rows={2}
                    placeholder="Sprint deliverables..."
                    className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-4 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">Start Date</label>
                    <input
                      type="date"
                      value={sprintStart}
                      onChange={(e) => setSprintStart(e.target.value)}
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">End Date</label>
                    <input
                      type="date"
                      value={sprintEnd}
                      onChange={(e) => setSprintEnd(e.target.value)}
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">Initial Status</label>
                  <select
                    value={sprintInitStatus}
                    onChange={(e) => setSprintInitStatus(e.target.value as SprintStatus)}
                    className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="FUTURE">Future</option>
                    <option value="ACTIVE">Active</option>
                  </select>
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateSprint(false)}
                    className="rounded-xl border border-gray-150 px-4 py-2 text-xs font-bold text-gray-600 dark:border-slate-800 dark:text-slate-400"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700">
                    Create Milestone
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CREATE BRANCH MODAL */}
      <AnimatePresence>
        {showNewBranchModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setShowNewBranchModal(false)} />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-sm rounded-2xl border border-gray-150 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white">Create Git Branch</h3>
              <p className="text-xs text-gray-400 mt-1">
                Branching from <span className="font-mono text-blue-600 dark:text-blue-400">{selectedBranch}</span>
              </p>
              <form onSubmit={handleCreateBranchSubmit} className="mt-4 space-y-4">
                <input
                  type="text"
                  required
                  value={newBranchName}
                  onChange={(e) => setNewBranchName(e.target.value)}
                  placeholder="e.g. feat/dark-mode-polish"
                  className="block w-full rounded-xl border border-gray-150 bg-white px-4 py-2.5 font-mono text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                />
                <div className="flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowNewBranchModal(false)}
                    className="rounded-xl border border-gray-150 px-4 py-2 text-xs font-bold text-gray-600 dark:border-slate-800 dark:text-slate-400"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700">
                    Create Branch
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CREATE NEW REPO FILE MODAL */}
      <AnimatePresence>
        {showNewRepoFileModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setShowNewRepoFileModal(false)} />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-lg rounded-2xl border border-gray-150 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
                Commit New File to <span className="font-mono text-blue-600">{selectedBranch}</span>
              </h3>
              <form onSubmit={handleCreateNewRepoFile} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase dark:text-slate-400">File Path *</label>
                  <input
                    type="text"
                    required
                    value={newFilePath}
                    onChange={(e) => setNewFilePath(e.target.value)}
                    placeholder="e.g. src/services/webhook.ts"
                    className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-4 py-2 font-mono text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase dark:text-slate-400">Content</label>
                  <textarea
                    value={newFileContent}
                    onChange={(e) => setNewFileContent(e.target.value)}
                    rows={6}
                    placeholder="// Enter file contents..."
                    className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-4 py-2 font-mono text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase dark:text-slate-400">Commit Message</label>
                  <input
                    type="text"
                    value={newFileCommitMsg}
                    onChange={(e) => setNewFileCommitMsg(e.target.value)}
                    placeholder="feat: add webhook service"
                    className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-4 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div className="flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowNewRepoFileModal(false)}
                    className="rounded-xl border border-gray-150 px-4 py-2 text-xs font-bold text-gray-600 dark:border-slate-800 dark:text-slate-400"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700">
                    Commit New File
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CREATE PULL REQUEST MODAL */}
      <AnimatePresence>
        {showCreatePr && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setShowCreatePr(false)} />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-gray-150 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">Open Pull Request</h3>
              <form onSubmit={handleCreatePrSubmit} className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase dark:text-slate-400">Source Branch</label>
                    <select
                      value={prSourceBranch}
                      onChange={(e) => setPrSourceBranch(e.target.value)}
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 font-mono text-xs text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.name}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase dark:text-slate-400">Target Base Branch</label>
                    <select
                      value={prTargetBranch}
                      onChange={(e) => setPrTargetBranch(e.target.value)}
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 font-mono text-xs text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.name}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase dark:text-slate-400">PR Title *</label>
                  <input
                    type="text"
                    required
                    value={prTitle}
                    onChange={(e) => setPrTitle(e.target.value)}
                    placeholder="e.g. feat: Add live webhook signature verifier"
                    className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase dark:text-slate-400">Description</label>
                  <textarea
                    value={prDesc}
                    onChange={(e) => setPrDesc(e.target.value)}
                    rows={3}
                    placeholder="Summary of changes, test coverage, and release notes..."
                    className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                {openTasks.length > 0 && (
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase dark:text-slate-400 mb-2">
                      Link Open Issues (auto-closed when PR is merged)
                    </label>
                    <div className="max-h-32 overflow-y-auto space-y-1.5 rounded-xl border border-gray-150 p-2.5 dark:border-slate-800">
                      {openTasks.map((t) => (
                        <label key={t.id} className="flex items-center space-x-2 text-xs text-gray-700 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={prLinkedTasks.includes(t.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setPrLinkedTasks([...prLinkedTasks, t.id]);
                              } else {
                                setPrLinkedTasks(prLinkedTasks.filter((id) => id !== t.id));
                              }
                            }}
                          />
                          <span className="font-mono text-gray-400">#{t.issueNumber || t.id}</span>
                          <span className="truncate">{t.title}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreatePr(false)}
                    className="rounded-xl border border-gray-150 px-4 py-2 text-xs font-bold text-gray-600 dark:border-slate-800 dark:text-slate-400"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700">
                    Create Pull Request
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DELETE PROJECT CONFIRMATION MODAL */}
      <AnimatePresence>
        {showDeleteProjectModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setShowDeleteProjectModal(false)} />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-sm rounded-2xl border border-gray-150 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white">Confirm Delete Project</h3>
              <p className="mt-2 text-xs text-gray-500 dark:text-slate-400">
                All data for <span className="font-bold text-gray-800 dark:text-white">{project.name}</span> will be permanently removed.
              </p>
              <div className="mt-5 flex justify-end space-x-2">
                <button
                  onClick={() => setShowDeleteProjectModal(false)}
                  className="rounded-xl border border-gray-150 px-4 py-2 text-xs font-bold text-gray-600 dark:border-slate-800 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteProject}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
                >
                  Delete Permanently
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
export default ProjectDetail;
