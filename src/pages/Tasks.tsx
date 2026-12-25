import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSelector } from 'react-redux';
import {
  Search,
  Plus,
  ListTodo,
  Calendar,
  User as UserIcon,
  Check,
  GitBranch,
  Tag,
  Trash2,
  CircleDot,
  CheckCircle2,
  Layers,
  Play,
  Square,
  Copy,
  Download,
  AlertTriangle,
  Clock,
  ChevronDown,
  ChevronRight,
  CheckSquare,
  ArrowUpDown,
  LayoutList,
  FolderKanban,
  ShieldAlert,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { RootState } from '../store';
import {
  ActiveTaskTimer,
  Project,
  Sprint,
  Task,
  TaskPriority,
  TaskStatus,
  TaskType,
  User,
} from '../types';
import {
  bulkDeleteTasks,
  bulkUpdateTasks,
  createTaskRecord,
  deleteTaskRecord,
  duplicateTaskRecord,
  getActiveTimer,
  listEmployees,
  listProjects,
  listProjectSprints,
  listTasks,
  startTaskTimer,
  stopTaskTimer,
  updateTaskChecklist,
  updateTaskRecord,
} from '../services/workspaceData';
import TaskDetailModal from '../components/TaskDetailModal';

type SmartPreset = 'ALL' | 'MY_TASKS' | 'UNASSIGNED' | 'HIGH_PRIORITY' | 'BLOCKED' | 'OVERDUE';
type SortOption = 'NEWEST' | 'PRIORITY' | 'DUE_DATE' | 'ISSUE_NUM' | 'HOURS';
type ViewMode = 'LIST' | 'GROUP_STATUS' | 'GROUP_PRIORITY';

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

const STATUS_ORDER: TaskStatus[] = ['IN_PROGRESS', 'REVIEW', 'TODO', 'BACKLOG', 'DONE'];
const PRIORITY_ORDER: TaskPriority[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

const formatDuration = (startedAtIso: string): string => {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(startedAtIso).getTime()) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const isTaskOverdue = (task: Task): boolean => {
  if (!task.dueDate || task.status === 'DONE') return false;
  const due = new Date(task.dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return due.getTime() < today.getTime();
};

export const Tasks: React.FC = () => {
  const currentUser = useSelector((state: RootState) => state.auth.user);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [activeTimer, setActiveTimer] = useState<ActiveTaskTimer | null>(null);
  const [, setTimerTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [expandedTaskIds, setExpandedTaskIds] = useState<number[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters & View Controls
  const [searchQuery, setSearchQuery] = useState('');
  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [issueStateTab, setIssueStateTab] = useState<'ALL' | 'OPEN' | 'CLOSED'>('ALL');
  const [labelFilter, setLabelFilter] = useState<string>('ALL');
  const [smartPreset, setSmartPreset] = useState<SmartPreset>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('NEWEST');
  const [viewMode, setViewMode] = useState<ViewMode>('LIST');

  // Bulk Selection State
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  // Create Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState<number | ''>('');
  const [assigneeId, setAssigneeId] = useState<number | ''>('');
  const [sprintId, setSprintId] = useState<number | ''>('');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [taskType, setTaskType] = useState<TaskType>('ISSUE');
  const [storyPoints, setStoryPoints] = useState<number>(3);
  const [labelsInput, setLabelsInput] = useState('enhancement');
  const [branchName, setBranchName] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [estimatedHours, setEstimatedHours] = useState('8');
  const [blockedByIds, setBlockedByIds] = useState<number[]>([]);

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const fetchAllTasks = useCallback(async () => {
    try {
      setLoading(true);
      const [taskList, projList, empList, sprintList] = await Promise.all([
        listTasks(),
        listProjects(),
        listEmployees(),
        listProjectSprints(),
      ]);
      setTasks(taskList);
      setProjects(projList);
      setEmployees(empList);
      setSprints(sprintList);
      setActiveTimer(getActiveTimer());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllTasks();
    const handleSync = () => {
      fetchAllTasks();
    };
    window.addEventListener('taskflow:workspace-updated', handleSync);
    return () => window.removeEventListener('taskflow:workspace-updated', handleSync);
  }, [fetchAllTasks]);

  useEffect(() => {
    if (!activeTimer) return;
    const interval = setInterval(() => {
      setTimerTick((t) => t + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [activeTimer]);

  const taskMap = useMemo(() => {
    const map = new Map<number, Task>();
    tasks.forEach((t) => map.set(t.id, t));
    return map;
  }, [tasks]);

  const getUnresolvedBlockers = useCallback(
    (task: Task): Task[] => {
      return (task.blockedByTaskIds || [])
        .map((id) => taskMap.get(id))
        .filter((b): b is Task => Boolean(b) && b.status !== 'DONE');
    },
    [taskMap]
  );

  const isAssignedToCurrentUser = useCallback(
    (task: Task): boolean => {
      if (!currentUser) return false;
      if (task.assigneeId && task.assigneeId === currentUser.id) return true;
      const fullName = `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim().toLowerCase();
      return Boolean(fullName && task.assigneeName?.trim().toLowerCase() === fullName);
    },
    [currentUser]
  );

  const handleToggleDone = async (e: React.MouseEvent, task: Task) => {
    e.stopPropagation();
    const nextStatus: TaskStatus = task.status === 'DONE' ? 'TODO' : 'DONE';
    await updateTaskRecord(task.id, { status: nextStatus });
    await fetchAllTasks();
  };

  const handleInlineStatusChange = async (
    e: React.ChangeEvent<HTMLSelectElement>,
    taskId: number
  ) => {
    e.stopPropagation();
    await updateTaskRecord(taskId, { status: e.target.value as TaskStatus });
    await fetchAllTasks();
  };

  const handleInlinePriorityChange = async (
    e: React.ChangeEvent<HTMLSelectElement>,
    taskId: number
  ) => {
    e.stopPropagation();
    await updateTaskRecord(taskId, { priority: e.target.value as TaskPriority });
    await fetchAllTasks();
  };

  const handleToggleTimer = async (e: React.MouseEvent, task: Task) => {
    e.stopPropagation();
    if (activeTimer?.taskId === task.id) {
      const logged = stopTaskTimer(`Work session on #${task.issueNumber || task.id}`);
      setActiveTimer(null);
      if (logged) {
        showToast(`Logged ${logged.hours}h to #${task.issueNumber || task.id}`);
      }
      await fetchAllTasks();
    } else {
      if (activeTimer) {
        stopTaskTimer('Auto-stopped before switching task');
      }
      const next = startTaskTimer(task.id);
      setActiveTimer(next);
      showToast(`Started timer on #${task.issueNumber || task.id}`);
    }
  };

  const handleStopGlobalTimer = async () => {
    if (!activeTimer) return;
    const target = taskMap.get(activeTimer.taskId);
    const logged = stopTaskTimer();
    setActiveTimer(null);
    if (logged) {
      showToast(`Stopped timer and logged ${logged.hours}h to #${target?.issueNumber || activeTimer.taskId}`);
    }
    await fetchAllTasks();
  };

  const handleCloneTask = async (e: React.MouseEvent, task: Task) => {
    e.stopPropagation();
    const cloned = await duplicateTaskRecord(task.id);
    if (cloned) {
      showToast(`Cloned #${task.issueNumber || task.id} as #${cloned.issueNumber}`);
      await fetchAllTasks();
    }
  };

  const handleDeleteTask = async (e: React.MouseEvent, task: Task) => {
    e.stopPropagation();
    await deleteTaskRecord(task.id);
    setSelectedIds((prev) => prev.filter((id) => id !== task.id));
    showToast(`Deleted #${task.issueNumber || task.id}`);
    await fetchAllTasks();
  };

  const handleToggleExpand = (e: React.MouseEvent, taskId: number) => {
    e.stopPropagation();
    setExpandedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const handleToggleChecklistItem = async (
    e: React.MouseEvent,
    task: Task,
    itemId: number
  ) => {
    e.stopPropagation();
    const nextChecklist = (task.checklist || []).map((c) =>
      c.id === itemId ? { ...c, done: !c.done } : c
    );
    await updateTaskChecklist(task.id, nextChecklist);
    await fetchAllTasks();
  };

  const toggleSelectId = (e: React.MouseEvent, taskId: number) => {
    e.stopPropagation();
    setSelectedIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const handleBulkStatus = async (status: TaskStatus) => {
    if (!status || selectedIds.length === 0) return;
    const count = selectedIds.length;
    await bulkUpdateTasks(selectedIds, { status });
    setSelectedIds([]);
    showToast(`Moved ${count} task${count > 1 ? 's' : ''} to ${status.replace('_', ' ')}`);
    await fetchAllTasks();
  };

  const handleBulkPriority = async (prio: TaskPriority) => {
    if (!prio || selectedIds.length === 0) return;
    const count = selectedIds.length;
    await bulkUpdateTasks(selectedIds, { priority: prio });
    setSelectedIds([]);
    showToast(`Set priority to ${prio} for ${count} task${count > 1 ? 's' : ''}`);
    await fetchAllTasks();
  };

  const handleBulkAssignee = async (empIdVal: string) => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    const empId = empIdVal === 'UNASSIGNED' ? undefined : Number(empIdVal);
    await bulkUpdateTasks(selectedIds, { assigneeId: empId });
    setSelectedIds([]);
    showToast(`Updated assignee on ${count} task${count > 1 ? 's' : ''}`);
    await fetchAllTasks();
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    await bulkDeleteTasks(selectedIds);
    setSelectedIds([]);
    setConfirmBulkDelete(false);
    showToast(`Deleted ${count} selected task${count > 1 ? 's' : ''}`);
    await fetchAllTasks();
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const labels = labelsInput
      .split(',')
      .map((l) => l.trim())
      .filter(Boolean);

    const created = await createTaskRecord({
      title,
      description,
      projectId: projectId ? Number(projectId) : undefined,
      assigneeId: assigneeId ? Number(assigneeId) : undefined,
      sprintId: sprintId ? Number(sprintId) : undefined,
      priority,
      taskType,
      storyPoints,
      labels,
      branchName: branchName.trim() || undefined,
      dueDate: dueDate || undefined,
      estimatedHours: Number(estimatedHours) || 8,
      blockedByTaskIds: blockedByIds,
      status: 'TODO',
    });

    setShowCreateModal(false);
    setTitle('');
    setDescription('');
    setProjectId('');
    setAssigneeId('');
    setSprintId('');
    setStoryPoints(3);
    setBranchName('');
    setDueDate('');
    setEstimatedHours('8');
    setBlockedByIds([]);
    showToast(`Created #${created.issueNumber || created.id}: ${created.title}`);
    await fetchAllTasks();
  };

  const getPriorityStyle = (p: TaskPriority) => {
    const styles: Record<TaskPriority, string> = {
      CRITICAL: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-400 dark:border-red-900',
      HIGH: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/30 dark:text-orange-400 dark:border-orange-900/50',
      MEDIUM: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-900/50',
      LOW: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/50',
    };
    return styles[p] || '';
  };

  const getTypeBadgeStyle = (type?: TaskType) => {
    switch (type) {
      case 'BUG':
        return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900/60';
      case 'FEATURE':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/30 dark:text-indigo-300 dark:border-indigo-900/60';
      case 'TASK':
        return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
      default:
        return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-300 dark:border-blue-900/60';
    }
  };

  const getLabelBadgeStyle = (label: string) => {
    const low = label.toLowerCase();
    if (low === 'bug') return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900/50';
    if (low === 'security') return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-900/50';
    if (low === 'docs' || low === 'documentation') return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/30 dark:text-sky-300 dark:border-sky-900/50';
    return 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/30 dark:text-purple-300 dark:border-purple-900/50';
  };

  const allLabels = useMemo(
    () => Array.from(new Set(tasks.flatMap((t) => t.labels || []))).sort(),
    [tasks]
  );

  const openCount = useMemo(() => tasks.filter((t) => t.status !== 'DONE').length, [tasks]);
  const closedCount = useMemo(() => tasks.filter((t) => t.status === 'DONE').length, [tasks]);
  const myTasksCount = useMemo(
    () => tasks.filter((t) => isAssignedToCurrentUser(t) && t.status !== 'DONE').length,
    [tasks, isAssignedToCurrentUser]
  );
  const blockedCount = useMemo(
    () => tasks.filter((t) => getUnresolvedBlockers(t).length > 0 && t.status !== 'DONE').length,
    [tasks, getUnresolvedBlockers]
  );
  const overdueCount = useMemo(() => tasks.filter((t) => isTaskOverdue(t)).length, [tasks]);

  const filteredAndSortedTasks = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = tasks.filter((t) => {
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        (t.projectName && t.projectName.toLowerCase().includes(q)) ||
        (t.issueNumber && `#${t.issueNumber}`.includes(q)) ||
        `#${t.id}`.includes(q) ||
        (t.branchName && t.branchName.toLowerCase().includes(q)) ||
        (t.assigneeName && t.assigneeName.toLowerCase().includes(q)) ||
        (t.labels || []).some((l) => l.toLowerCase().includes(q));

      const matchesProject = projectFilter === 'ALL' || String(t.projectId) === projectFilter;
      const matchesPriority = priorityFilter === 'ALL' || t.priority === priorityFilter;
      const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
      const matchesLabel = labelFilter === 'ALL' || (t.labels || []).includes(labelFilter);
      const matchesStateTab =
        issueStateTab === 'ALL' ||
        (issueStateTab === 'OPEN' && t.status !== 'DONE') ||
        (issueStateTab === 'CLOSED' && t.status === 'DONE');

      let matchesPreset = true;
      if (smartPreset === 'MY_TASKS') matchesPreset = isAssignedToCurrentUser(t);
      else if (smartPreset === 'UNASSIGNED') matchesPreset = !t.assigneeId && !t.assigneeName;
      else if (smartPreset === 'HIGH_PRIORITY') matchesPreset = t.priority === 'HIGH' || t.priority === 'CRITICAL';
      else if (smartPreset === 'BLOCKED') matchesPreset = getUnresolvedBlockers(t).length > 0;
      else if (smartPreset === 'OVERDUE') matchesPreset = isTaskOverdue(t);

      return (
        matchesSearch &&
        matchesProject &&
        matchesPriority &&
        matchesStatus &&
        matchesLabel &&
        matchesStateTab &&
        matchesPreset
      );
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'PRIORITY') {
        const diff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
        if (diff !== 0) return diff;
        return b.id - a.id;
      }
      if (sortBy === 'DUE_DATE') {
        const da = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        const db = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        return da - db;
      }
      if (sortBy === 'ISSUE_NUM') {
        return (b.issueNumber || b.id) - (a.issueNumber || a.id);
      }
      if (sortBy === 'HOURS') {
        return (b.actualHours || 0) - (a.actualHours || 0);
      }
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
    });
    return sorted;
  }, [
    tasks,
    searchQuery,
    projectFilter,
    priorityFilter,
    statusFilter,
    labelFilter,
    issueStateTab,
    smartPreset,
    sortBy,
    isAssignedToCurrentUser,
    getUnresolvedBlockers,
  ]);

  const handleExportCsv = () => {
    const headers = [
      'Issue #',
      'Title',
      'Type',
      'Status',
      'Priority',
      'Story Points',
      'Project',
      'Milestone',
      'Assignee',
      'Est Hours',
      'Logged Hours',
      'Due Date',
      'Branch',
      'Labels',
    ];
    const escapeCell = (val: unknown) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    const rows = filteredAndSortedTasks.map((t) =>
      [
        `#${t.issueNumber || t.id}`,
        t.title,
        t.taskType || 'ISSUE',
        t.status,
        t.priority,
        t.storyPoints ?? 3,
        t.projectName || 'Independent',
        t.sprintName || '',
        t.assigneeName || 'Unassigned',
        t.estimatedHours ?? 0,
        t.actualHours ?? 0,
        t.dueDate || '',
        t.branchName || '',
        (t.labels || []).join('; '),
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `taskflow-tasks-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredAndSortedTasks.length} tasks to CSV`);
  };

  const allVisibleSelected =
    filteredAndSortedTasks.length > 0 &&
    filteredAndSortedTasks.every((t) => selectedIds.includes(t.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(filteredAndSortedTasks.map((t) => t.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...filteredAndSortedTasks.map((t) => t.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const groupedSections = useMemo(() => {
    if (viewMode === 'GROUP_STATUS') {
      return STATUS_ORDER.map((st) => ({
        key: st,
        label: st.replace('_', ' '),
        items: filteredAndSortedTasks.filter((t) => t.status === st),
      })).filter((g) => g.items.length > 0);
    }
    if (viewMode === 'GROUP_PRIORITY') {
      return PRIORITY_ORDER.map((pr) => ({
        key: pr,
        label: `${pr} PRIORITY`,
        items: filteredAndSortedTasks.filter((t) => t.priority === pr),
      })).filter((g) => g.items.length > 0);
    }
    return [{ key: 'ALL', label: '', items: filteredAndSortedTasks }];
  }, [viewMode, filteredAndSortedTasks]);

  const modalProjectSprints = projectId
    ? sprints.filter((sp) => sp.projectId === Number(projectId))
    : [];

  const activeTimerTask = activeTimer ? taskMap.get(activeTimer.taskId) : undefined;

  const renderTaskRow = (t: Task) => {
    const unresolvedBlockers = getUnresolvedBlockers(t);
    const doneSubtasks = (t.checklist || []).filter((c) => c.done).length;
    const totalSubtasks = (t.checklist || []).length;
    const isExpanded = expandedTaskIds.includes(t.id);
    const isSelected = selectedIds.includes(t.id);
    const isRunningTimer = activeTimer?.taskId === t.id;
    const overdue = isTaskOverdue(t);

    return (
      <div
        key={t.id}
        className={`transition-colors ${
          isSelected
            ? 'bg-blue-50/50 dark:bg-blue-950/20'
            : 'hover:bg-gray-50/70 dark:hover:bg-slate-800/40'
        }`}
      >
        <div
          onClick={() => setSelectedTaskId(t.id)}
          className="flex flex-col xl:flex-row xl:items-center xl:justify-between p-4 cursor-pointer gap-3"
        >
          <div className="flex items-start space-x-3 min-w-0 flex-1">
            {/* Bulk select checkbox */}
            <button
              type="button"
              onClick={(e) => toggleSelectId(e, t.id)}
              aria-label={`Select issue #${t.issueNumber || t.id}`}
              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                isSelected
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-gray-300 bg-white hover:border-blue-500 dark:border-slate-600 dark:bg-slate-900'
              }`}
            >
              {isSelected && <Check size={11} />}
            </button>

            {/* Quick Complete Toggle */}
            <button
              type="button"
              onClick={(e) => handleToggleDone(e, t)}
              title={t.status === 'DONE' ? 'Reopen task' : 'Mark completed'}
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border mt-0.5 transition-colors ${
                t.status === 'DONE'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-gray-300 hover:border-blue-500 dark:border-slate-600'
              }`}
            >
              {t.status === 'DONE' && <Check size={12} />}
            </button>

            {/* Expand Subtasks Chevron */}
            {totalSubtasks > 0 ? (
              <button
                type="button"
                onClick={(e) => handleToggleExpand(e, t.id)}
                title={isExpanded ? 'Hide subtasks' : 'Preview subtasks'}
                className="mt-0.5 p-0.5 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>
            ) : (
              <span className="w-4 shrink-0" />
            )}

            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-bold text-gray-400 dark:text-slate-500 tabular-nums">
                  #{t.issueNumber || t.id}
                </span>
                <span
                  className={`rounded border px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider ${getTypeBadgeStyle(
                    t.taskType
                  )}`}
                >
                  {t.taskType || 'ISSUE'}
                </span>
                <h4
                  className={`text-xs font-extrabold text-gray-900 dark:text-white ${
                    t.status === 'DONE' ? 'line-through text-gray-400 dark:text-slate-500' : ''
                  }`}
                >
                  {t.title}
                </h4>

                {unresolvedBlockers.length > 0 && (
                  <span
                    title={`Blocked by ${unresolvedBlockers
                      .map((b) => `#${b.issueNumber || b.id}`)
                      .join(', ')}`}
                    className="inline-flex items-center space-x-1 rounded-md border border-red-200 bg-red-50 px-1.5 py-0.5 text-[9px] font-black text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                  >
                    <ShieldAlert size={10} />
                    <span>Blocked ({unresolvedBlockers.length})</span>
                  </span>
                )}

                {(t.labels || []).map((lbl) => (
                  <span
                    key={lbl}
                    className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[9px] font-bold ${getLabelBadgeStyle(
                      lbl
                    )}`}
                  >
                    <Tag size={9} className="mr-1" />
                    {lbl}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[10px] text-gray-500 dark:text-slate-400 font-semibold">
                <span className="uppercase tracking-wider font-bold text-blue-600 dark:text-blue-400">
                  {t.projectName || 'Independent'}
                </span>
                {t.sprintName && (
                  <span className="inline-flex items-center">
                    <Layers size={10} className="mr-1" />
                    {t.sprintName}
                  </span>
                )}
                {t.branchName && (
                  <span className="inline-flex items-center font-mono text-gray-500 dark:text-slate-400">
                    <GitBranch size={10} className="mr-1" />
                    {t.branchName}
                  </span>
                )}
                <span className="inline-flex items-center rounded bg-gray-100 px-1.5 py-0.5 text-[9px] font-bold text-gray-600 dark:bg-slate-800 dark:text-slate-300 tabular-nums">
                  {t.storyPoints ?? 3} pts
                </span>
                <span className="inline-flex items-center font-mono tabular-nums">
                  <Clock size={10} className="mr-1" />
                  {t.actualHours || 0}/{t.estimatedHours || 0}h
                </span>
                {totalSubtasks > 0 && (
                  <span
                    className={`inline-flex items-center font-mono tabular-nums ${
                      doneSubtasks === totalSubtasks ? 'text-emerald-600 dark:text-emerald-400' : ''
                    }`}
                  >
                    <CheckSquare size={10} className="mr-1" />
                    {doneSubtasks}/{totalSubtasks}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Action Controls */}
          <div
            className="flex flex-wrap items-center gap-2.5 shrink-0 pl-10 xl:pl-0"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Live Timer Button */}
            <button
              type="button"
              onClick={(e) => handleToggleTimer(e, t)}
              title={isRunningTimer ? 'Stop & log time' : 'Start live work timer'}
              className={`inline-flex items-center space-x-1 rounded-lg border px-2 py-1 text-[10px] font-bold tabular-nums transition-colors ${
                isRunningTimer
                  ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
                  : 'border-gray-200 bg-gray-50 text-gray-600 hover:border-blue-300 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-blue-400'
              }`}
            >
              {isRunningTimer ? (
                <>
                  <Square size={10} className="fill-current" />
                  <span>{formatDuration(activeTimer!.startedAt)}</span>
                </>
              ) : (
                <>
                  <Play size={10} />
                  <span>Timer</span>
                </>
              )}
            </button>

            {/* Inline Status Selector */}
            <select
              aria-label={`Status for #${t.issueNumber || t.id}`}
              value={t.status}
              onChange={(e) => handleInlineStatusChange(e, t.id)}
              className="rounded-lg border border-gray-200 bg-gray-50 px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-gray-700 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="BACKLOG">Backlog</option>
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="REVIEW">In Review</option>
              <option value="DONE">Done</option>
            </select>

            {/* Inline Priority Selector */}
            <select
              aria-label={`Priority for #${t.issueNumber || t.id}`}
              value={t.priority}
              onChange={(e) => handleInlinePriorityChange(e, t.id)}
              className={`rounded-lg border px-2 py-1 text-[10px] font-black uppercase tracking-wider outline-none ${getPriorityStyle(
                t.priority
              )}`}
            >
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>

            <div className="flex items-center text-[11px] text-gray-600 dark:text-slate-300 font-bold min-w-[95px]">
              <UserIcon size={12} className="mr-1 text-gray-400 shrink-0" />
              <span className="truncate max-w-[100px]">{t.assigneeName || 'Unassigned'}</span>
            </div>

            <span
              className={`text-[11px] font-bold font-mono flex items-center tabular-nums min-w-[66px] ${
                overdue
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-gray-400 dark:text-slate-500'
              }`}
            >
              {overdue ? <AlertTriangle size={12} className="mr-1" /> : <Calendar size={12} className="mr-1" />}
              {t.dueDate
                ? new Date(t.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                : 'No Due'}
            </span>

            <button
              type="button"
              onClick={(e) => handleCloneTask(e, t)}
              title="Duplicate / clone task"
              className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 dark:hover:text-blue-400"
            >
              <Copy size={13} />
            </button>

            <button
              type="button"
              onClick={(e) => handleDeleteTask(e, t)}
              title="Delete task"
              className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-800 dark:hover:text-red-400"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>

        {/* Inline Expandable Subtask Checklist Preview */}
        {isExpanded && totalSubtasks > 0 && (
          <div className="px-14 pb-3 pt-1 border-t border-gray-50 dark:border-slate-800/70 bg-gray-50/40 dark:bg-slate-950/30 space-y-1.5">
            {(t.checklist || []).map((item) => (
              <div
                key={item.id}
                onClick={(e) => handleToggleChecklistItem(e, t, item.id)}
                className="flex items-center space-x-2 text-xs cursor-pointer py-0.5"
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded border ${
                    item.done
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-gray-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                  }`}
                >
                  {item.done && <Check size={10} />}
                </span>
                <span
                  className={
                    item.done
                      ? 'line-through text-gray-400 dark:text-slate-500'
                      : 'text-gray-700 dark:text-slate-300 font-medium'
                  }
                >
                  {item.title}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white md:text-3xl">
            Issues & Tasks
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Triage, time-track, manage dependencies, bulk-update, and ship engineering work.
          </p>
        </div>

        <div className="flex items-center space-x-2.5">
          <button
            onClick={handleExportCsv}
            disabled={filteredAndSortedTasks.length === 0}
            className="inline-flex items-center space-x-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center space-x-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 shrink-0 whitespace-nowrap"
          >
            <Plus size={15} />
            <span>New Issue / Task</span>
          </button>
        </div>
      </div>

      {/* Inline Toast Notice */}
      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-bold text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-blue-500 hover:text-blue-700">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Active Live Timer Banner */}
      {activeTimer && activeTimerTask && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-red-200 bg-red-50/80 px-4 py-3 dark:border-red-900/60 dark:bg-red-950/30">
          <div className="flex items-center space-x-3">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600 animate-pulse" />
            <div className="text-xs">
              <span className="font-black text-red-700 dark:text-red-300 uppercase tracking-wider mr-2">
                Active Timer
              </span>
              <button
                onClick={() => setSelectedTaskId(activeTimerTask.id)}
                className="font-bold text-gray-900 hover:underline dark:text-white"
              >
                #{activeTimerTask.issueNumber || activeTimerTask.id} {activeTimerTask.title}
              </button>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <span className="font-mono text-sm font-black text-red-700 dark:text-red-300 tabular-nums">
              {formatDuration(activeTimer.startedAt)}
            </span>
            <button
              onClick={handleStopGlobalTimer}
              className="inline-flex items-center space-x-1.5 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
            >
              <Square size={11} className="fill-current" />
              <span>Stop & Log Hours</span>
            </button>
          </div>
        </div>
      )}

      {/* Smart Presets + Filters Toolbar */}
      <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-xs dark:border-slate-800/80 dark:bg-slate-900 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3 dark:border-slate-800">
          {/* Open / Closed */}
          <div className="flex items-center space-x-1.5">
            <button
              onClick={() => setIssueStateTab('ALL')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors tabular-nums ${
                issueStateTab === 'ALL'
                  ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400'
                  : 'text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              All ({tasks.length})
            </button>
            <button
              onClick={() => setIssueStateTab('OPEN')}
              className={`inline-flex items-center space-x-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors tabular-nums ${
                issueStateTab === 'OPEN'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                  : 'text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <CircleDot size={13} />
              <span>{openCount} Open</span>
            </button>
            <button
              onClick={() => setIssueStateTab('CLOSED')}
              className={`inline-flex items-center space-x-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors tabular-nums ${
                issueStateTab === 'CLOSED'
                  ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400'
                  : 'text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <CheckCircle2 size={13} />
              <span>{closedCount} Closed</span>
            </button>
          </div>

          {/* Smart Views + Layout Switcher */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: 'All Views' },
                { id: 'MY_TASKS', label: `My Tasks (${myTasksCount})` },
                { id: 'UNASSIGNED', label: 'Unassigned' },
                { id: 'HIGH_PRIORITY', label: 'High / Critical' },
                { id: 'BLOCKED', label: `Blocked (${blockedCount})` },
                { id: 'OVERDUE', label: `Overdue (${overdueCount})` },
              ] as { id: SmartPreset; label: string }[]
            ).map((preset) => (
              <button
                key={preset.id}
                onClick={() => setSmartPreset(preset.id)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors tabular-nums ${
                  smartPreset === preset.id
                    ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
                    : 'border-gray-150 bg-gray-50 text-gray-600 hover:bg-gray-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Search + Dropdown Filters + Sort + Group */}
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div className="relative max-w-md w-full">
            <Search className="absolute top-2.5 left-3 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by title, #issue, assignee, branch, label..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-gray-100 bg-gray-50 py-2 pl-9 pr-4 text-xs font-semibold outline-none transition-all placeholder:text-gray-400 focus:border-blue-500 focus:bg-white dark:border-slate-800 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="rounded-xl border border-gray-100 bg-gray-50 px-2.5 py-2 text-xs font-bold text-gray-600 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
            >
              <option value="ALL">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-gray-100 bg-gray-50 px-2.5 py-2 text-xs font-bold text-gray-600 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
            >
              <option value="ALL">All Statuses</option>
              <option value="BACKLOG">Backlog</option>
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="REVIEW">In Review</option>
              <option value="DONE">Done</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-xl border border-gray-100 bg-gray-50 px-2.5 py-2 text-xs font-bold text-gray-600 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
            >
              <option value="ALL">All Priorities</option>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>

            <select
              value={labelFilter}
              onChange={(e) => setLabelFilter(e.target.value)}
              className="rounded-xl border border-gray-100 bg-gray-50 px-2.5 py-2 text-xs font-bold text-gray-600 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
            >
              <option value="ALL">All Labels</option>
              {allLabels.map((lbl) => (
                <option key={lbl} value={lbl}>
                  #{lbl}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center rounded-xl border border-gray-100 bg-gray-50 px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-950">
              <ArrowUpDown size={13} className="mr-1.5 text-gray-400" />
              <select
                aria-label="Sort tasks"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="bg-transparent text-xs font-bold text-gray-700 outline-none dark:text-slate-300"
              >
                <option value="NEWEST">Sort: Recently Updated</option>
                <option value="PRIORITY">Sort: Highest Priority</option>
                <option value="DUE_DATE">Sort: Due Date</option>
                <option value="ISSUE_NUM">Sort: Issue #</option>
                <option value="HOURS">Sort: Hours Logged</option>
              </select>
            </div>

            <div className="inline-flex rounded-xl border border-gray-100 bg-gray-50 p-0.5 dark:border-slate-800 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setViewMode('LIST')}
                title="Flat list"
                className={`inline-flex items-center space-x-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                  viewMode === 'LIST'
                    ? 'bg-white text-blue-600 shadow-xs dark:bg-slate-800 dark:text-blue-400'
                    : 'text-gray-500 dark:text-slate-400'
                }`}
              >
                <LayoutList size={12} />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('GROUP_STATUS')}
                title="Group by status"
                className={`inline-flex items-center space-x-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                  viewMode === 'GROUP_STATUS'
                    ? 'bg-white text-blue-600 shadow-xs dark:bg-slate-800 dark:text-blue-400'
                    : 'text-gray-500 dark:text-slate-400'
                }`}
              >
                <FolderKanban size={12} />
                <span>By Status</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('GROUP_PRIORITY')}
                title="Group by priority"
                className={`inline-flex items-center space-x-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                  viewMode === 'GROUP_PRIORITY'
                    ? 'bg-white text-blue-600 shadow-xs dark:bg-slate-800 dark:text-blue-400'
                    : 'text-gray-500 dark:text-slate-400'
                }`}
              >
                <AlertTriangle size={12} />
                <span>By Priority</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/90 px-4 py-3 dark:border-blue-900 dark:bg-blue-950/50">
          <div className="flex items-center space-x-3">
            <span className="text-xs font-black text-blue-800 dark:text-blue-200 tabular-nums">
              {selectedIds.length} task{selectedIds.length > 1 ? 's' : ''} selected
            </span>
            <button
              onClick={() => {
                setSelectedIds([]);
                setConfirmBulkDelete(false);
              }}
              className="text-xs font-bold text-blue-600 hover:underline dark:text-blue-400"
            >
              Clear
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Bulk status update"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) handleBulkStatus(e.target.value as TaskStatus);
                e.target.value = '';
              }}
              className="rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-700 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="" disabled>
                Set Status...
              </option>
              <option value="BACKLOG">Backlog</option>
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="REVIEW">In Review</option>
              <option value="DONE">Done</option>
            </select>

            <select
              aria-label="Bulk priority update"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) handleBulkPriority(e.target.value as TaskPriority);
                e.target.value = '';
              }}
              className="rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-700 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="" disabled>
                Set Priority...
              </option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>

            <select
              aria-label="Bulk assignee update"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) handleBulkAssignee(e.target.value);
                e.target.value = '';
              }}
              className="rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-700 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="" disabled>
                Assign To...
              </option>
              <option value="UNASSIGNED">Unassigned</option>
              {employees.map((emp) => (
                <option key={emp.id} value={String(emp.id)}>
                  {emp.firstName} {emp.lastName}
                </option>
              ))}
            </select>

            {confirmBulkDelete ? (
              <div className="flex items-center space-x-1.5">
                <button
                  onClick={handleBulkDelete}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                >
                  Confirm Delete ({selectedIds.length})
                </button>
                <button
                  onClick={() => setConfirmBulkDelete(false)}
                  className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmBulkDelete(true)}
                className="inline-flex items-center space-x-1 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 border border-red-200 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
              >
                <Trash2 size={12} />
                <span>Delete Selected</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Task Rows */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-2">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <span className="text-xs text-gray-500">Loading tasks...</span>
        </div>
      ) : filteredAndSortedTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white border border-dashed rounded-2xl border-gray-200 dark:border-slate-800 dark:bg-slate-900 text-center">
          <ListTodo size={32} className="text-gray-400" />
          <h4 className="mt-3 text-sm font-bold text-gray-900 dark:text-white">
            No tasks match your filters
          </h4>
          <p className="mt-1 text-xs text-gray-400">
            Adjust your smart preset or filters, or create a new issue/task.
          </p>
          <div className="mt-4 flex items-center space-x-2">
            <button
              onClick={() => {
                setSearchQuery('');
                setProjectFilter('ALL');
                setPriorityFilter('ALL');
                setStatusFilter('ALL');
                setLabelFilter('ALL');
                setIssueStateTab('ALL');
                setSmartPreset('ALL');
              }}
              className="rounded-xl border border-gray-200 px-3.5 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 dark:border-slate-700 dark:text-slate-300"
            >
              Reset Filters
            </button>
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center space-x-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              <Plus size={14} />
              <span>Create Task</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedSections.map((group) => (
            <div
              key={group.key}
              className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              {/* Select All / Group Header */}
              <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/70 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center space-x-3">
                  {group.key === 'ALL' ? (
                    <button
                      type="button"
                      onClick={toggleSelectAllVisible}
                      className="flex items-center space-x-2 text-xs font-bold text-gray-600 hover:text-gray-900 dark:text-slate-300 dark:hover:text-white"
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          allVisibleSelected
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-gray-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                        }`}
                      >
                        {allVisibleSelected && <Check size={11} />}
                      </span>
                      <span className="tabular-nums">
                        {filteredAndSortedTasks.length} matching task
                        {filteredAndSortedTasks.length === 1 ? '' : 's'}
                      </span>
                    </button>
                  ) : (
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-black uppercase tracking-wider text-gray-800 dark:text-slate-200">
                        {group.label}
                      </span>
                      <span className="rounded-full bg-gray-200/80 px-2 py-0.5 text-[10px] font-black text-gray-700 dark:bg-slate-800 dark:text-slate-300 tabular-nums">
                        {group.items.length}
                      </span>
                    </div>
                  )}
                </div>

                <span className="text-[11px] font-bold text-gray-400 dark:text-slate-500 tabular-nums">
                  {group.items.reduce((acc, item) => acc + (item.storyPoints ?? 3), 0)} pts •{' '}
                  {group.items.reduce((acc, item) => acc + (item.actualHours ?? 0), 0).toFixed(1)}h logged
                </span>
              </div>

              <div className="divide-y divide-gray-50 dark:divide-slate-800">
                {group.items.map((t) => renderTaskRow(t))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE TASK MODAL */}
      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs"
              onClick={() => setShowCreateModal(false)}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-gray-100 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">
                Create Issue / Task
              </h3>
              <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Implement OAuth callback error handling"
                    className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Description
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    placeholder="Describe expected behavior, acceptance criteria, or context..."
                    className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Project
                    </label>
                    <select
                      value={projectId}
                      onChange={(e) => {
                        setProjectId(e.target.value === '' ? '' : Number(e.target.value));
                        setSprintId('');
                      }}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="">Independent</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Milestone / Sprint
                    </label>
                    <select
                      value={sprintId}
                      onChange={(e) => setSprintId(e.target.value === '' ? '' : Number(e.target.value))}
                      disabled={!projectId}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none disabled:opacity-50 focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="">No Milestone</option>
                      {modalProjectSprints.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Assignee
                    </label>
                    <select
                      value={assigneeId}
                      onChange={(e) =>
                        setAssigneeId(e.target.value === '' ? '' : Number(e.target.value))
                      }
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="">Unassigned</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.firstName} {emp.lastName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Priority
                    </label>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as TaskPriority)}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="CRITICAL">Critical</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Issue Type
                    </label>
                    <select
                      value={taskType}
                      onChange={(e) => setTaskType(e.target.value as TaskType)}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="ISSUE">Issue</option>
                      <option value="BUG">Bug</option>
                      <option value="FEATURE">Feature</option>
                      <option value="TASK">Task</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Story Points
                    </label>
                    <select
                      value={storyPoints}
                      onChange={(e) => setStoryPoints(Number(e.target.value))}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      {[1, 2, 3, 5, 8, 13].map((pts) => (
                        <option key={pts} value={pts}>
                          {pts} pts
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Est. Hours
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={estimatedHours}
                      onChange={(e) => setEstimatedHours(e.target.value)}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Labels
                    </label>
                    <input
                      type="text"
                      value={labelsInput}
                      onChange={(e) => setLabelsInput(e.target.value)}
                      placeholder="bug, security, api"
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Linked Git Branch (optional)
                  </label>
                  <input
                    type="text"
                    value={branchName}
                    onChange={(e) => setBranchName(e.target.value)}
                    placeholder="e.g. feat/oauth-error-handling"
                    className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-mono text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                {tasks.filter((t) => t.status !== 'DONE').length > 0 && (
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400 mb-1.5">
                      Blocked By Dependencies (optional)
                    </label>
                    <div className="max-h-28 overflow-y-auto rounded-xl border border-gray-200 bg-gray-50 p-2 space-y-1 dark:border-slate-800 dark:bg-slate-950">
                      {tasks
                        .filter((t) => t.status !== 'DONE')
                        .slice(0, 12)
                        .map((cand) => {
                          const checked = blockedByIds.includes(cand.id);
                          return (
                            <label
                              key={cand.id}
                              className="flex items-center space-x-2 text-xs text-gray-700 dark:text-slate-300 cursor-pointer px-1.5 py-0.5 rounded hover:bg-white dark:hover:bg-slate-900"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setBlockedByIds((prev) =>
                                    checked
                                      ? prev.filter((id) => id !== cand.id)
                                      : [...prev, cand.id]
                                  )
                                }
                                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                              />
                              <span className="font-mono text-[11px] text-gray-400">
                                #{cand.issueNumber || cand.id}
                              </span>
                              <span className="truncate font-semibold">{cand.title}</span>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                )}

                <div className="flex justify-end space-x-2 pt-2 border-t border-gray-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-50 dark:border-slate-800 dark:text-slate-400"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
                  >
                    Create Task
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {selectedTaskId && (
        <TaskDetailModal
          taskId={selectedTaskId}
          isOpen={true}
          onClose={() => setSelectedTaskId(null)}
          onUpdate={fetchAllTasks}
        />
      )}
    </div>
  );
};
export default Tasks;
