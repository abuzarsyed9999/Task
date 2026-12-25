import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSelector } from 'react-redux';
import {
  Briefcase,
  Plus,
  CheckSquare,
  GitBranch,
  Search,
  Play,
  Square,
  Copy,
  ShieldAlert,
  Clock,
  AlertTriangle,
  UserCheck,
  Layers,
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
  createTaskRecord,
  duplicateTaskRecord,
  getActiveTimer,
  listEmployees,
  listProjects,
  listProjectSprints,
  listTasks,
  moveTaskStatus,
  startTaskTimer,
  stopTaskTimer,
} from '../services/workspaceData';
import TaskDetailModal from '../components/TaskDetailModal';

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

export const KanbanBoard: React.FC = () => {
  const currentUser = useSelector((state: RootState) => state.auth.user);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [activeTimer, setActiveTimer] = useState<ActiveTaskTimer | null>(null);
  const [, setTimerTick] = useState(0);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<number | 'ALL'>('ALL');
  const [selectedSprintId, setSelectedSprintId] = useState<number | 'ALL'>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [myTasksOnly, setMyTasksOnly] = useState(false);
  const [blockedOnly, setBlockedOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<TaskStatus | null>(null);

  // Create modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [targetColumnStatus, setTargetColumnStatus] = useState<TaskStatus>('TODO');
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newProjectId, setNewProjectId] = useState<number | ''>('');
  const [newSprintId, setNewSprintId] = useState<number | ''>('');
  const [newAssigneeId, setNewAssigneeId] = useState<number | ''>('');
  const [newPriority, setNewPriority] = useState<TaskPriority>('MEDIUM');
  const [newTaskType, setNewTaskType] = useState<TaskType>('ISSUE');
  const [newStoryPoints, setNewStoryPoints] = useState<number>(3);
  const [newEstHours, setNewEstHours] = useState('8');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [projList, taskList, empList, sprintList] = await Promise.all([
        listProjects(),
        listTasks(),
        listEmployees(),
        listProjectSprints(),
      ]);
      setProjects(projList);
      setTasks(taskList);
      setEmployees(empList);
      setSprints(sprintList);
      setActiveTimer(getActiveTimer());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const handleSync = () => loadData();
    window.addEventListener('taskflow:workspace-updated', handleSync);
    return () => window.removeEventListener('taskflow:workspace-updated', handleSync);
  }, [loadData]);

  useEffect(() => {
    if (!activeTimer) return;
    const interval = setInterval(() => setTimerTick((n) => n + 1), 1000);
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
      const fullName = `${currentUser.firstName || ''} ${currentUser.lastName || ''}`
        .trim()
        .toLowerCase();
      return Boolean(fullName && task.assigneeName?.trim().toLowerCase() === fullName);
    },
    [currentUser]
  );

  const onDragStart = (e: React.DragEvent, id: number) => {
    e.dataTransfer.setData('text/plain', id.toString());
  };

  const onDragOver = (e: React.DragEvent, colStatus: TaskStatus) => {
    e.preventDefault();
    if (dragOverStatus !== colStatus) {
      setDragOverStatus(colStatus);
    }
  };

  const onDrop = async (e: React.DragEvent, targetStatus: TaskStatus) => {
    e.preventDefault();
    setDragOverStatus(null);
    const taskIdStr = e.dataTransfer.getData('text/plain');
    if (!taskIdStr) return;
    const taskId = Number(taskIdStr);

    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: targetStatus } : t)));
    await moveTaskStatus(taskId, targetStatus);
  };

  const handleQuickMove = async (e: React.ChangeEvent<HTMLSelectElement>, taskId: number) => {
    e.stopPropagation();
    const status = e.target.value as TaskStatus;
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
    await moveTaskStatus(taskId, status);
  };

  const handleToggleTimer = async (e: React.MouseEvent, task: Task) => {
    e.stopPropagation();
    if (activeTimer?.taskId === task.id) {
      stopTaskTimer(`Board timer on #${task.issueNumber || task.id}`);
      setActiveTimer(null);
      await loadData();
    } else {
      if (activeTimer) {
        stopTaskTimer('Auto-stopped before switching board card');
      }
      const next = startTaskTimer(task.id);
      setActiveTimer(next);
    }
  };

  const handleCloneCard = async (e: React.MouseEvent, taskId: number) => {
    e.stopPropagation();
    await duplicateTaskRecord(taskId);
    await loadData();
  };

  const openColumnModal = (status: TaskStatus) => {
    setTargetColumnStatus(status);
    setNewProjectId(selectedProjectId === 'ALL' ? '' : selectedProjectId);
    setNewSprintId(selectedSprintId === 'ALL' ? '' : selectedSprintId);
    setShowCreateModal(true);
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await createTaskRecord({
      title: newTitle,
      description: newDesc,
      projectId: newProjectId ? Number(newProjectId) : undefined,
      sprintId: newSprintId ? Number(newSprintId) : undefined,
      assigneeId: newAssigneeId ? Number(newAssigneeId) : undefined,
      priority: newPriority,
      taskType: newTaskType,
      storyPoints: newStoryPoints,
      estimatedHours: Number(newEstHours) || 8,
      status: targetColumnStatus,
    });
    setShowCreateModal(false);
    setNewTitle('');
    setNewDesc('');
    setNewAssigneeId('');
    setNewStoryPoints(3);
    setNewEstHours('8');
    await loadData();
  };

  const availableSprints = useMemo(() => {
    if (selectedProjectId === 'ALL') return sprints;
    return sprints.filter((sp) => sp.projectId === selectedProjectId);
  }, [sprints, selectedProjectId]);

  const modalSprints = useMemo(() => {
    if (!newProjectId) return [];
    return sprints.filter((sp) => sp.projectId === Number(newProjectId));
  }, [sprints, newProjectId]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (selectedProjectId !== 'ALL' && t.projectId !== selectedProjectId) return false;
      if (selectedSprintId !== 'ALL' && t.sprintId !== selectedSprintId) return false;
      if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
      if (myTasksOnly && !isAssignedToCurrentUser(t)) return false;
      if (blockedOnly && getUnresolvedBlockers(t).length === 0) return false;
      if (q) {
        const match =
          t.title.toLowerCase().includes(q) ||
          (t.projectName && t.projectName.toLowerCase().includes(q)) ||
          (t.assigneeName && t.assigneeName.toLowerCase().includes(q)) ||
          (t.issueNumber && `#${t.issueNumber}`.includes(q)) ||
          (t.branchName && t.branchName.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [
    tasks,
    searchQuery,
    selectedProjectId,
    selectedSprintId,
    priorityFilter,
    myTasksOnly,
    blockedOnly,
    isAssignedToCurrentUser,
    getUnresolvedBlockers,
  ]);

  const columns: { label: string; status: TaskStatus; wipLimit?: number }[] = [
    { label: 'Backlog', status: 'BACKLOG' },
    { label: 'To Do', status: 'TODO' },
    { label: 'In Progress', status: 'IN_PROGRESS', wipLimit: 5 },
    { label: 'In Review', status: 'REVIEW', wipLimit: 4 },
    { label: 'Completed', status: 'DONE' },
  ];

  const activeTimerTask = activeTimer ? taskMap.get(activeTimer.taskId) : undefined;

  return (
    <div className="space-y-4 flex flex-col min-h-[82vh]">
      {/* Header */}
      <div className="shrink-0 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white md:text-3xl">
            Kanban Board
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Drag cards across workflow stages, track WIP limits, and run live timers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeTimer && activeTimerTask && (
            <button
              onClick={async () => {
                stopTaskTimer();
                setActiveTimer(null);
                await loadData();
              }}
              title={`Click to stop timer on #${activeTimerTask.issueNumber || activeTimerTask.id}`}
              className="inline-flex items-center space-x-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300 tabular-nums"
            >
              <span className="h-2 w-2 rounded-full bg-red-600 animate-pulse" />
              <span className="max-w-[140px] truncate">
                #{activeTimerTask.issueNumber || activeTimerTask.id}
              </span>
              <span className="font-mono font-black">{formatDuration(activeTimer.startedAt)}</span>
              <Square size={10} className="fill-current" />
            </button>
          )}

          <button
            onClick={() => openColumnModal('TODO')}
            className="inline-flex items-center space-x-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 whitespace-nowrap"
          >
            <Plus size={14} />
            <span>New Task</span>
          </button>
        </div>
      </div>

      {/* Board Filter Strip */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-100 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="relative flex-1 min-w-[210px] max-w-sm">
          <Search className="absolute top-2.5 left-3 h-3.5 w-3.5 text-gray-400" />
          <input
            type="text"
            placeholder="Filter cards by title, #issue, assignee..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-gray-100 bg-gray-50 py-2 pl-8 pr-3 text-xs font-semibold outline-none focus:border-blue-500 focus:bg-white dark:border-slate-800 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center space-x-1.5 rounded-xl border border-gray-100 bg-gray-50 px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-950">
            <Briefcase size={13} className="text-gray-400" />
            <select
              aria-label="Filter by project"
              value={selectedProjectId}
              onChange={(e) => {
                setSelectedProjectId(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value));
                setSelectedSprintId('ALL');
              }}
              className="bg-transparent text-xs font-bold text-gray-700 outline-none dark:text-slate-300"
            >
              <option value="ALL">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center space-x-1.5 rounded-xl border border-gray-100 bg-gray-50 px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-950">
            <Layers size={13} className="text-gray-400" />
            <select
              aria-label="Filter by milestone"
              value={selectedSprintId}
              onChange={(e) =>
                setSelectedSprintId(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
              }
              className="bg-transparent text-xs font-bold text-gray-700 outline-none dark:text-slate-300"
            >
              <option value="ALL">All Milestones</option>
              {availableSprints.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.name}
                </option>
              ))}
            </select>
          </div>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-xl border border-gray-100 bg-gray-50 px-2.5 py-1.5 text-xs font-bold text-gray-700 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
          >
            <option value="ALL">All Priorities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          <button
            type="button"
            onClick={() => setMyTasksOnly((prev) => !prev)}
            className={`inline-flex items-center space-x-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
              myTasksOnly
                ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
                : 'border-gray-100 bg-gray-50 text-gray-600 hover:bg-gray-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400'
            }`}
          >
            <UserCheck size={13} />
            <span>My Tasks</span>
          </button>

          <button
            type="button"
            onClick={() => setBlockedOnly((prev) => !prev)}
            className={`inline-flex items-center space-x-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
              blockedOnly
                ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'
                : 'border-gray-100 bg-gray-50 text-gray-600 hover:bg-gray-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400'
            }`}
          >
            <ShieldAlert size={13} />
            <span>Blocked</span>
          </button>
        </div>
      </div>

      {/* Board Columns */}
      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center space-y-2 py-20">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <span className="text-xs text-gray-500">Syncing board pipelines...</span>
        </div>
      ) : (
        <div className="flex-1 overflow-x-auto pb-4">
          <div className="flex space-x-4 min-h-[64vh] min-w-[1120px]">
            {columns.map((col) => {
              const colTasks = filteredTasks.filter((t) => t.status === col.status);
              const colPoints = colTasks.reduce((sum, t) => sum + (t.storyPoints ?? 3), 0);
              const colHours = colTasks.reduce((sum, t) => sum + (t.estimatedHours ?? 0), 0);
              const overWip = col.wipLimit !== undefined && colTasks.length > col.wipLimit;
              const isDropTarget = dragOverStatus === col.status;

              return (
                <div
                  key={col.status}
                  onDragOver={(e) => onDragOver(e, col.status)}
                  onDragLeave={() => setDragOverStatus(null)}
                  onDrop={(e) => onDrop(e, col.status)}
                  className={`flex flex-col w-1/5 rounded-2xl p-3 border transition-colors ${
                    isDropTarget
                      ? 'border-blue-400 bg-blue-50/40 dark:border-blue-600 dark:bg-blue-950/20'
                      : 'border-gray-150/60 bg-gray-50 dark:bg-slate-900/50 dark:border-slate-800'
                  }`}
                >
                  {/* Column Header with WIP & Points */}
                  <div className="mb-3 px-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-black text-gray-800 dark:text-slate-200 uppercase tracking-wider">
                          {col.label}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-black tabular-nums ${
                            overWip
                              ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                              : 'bg-gray-200/80 text-gray-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {colTasks.length}
                          {col.wipLimit ? `/${col.wipLimit}` : ''}
                        </span>
                      </div>
                      <button
                        onClick={() => openColumnModal(col.status)}
                        title={`Add task to ${col.label}`}
                        className="p-1 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-white dark:hover:bg-slate-800 dark:hover:text-blue-400 transition-colors"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-bold text-gray-400 dark:text-slate-500 tabular-nums">
                      <span>
                        {colPoints} pts • {colHours}h est
                      </span>
                      {overWip && (
                        <span className="text-red-600 dark:text-red-400 font-extrabold">WIP!</span>
                      )}
                    </div>
                  </div>

                  {/* Column Task List */}
                  <div className="flex-1 overflow-y-auto space-y-3 scrollbar-thin pr-0.5">
                    {colTasks.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-gray-200 dark:border-slate-800 p-5 text-center text-[11px] text-gray-400 dark:text-slate-500">
                        Drop tasks here
                      </div>
                    ) : (
                      colTasks.map((t) => {
                        const doneChecklist = (t.checklist || []).filter((c) => c.done).length;
                        const totalChecklist = (t.checklist || []).length;
                        const unresolvedBlockers = getUnresolvedBlockers(t);
                        const isTimerActive = activeTimer?.taskId === t.id;
                        const overdue = isTaskOverdue(t);

                        return (
                          <div
                            key={t.id}
                            draggable
                            onDragStart={(e) => onDragStart(e, t.id)}
                            onClick={() => setSelectedTaskId(t.id)}
                            className={`rounded-xl border bg-white p-3.5 shadow-xs hover:border-blue-500 hover:shadow-md cursor-grab active:cursor-grabbing dark:bg-slate-900 transition-all ${
                              isTimerActive
                                ? 'border-red-300 ring-1 ring-red-200 dark:border-red-800 dark:ring-red-900/50'
                                : 'border-gray-150 dark:border-slate-800'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex items-center space-x-1">
                                <span
                                  className={`text-[9px] font-black tracking-wider px-1.5 py-0.5 rounded-sm uppercase border ${
                                    t.priority === 'CRITICAL' || t.priority === 'HIGH'
                                      ? 'bg-red-50 text-red-600 border-red-100 dark:bg-red-950/25 dark:text-red-400 dark:border-red-900/50'
                                      : 'bg-gray-50 text-gray-500 border-gray-100 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                                  }`}
                                >
                                  {t.priority}
                                </span>
                                <span className="rounded-sm bg-gray-100 px-1.5 py-0.5 text-[9px] font-bold text-gray-600 dark:bg-slate-800 dark:text-slate-300 tabular-nums">
                                  {t.storyPoints ?? 3}pt
                                </span>
                              </div>
                              <div
                                className="flex items-center space-x-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => handleCloneCard(e, t.id)}
                                  title="Clone card"
                                  className="p-0.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400"
                                >
                                  <Copy size={11} />
                                </button>
                                <span className="text-[10px] font-mono font-bold text-gray-400 dark:text-slate-500 tabular-nums">
                                  #{t.issueNumber || t.id}
                                </span>
                              </div>
                            </div>

                            <h5 className="mt-2 text-xs font-extrabold text-gray-900 dark:text-white line-clamp-2">
                              {t.title}
                            </h5>

                            <div className="mt-1 flex items-center justify-between gap-2 text-[10px]">
                              <span className="font-semibold text-blue-600 dark:text-blue-400 truncate">
                                {t.projectName || 'Independent'}
                              </span>
                              {t.sprintName && (
                                <span className="text-gray-400 dark:text-slate-500 truncate max-w-[90px]">
                                  {t.sprintName}
                                </span>
                              )}
                            </div>

                            {(unresolvedBlockers.length > 0 || overdue) && (
                              <div className="mt-2 flex flex-wrap gap-1">
                                {unresolvedBlockers.length > 0 && (
                                  <span className="inline-flex items-center space-x-1 rounded bg-red-50 px-1.5 py-0.5 text-[9px] font-black text-red-700 dark:bg-red-950/40 dark:text-red-300">
                                    <ShieldAlert size={9} />
                                    <span>Blocked ({unresolvedBlockers.length})</span>
                                  </span>
                                )}
                                {overdue && (
                                  <span className="inline-flex items-center space-x-1 rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-black text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                                    <AlertTriangle size={9} />
                                    <span>Overdue</span>
                                  </span>
                                )}
                              </div>
                            )}

                            {(t.labels || []).length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1">
                                {(t.labels || []).slice(0, 3).map((lbl) => (
                                  <span
                                    key={lbl}
                                    className="rounded bg-purple-50 px-1.5 py-0.5 text-[9px] font-bold text-purple-700 dark:bg-purple-950/30 dark:text-purple-300"
                                  >
                                    {lbl}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div
                              className="mt-3 pt-2.5 border-t border-gray-100 dark:border-slate-800 flex items-center justify-between gap-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex items-center space-x-2 text-[10px] text-gray-400 font-mono">
                                <button
                                  type="button"
                                  onClick={(e) => handleToggleTimer(e, t)}
                                  title={isTimerActive ? 'Stop timer' : 'Start timer'}
                                  className={`inline-flex items-center space-x-1 rounded px-1.5 py-0.5 text-[9px] font-bold tabular-nums ${
                                    isTimerActive
                                      ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                                      : 'bg-gray-100 text-gray-600 hover:text-blue-600 dark:bg-slate-800 dark:text-slate-400'
                                  }`}
                                >
                                  {isTimerActive ? (
                                    <>
                                      <Square size={8} className="fill-current" />
                                      <span>{formatDuration(activeTimer!.startedAt)}</span>
                                    </>
                                  ) : (
                                    <Play size={8} />
                                  )}
                                </button>

                                {totalChecklist > 0 && (
                                  <span className="inline-flex items-center tabular-nums">
                                    <CheckSquare size={10} className="mr-0.5" />
                                    {doneChecklist}/{totalChecklist}
                                  </span>
                                )}

                                <span className="inline-flex items-center tabular-nums">
                                  <Clock size={10} className="mr-0.5" />
                                  {t.actualHours || 0}/{t.estimatedHours || 0}h
                                </span>

                                {t.branchName && (
                                  <span title={t.branchName} className="inline-flex items-center">
                                    <GitBranch size={10} />
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center space-x-1.5">
                                <select
                                  aria-label="Move column"
                                  value={t.status}
                                  onChange={(e) => handleQuickMove(e, t.id)}
                                  className="rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[9px] font-bold text-gray-600 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                >
                                  {columns.map((c) => (
                                    <option key={c.status} value={c.status}>
                                      {c.label}
                                    </option>
                                  ))}
                                </select>
                                <div
                                  title={t.assigneeName || 'Unassigned'}
                                  className="h-5 w-5 rounded-full bg-blue-100 text-blue-600 text-[9px] font-black flex items-center justify-center dark:bg-blue-950 dark:text-blue-400 uppercase shrink-0"
                                >
                                  {t.assigneeName?.charAt(0) || 'U'}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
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
              className="relative w-full max-w-md rounded-2xl border border-gray-150 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                Add Card to {columns.find((c) => c.status === targetColumnStatus)?.label}
              </h3>
              <form onSubmit={handleCreateTask} className="mt-4 space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Task Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g. Build PR diff viewer"
                    className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Description
                  </label>
                  <textarea
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    rows={2}
                    placeholder="Task details..."
                    className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Project
                    </label>
                    <select
                      value={newProjectId}
                      onChange={(e) => {
                        setNewProjectId(e.target.value === '' ? '' : Number(e.target.value));
                        setNewSprintId('');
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
                      value={newSprintId}
                      onChange={(e) =>
                        setNewSprintId(e.target.value === '' ? '' : Number(e.target.value))
                      }
                      disabled={!newProjectId}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none disabled:opacity-50 focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="">No Milestone</option>
                      {modalSprints.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Priority
                    </label>
                    <select
                      value={newPriority}
                      onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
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
                      Type
                    </label>
                    <select
                      value={newTaskType}
                      onChange={(e) => setNewTaskType(e.target.value as TaskType)}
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
                      value={newStoryPoints}
                      onChange={(e) => setNewStoryPoints(Number(e.target.value))}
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
                      value={newEstHours}
                      onChange={(e) => setNewEstHours(e.target.value)}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Assignee
                  </label>
                  <select
                    value={newAssigneeId}
                    onChange={(e) =>
                      setNewAssigneeId(e.target.value === '' ? '' : Number(e.target.value))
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

                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-50 dark:border-slate-800 dark:text-slate-400"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 dark:bg-blue-500"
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
          onUpdate={loadData}
        />
      )}
    </div>
  );
};
export default KanbanBoard;
