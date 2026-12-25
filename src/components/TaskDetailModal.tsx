import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  Plus,
  Sparkles,
  Trash2,
  Send,
  MessageSquare,
  Circle,
  CheckCircle,
  GitBranch,
  GitPullRequest,
  Tag,
  Edit3,
  Check,
  Play,
  Square,
  Clock,
  Copy,
  Link2,
  Paperclip,
  Download,
  History,
  AlertOctagon,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import api from '../services/api';
import {
  ActiveTaskTimer,
  ActivityEntry,
  ChecklistItem,
  Comment,
  Project,
  ProjectFile,
  PullRequest,
  Sprint,
  Task,
  TaskPriority,
  TaskStatus,
  TaskType,
  User,
} from '../types';
import {
  addProjectFileRecord,
  addTaskComment,
  createBranchFromTask,
  deleteProjectFileRecord,
  deleteTaskRecord,
  duplicateTaskRecord,
  getActiveTimer,
  getTaskById,
  listEmployees,
  listProjectFiles,
  listProjects,
  listProjectSprints,
  listTaskActivities,
  listTaskComments,
  listTaskPullRequests,
  listTasks,
  logManualTaskTime,
  startTaskTimer,
  stopTaskTimer,
  toggleTaskDependency,
  updateTaskChecklist,
  updateTaskRecord,
} from '../services/workspaceData';

interface TaskDetailModalProps {
  taskId: number;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: () => void;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  taskId,
  isOpen,
  onClose,
  onUpdate,
}) => {
  const [task, setTask] = useState<Task | null>(null);
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<User[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [taskFiles, setTaskFiles] = useState<ProjectFile[]>([]);
  const [linkedPrs, setLinkedPrs] = useState<PullRequest[]>([]);
  const [taskActivities, setTaskActivities] = useState<ActivityEntry[]>([]);

  // Active sub-tab in left column
  const [bottomTab, setBottomTab] = useState<'comments' | 'timelogs' | 'files' | 'history'>('comments');

  // Inline edit title/desc
  const [editingHeader, setEditingHeader] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [descDraft, setDescDraft] = useState('');

  // Label input
  const [newLabel, setNewLabel] = useState('');

  // Checklist
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [newChecklistItem, setNewChecklistItem] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Time tracking
  const [activeTimer, setActiveTimer] = useState<ActiveTaskTimer | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [manualHours, setManualHours] = useState('1.5');
  const [manualNote, setManualNote] = useState('');

  // Dependency selector
  const [selectedBlockerId, setSelectedBlockerId] = useState<string>('');

  // Confirm delete & attachment input
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadTaskData = useCallback(async () => {
    try {
      setLoading(true);
      const [taskData, tasksList, commentsData, membersData, projData] = await Promise.all([
        getTaskById(taskId),
        listTasks(),
        listTaskComments(taskId),
        listEmployees(),
        listProjects(),
      ]);

      setTask(taskData);
      setAllTasks(tasksList);
      setComments(commentsData);
      setUsers(membersData);
      setProjects(projData);
      setActiveTimer(getActiveTimer());
      setLinkedPrs(listTaskPullRequests(taskId));
      setTaskActivities(listTaskActivities(taskId));

      if (taskData) {
        setTitleDraft(taskData.title);
        setDescDraft(taskData.description || '');
        setChecklist(taskData.checklist || []);
        const spList = await listProjectSprints(taskData.projectId);
        setSprints(spList);
        if (taskData.projectId) {
          setTaskFiles(listProjectFiles(taskData.projectId, taskId));
        } else {
          setTaskFiles([]);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    if (isOpen) {
      loadTaskData();
      setEditingHeader(false);
      setConfirmDelete(false);
    }
  }, [isOpen, loadTaskData]);

  // Stopwatch tick
  useEffect(() => {
    if (!activeTimer || activeTimer.taskId !== taskId) {
      setElapsedSeconds(0);
      return;
    }
    const updateTick = () => {
      setElapsedSeconds(
        Math.max(0, Math.floor((Date.now() - new Date(activeTimer.startedAt).getTime()) / 1000))
      );
    };
    updateTick();
    const id = window.setInterval(updateTick, 1000);
    return () => window.clearInterval(id);
  }, [activeTimer, taskId]);

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const applyTaskPatch = async (patch: Partial<Task>) => {
    if (!task) return;
    const updated = await updateTaskRecord(task.id, patch);
    if (updated) {
      setTask(updated);
      setTaskActivities(listTaskActivities(task.id));
      if (patch.projectId !== undefined) {
        const spList = await listProjectSprints(patch.projectId);
        setSprints(spList);
      }
    }
    onUpdate();
  };

  const handleSaveTitleDesc = async () => {
    if (!task || !titleDraft.trim()) return;
    await applyTaskPatch({
      title: titleDraft.trim(),
      description: descDraft.trim(),
    });
    setEditingHeader(false);
  };

  const handleAddLabel = async () => {
    if (!task || !newLabel.trim()) return;
    const current = task.labels || [];
    if (!current.includes(newLabel.trim())) {
      await applyTaskPatch({ labels: [...current, newLabel.trim()] });
    }
    setNewLabel('');
  };

  const handleRemoveLabel = async (lbl: string) => {
    if (!task) return;
    await applyTaskPatch({
      labels: (task.labels || []).filter((item) => item !== lbl),
    });
  };

  const postComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !task) return;
    const created = await addTaskComment(task.id, newComment.trim());
    setComments([...comments, created]);
    setNewComment('');
    setTaskActivities(listTaskActivities(task.id));
    onUpdate();
  };

  // Timer & Manual Worklogs
  const handleToggleTimer = async () => {
    if (!task) return;
    if (activeTimer?.taskId === task.id) {
      stopTaskTimer(`Live session (${formatDuration(elapsedSeconds)})`);
      await loadTaskData();
      onUpdate();
    } else {
      if (activeTimer) {
        stopTaskTimer('Auto-stopped before switching tasks');
      }
      const started = startTaskTimer(task.id);
      setActiveTimer(started);
      onUpdate();
    }
  };

  const handleLogManualTime = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    const hrs = Number(manualHours);
    if (!hrs || hrs <= 0) return;
    logManualTaskTime(task.id, hrs, manualNote || 'Logged manual work');
    setManualNote('');
    await loadTaskData();
    onUpdate();
  };

  // Dependencies
  const handleAddBlocker = async () => {
    if (!task || !selectedBlockerId) return;
    await toggleTaskDependency(task.id, Number(selectedBlockerId));
    setSelectedBlockerId('');
    await loadTaskData();
    onUpdate();
  };

  const handleRemoveBlocker = async (blockerId: number) => {
    if (!task) return;
    await toggleTaskDependency(task.id, blockerId);
    await loadTaskData();
    onUpdate();
  };

  // Create Git branch from task
  const handleCreateBranch = async () => {
    if (!task) return;
    createBranchFromTask(task.id);
    await loadTaskData();
    onUpdate();
  };

  // Duplicate task
  const handleDuplicateTask = async () => {
    if (!task) return;
    await duplicateTaskRecord(task.id);
    onUpdate();
    onClose();
  };

  // Attachments
  const handleUploadTaskFile = (files: FileList | null) => {
    if (!task || !files || files.length === 0) return;
    const targetProjectId = task.projectId || projects[0]?.id || 1;
    Array.from(files).forEach((f) => {
      const reader = new FileReader();
      reader.onload = () => {
        const sizeLabel =
          f.size > 1024 * 1024
            ? `${(f.size / (1024 * 1024)).toFixed(1)} MB`
            : `${Math.max(1, Math.round(f.size / 1024))} KB`;
        const ext = f.name.split('.').pop()?.toUpperCase() || 'FILE';
        addProjectFileRecord({
          projectId: targetProjectId,
          taskId: task.id,
          name: f.name,
          size: sizeLabel,
          fileType: ext,
          dataUrl: typeof reader.result === 'string' ? reader.result : undefined,
        });
        loadTaskData();
        onUpdate();
      };
      reader.readAsDataURL(f);
    });
  };

  const handleDownloadFile = (file: ProjectFile) => {
    const href =
      file.dataUrl ||
      URL.createObjectURL(
        new Blob([file.content || `Attachment: ${file.name}`], { type: 'text/plain' })
      );
    const a = document.createElement('a');
    a.href = href;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  // Checklist Actions
  const syncChecklist = async (next: ChecklistItem[]) => {
    if (!task) return;
    setChecklist(next);
    await updateTaskChecklist(task.id, next);
    onUpdate();
  };

  const toggleChecklistItem = async (id: number) => {
    const next = checklist.map((item) =>
      item.id === id ? { ...item, done: !item.done } : item
    );
    await syncChecklist(next);
  };

  const addChecklistItem = async () => {
    if (!newChecklistItem.trim()) return;
    const next = [
      ...checklist,
      { id: Date.now(), title: newChecklistItem.trim(), done: false },
    ];
    setNewChecklistItem('');
    await syncChecklist(next);
  };

  const deleteChecklistItem = async (id: number) => {
    const next = checklist.filter((item) => item.id !== id);
    await syncChecklist(next);
  };

  const handleAiSuggestChecklist = async () => {
    if (!task) return;
    try {
      setAiLoading(true);
      setAiError(null);
      const response = await api.post('/ai/chat', {
        userQuery: `Generate a list of 4 concrete development subtasks/checklist items for the task: "${task.title}". Avoid descriptions. Return ONLY a bullet list of subtasks.`,
        projectId: task.projectId,
        context: {
          projectId: task.projectId,
          projectName: task.projectName || 'TaskFlow Workspace',
          projectDescription: task.description || '',
        },
      });

      const text = response.data?.answer || response.data?.response || '';
      const lines = text
        .split('\n')
        .map((l: string) => l.replace(/^[-*•]\s*/, '').replace(/^\d+\.\s*/, '').trim())
        .filter((l: string) => l.length > 0 && l.length < 100)
        .slice(0, 5);

      if (lines.length > 0) {
        const newItems = lines.map((title: string, idx: number) => ({
          id: Date.now() + idx,
          title,
          done: false,
        }));
        await syncChecklist([...checklist, ...newItems]);
      } else {
        setAiError('No subtasks could be parsed from AI response.');
      }
    } catch (err: any) {
      setAiError(
        err?.response?.data?.message || err?.message || 'Unable to generate AI subtasks.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleDeleteTask = async () => {
    if (!task) return;
    await deleteTaskRecord(task.id);
    onUpdate();
    onClose();
  };

  const completedCount = checklist.filter((c) => c.done).length;
  const progressPercent =
    checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;

  const blockerTasks = (task?.blockedByTaskIds || [])
    .map((id) => allTasks.find((t) => t.id === id))
    .filter((t): t is Task => Boolean(t));

  const availableBlockers = allTasks.filter(
    (t) => t.id !== task?.id && !(task?.blockedByTaskIds || []).includes(t.id)
  );

  const isTimerRunningForThis = activeTimer?.taskId === taskId;

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8">
        <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />

        <motion.div
          initial={{ scale: 0.98, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.98, opacity: 0, y: 15 }}
          transition={{ duration: 0.2 }}
          className="relative flex h-full max-h-[90vh] w-full max-w-5xl flex-col rounded-3xl border border-gray-150 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 overflow-hidden"
        >
          {/* Header */}
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-gray-100 px-6 dark:border-slate-800 gap-3">
            <div className="flex items-center space-x-2.5 min-w-0">
              <span className="text-[11px] font-black uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-1 rounded-md dark:bg-blue-950/40 dark:text-blue-400 font-mono shrink-0">
                #{task?.issueNumber || task?.id || taskId}
              </span>
              <span className="text-xs text-gray-500 dark:text-slate-400 font-semibold truncate">
                • {task?.projectName || 'Independent'}
              </span>
              {task?.taskType && (
                <span className="rounded bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase text-gray-600 dark:bg-slate-800 dark:text-slate-300 shrink-0">
                  {task.taskType}
                </span>
              )}
            </div>

            <div className="flex items-center space-x-2 shrink-0">
              {task && (
                <button
                  onClick={handleToggleTimer}
                  className={`inline-flex items-center space-x-1.5 rounded-xl px-3 py-1.5 text-xs font-bold tabular-nums transition-colors ${
                    isTimerRunningForThis
                      ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                  }`}
                >
                  {isTimerRunningForThis ? <Square size={12} /> : <Play size={12} />}
                  <span>
                    {isTimerRunningForThis
                      ? `Stop (${formatDuration(elapsedSeconds)})`
                      : 'Start Timer'}
                  </span>
                </button>
              )}

              {task && (
                <button
                  onClick={handleDuplicateTask}
                  title="Clone / Duplicate Task"
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-gray-400 hover:bg-gray-100 hover:text-blue-600 dark:hover:bg-slate-800 transition-colors"
                >
                  <Copy size={15} />
                </button>
              )}

              {task && !confirmDelete && (
                <button
                  onClick={() => setConfirmDelete(true)}
                  title="Delete issue"
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-slate-800 dark:hover:text-red-400 transition-colors"
                >
                  <Trash2 size={15} />
                </button>
              )}
              {confirmDelete && (
                <div className="flex items-center space-x-1.5 mr-1">
                  <button
                    onClick={handleDeleteTask}
                    className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700"
                  >
                    Confirm Delete
                  </button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg border border-gray-200 px-2 py-1 text-[11px] font-bold text-gray-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                </div>
              )}
              <button
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-gray-400 hover:bg-gray-50 hover:text-gray-900 dark:hover:bg-slate-800 dark:hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Core Content */}
          <div className="flex-1 overflow-y-auto p-6 md:p-8 scrollbar-thin">
            {loading ? (
              <div className="flex flex-col items-center justify-center h-48 space-y-2">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
                <span className="text-xs text-gray-400">Loading details...</span>
              </div>
            ) : !task ? (
              <div className="text-center text-xs text-red-500">Task no longer exists.</div>
            ) : (
              <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
                {/* Left Column */}
                <div className="md:col-span-2 space-y-6">
                  {/* Title & Description */}
                  <div className="space-y-2">
                    {editingHeader ? (
                      <div className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50/20 p-4 dark:border-blue-900 dark:bg-slate-950/30">
                        <input
                          type="text"
                          value={titleDraft}
                          onChange={(e) => setTitleDraft(e.target.value)}
                          className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-bold text-gray-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <textarea
                          value={descDraft}
                          onChange={(e) => setDescDraft(e.target.value)}
                          rows={3}
                          placeholder="Add issue description..."
                          className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        />
                        <div className="flex justify-end space-x-2">
                          <button
                            onClick={() => setEditingHeader(false)}
                            className="rounded-lg border border-gray-200 px-3 py-1 text-xs font-bold text-gray-600 dark:border-slate-700 dark:text-slate-300"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={handleSaveTitleDesc}
                            className="inline-flex items-center space-x-1 rounded-lg bg-blue-600 px-3 py-1 text-xs font-bold text-white hover:bg-blue-700"
                          >
                            <Check size={12} />
                            <span>Save</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="group flex items-start justify-between gap-2">
                        <div className="space-y-2">
                          <h2 className="text-xl font-black tracking-tight text-gray-900 dark:text-white md:text-2xl">
                            {task.title}
                          </h2>
                          <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed font-medium">
                            {task.description || (
                              <span className="italic text-gray-400">No description provided.</span>
                            )}
                          </p>
                        </div>
                        <button
                          onClick={() => setEditingHeader(true)}
                          className="shrink-0 rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-blue-600 dark:hover:bg-slate-800"
                          title="Edit title and description"
                        >
                          <Edit3 size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Labels */}
                  <div className="flex flex-wrap items-center gap-2">
                    {(task.labels || []).map((lbl) => (
                      <span
                        key={lbl}
                        className="inline-flex items-center space-x-1 rounded-md border border-purple-200 bg-purple-50 px-2 py-0.5 text-[11px] font-bold text-purple-700 dark:border-purple-800 dark:bg-purple-950/30 dark:text-purple-300"
                      >
                        <Tag size={10} />
                        <span>{lbl}</span>
                        <button onClick={() => handleRemoveLabel(lbl)} className="ml-0.5 hover:text-red-500">
                          ×
                        </button>
                      </span>
                    ))}
                    <div className="inline-flex items-center space-x-1">
                      <input
                        type="text"
                        value={newLabel}
                        onChange={(e) => setNewLabel(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddLabel())}
                        placeholder="+ add label"
                        className="w-24 rounded-md border border-dashed border-gray-300 bg-transparent px-2 py-0.5 text-[11px] text-gray-700 outline-none focus:border-blue-500 dark:border-slate-700 dark:text-slate-300"
                      />
                      {newLabel.trim() && (
                        <button
                          onClick={handleAddLabel}
                          className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white"
                        >
                          Add
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Git Branch & Linked Pull Requests Banner */}
                  {(task.projectId || linkedPrs.length > 0) && (
                    <div className="rounded-2xl border border-gray-100 bg-gray-50/40 p-4 dark:border-slate-800 dark:bg-slate-950/20 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center space-x-2 text-xs">
                          <GitBranch size={14} className="text-blue-600 dark:text-blue-400" />
                          <span className="font-bold text-gray-700 dark:text-slate-200">Development Branch:</span>
                          {task.branchName ? (
                            <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                              {task.branchName}
                            </span>
                          ) : (
                            <span className="text-gray-400 italic">None linked</span>
                          )}
                        </div>
                        {task.projectId && !task.branchName && (
                          <button
                            onClick={handleCreateBranch}
                            className="inline-flex items-center space-x-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-bold text-blue-600 hover:bg-blue-50 dark:border-blue-900 dark:bg-slate-900 dark:text-blue-400"
                          >
                            <GitBranch size={11} />
                            <span>Create Branch from Issue</span>
                          </button>
                        )}
                      </div>

                      {linkedPrs.length > 0 && (
                        <div className="pt-2 border-t border-gray-100 dark:border-slate-800 flex flex-wrap gap-2">
                          {linkedPrs.map((pr) => (
                            <span
                              key={pr.id}
                              className="inline-flex items-center space-x-1.5 rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-[11px] font-bold text-purple-700 dark:border-purple-900 dark:bg-purple-950/30 dark:text-purple-300"
                            >
                              <GitPullRequest size={12} />
                              <span>PR #{pr.number}: {pr.title}</span>
                              <span className="rounded bg-white/70 px-1 text-[9px] uppercase dark:bg-slate-900">
                                {pr.status}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Dependencies / Blockers */}
                  <div className="rounded-2xl border border-gray-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-wider flex items-center">
                        <Link2 size={13} className="mr-1.5 text-amber-500" />
                        Dependencies / Blocked By
                      </h4>
                      <span className="text-[10px] font-bold text-gray-400 tabular-nums">
                        {blockerTasks.filter((b) => b.status !== 'DONE').length} active blocker(s)
                      </span>
                    </div>

                    {blockerTasks.length > 0 && (
                      <div className="space-y-1.5">
                        {blockerTasks.map((b) => (
                          <div
                            key={b.id}
                            className="flex items-center justify-between rounded-xl border border-gray-100 bg-gray-50/50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/40"
                          >
                            <div className="flex items-center space-x-2 min-w-0">
                              <AlertOctagon
                                size={13}
                                className={b.status === 'DONE' ? 'text-emerald-500' : 'text-amber-500'}
                              />
                              <span className="font-mono text-[11px] text-gray-400">#{b.issueNumber || b.id}</span>
                              <span className={`font-bold truncate ${b.status === 'DONE' ? 'line-through text-gray-400' : 'text-gray-800 dark:text-slate-200'}`}>
                                {b.title}
                              </span>
                            </div>
                            <div className="flex items-center space-x-2 shrink-0">
                              <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[9px] font-black uppercase dark:bg-slate-800 dark:text-slate-300">
                                {b.status}
                              </span>
                              <button
                                onClick={() => handleRemoveBlocker(b.id)}
                                className="text-gray-400 hover:text-red-500 text-xs font-bold"
                              >
                                ×
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex space-x-2">
                      <select
                        value={selectedBlockerId}
                        onChange={(e) => setSelectedBlockerId(e.target.value)}
                        className="flex-1 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-700 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
                      >
                        <option value="">Select blocking task...</option>
                        {availableBlockers.map((t) => (
                          <option key={t.id} value={t.id}>
                            #{t.issueNumber || t.id} — {t.title} ({t.status})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleAddBlocker}
                        disabled={!selectedBlockerId}
                        className="rounded-xl border border-gray-200 px-3 py-1.5 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
                      >
                        Link Blocker
                      </button>
                    </div>
                  </div>

                  {/* Checklist Subtasks */}
                  <div className="rounded-2xl border border-gray-100 bg-gray-50/40 p-5 dark:border-slate-800 dark:bg-slate-950/20">
                    <div className="flex items-center justify-between mb-3">
                      <div className="space-y-0.5">
                        <h4 className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-wider">
                          Subtask Checklist
                        </h4>
                        <p className="text-[10px] text-gray-500 font-semibold tabular-nums">
                          {completedCount} of {checklist.length} items finished ({progressPercent}%)
                        </p>
                      </div>

                      <button
                        onClick={handleAiSuggestChecklist}
                        disabled={aiLoading}
                        className="inline-flex items-center space-x-1.5 rounded-lg border border-blue-100 bg-white px-2.5 py-1 text-[10px] font-bold text-blue-600 shadow-xs hover:bg-gray-50 disabled:opacity-50 dark:border-blue-900 dark:bg-slate-900 dark:text-blue-400 dark:hover:bg-slate-800"
                      >
                        <Sparkles size={11} className={aiLoading ? 'animate-pulse' : ''} />
                        <span>{aiLoading ? 'Generating...' : 'AI Subtasks'}</span>
                      </button>
                    </div>

                    <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden dark:bg-slate-800 mb-4">
                      <div
                        className="bg-blue-600 h-2 rounded-full dark:bg-blue-500 transition-all duration-300"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>

                    {aiError && (
                      <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
                        {aiError}
                      </div>
                    )}

                    <div className="space-y-2.5">
                      {checklist.map((item) => (
                        <div key={item.id} className="flex items-center justify-between group">
                          <button
                            onClick={() => toggleChecklistItem(item.id)}
                            className="flex items-center space-x-2.5 text-left text-xs text-gray-700 dark:text-slate-200"
                          >
                            {item.done ? (
                              <CheckCircle size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
                            ) : (
                              <Circle size={15} className="text-gray-300 dark:text-slate-600 shrink-0" />
                            )}
                            <span className={item.done ? 'line-through text-gray-400 dark:text-slate-500' : ''}>
                              {item.title}
                            </span>
                          </button>

                          <button
                            onClick={() => deleteChecklistItem(item.id)}
                            className="opacity-0 group-hover:opacity-100 h-6 w-6 flex items-center justify-center text-gray-400 hover:text-red-500 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 transition-all"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 flex space-x-2">
                      <input
                        type="text"
                        placeholder="Add subtask item..."
                        value={newChecklistItem}
                        onChange={(e) => setNewChecklistItem(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addChecklistItem())}
                        className="flex-1 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={addChecklistItem}
                        className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  {/* Multi-Tab Activity Workspace: Comments / Time Logs / Attachments / Audit History */}
                  <div className="rounded-2xl border border-gray-100 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4">
                    <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 pb-3 dark:border-slate-800">
                      <button
                        onClick={() => setBottomTab('comments')}
                        className={`inline-flex items-center space-x-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                          bottomTab === 'comments'
                            ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400'
                            : 'text-gray-500 hover:text-gray-900 dark:text-slate-400'
                        }`}
                      >
                        <MessageSquare size={13} />
                        <span>Discussion ({comments.length})</span>
                      </button>
                      <button
                        onClick={() => setBottomTab('timelogs')}
                        className={`inline-flex items-center space-x-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                          bottomTab === 'timelogs'
                            ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400'
                            : 'text-gray-500 hover:text-gray-900 dark:text-slate-400'
                        }`}
                      >
                        <Clock size={13} />
                        <span>Time Logs ({(task.timeLogs || []).length})</span>
                      </button>
                      <button
                        onClick={() => setBottomTab('files')}
                        className={`inline-flex items-center space-x-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                          bottomTab === 'files'
                            ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400'
                            : 'text-gray-500 hover:text-gray-900 dark:text-slate-400'
                        }`}
                      >
                        <Paperclip size={13} />
                        <span>Attachments ({taskFiles.length})</span>
                      </button>
                      <button
                        onClick={() => setBottomTab('history')}
                        className={`inline-flex items-center space-x-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                          bottomTab === 'history'
                            ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400'
                            : 'text-gray-500 hover:text-gray-900 dark:text-slate-400'
                        }`}
                      >
                        <History size={13} />
                        <span>Audit History ({taskActivities.length})</span>
                      </button>
                    </div>

                    {bottomTab === 'comments' && (
                      <div className="space-y-4">
                        <form onSubmit={postComment} className="flex space-x-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-600 dark:bg-blue-900/40 dark:text-blue-400 text-xs">
                            U
                          </div>
                          <div className="flex-1 flex rounded-xl border border-gray-200 bg-white overflow-hidden focus-within:border-blue-500 dark:border-slate-800 dark:bg-slate-950">
                            <input
                              type="text"
                              placeholder="Leave a comment or code review note..."
                              value={newComment}
                              onChange={(e) => setNewComment(e.target.value)}
                              className="flex-1 border-none bg-transparent px-3 py-2 text-xs outline-none text-gray-800 dark:text-white"
                            />
                            <button
                              type="submit"
                              className="px-3 text-blue-600 hover:text-blue-700 dark:text-blue-400"
                            >
                              <Send size={14} />
                            </button>
                          </div>
                        </form>

                        <div className="space-y-3">
                          {comments.length === 0 ? (
                            <p className="text-[11px] text-gray-400 italic">No comments yet. Start the discussion!</p>
                          ) : (
                            comments.map((comment) => (
                              <div key={comment.id} className="flex items-start space-x-3">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 font-bold text-gray-600 dark:bg-slate-800 dark:text-slate-300 text-xs">
                                  {comment.userName?.charAt(0) || 'U'}
                                </div>
                                <div className="flex-1 rounded-2xl bg-gray-50/70 p-3.5 dark:bg-slate-850/50 border border-gray-100 dark:border-slate-800/60">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-black text-gray-800 dark:text-white">
                                      {comment.userName}
                                    </span>
                                    <span className="text-[9px] text-gray-400 font-mono">
                                      {new Date(comment.createdAt).toLocaleDateString([], {
                                        month: 'short',
                                        day: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-xs text-gray-600 dark:text-slate-300 leading-normal">
                                    {comment.content}
                                  </p>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}

                    {bottomTab === 'timelogs' && (
                      <div className="space-y-4">
                        <form onSubmit={handleLogManualTime} className="flex flex-wrap gap-2 items-end">
                          <div className="w-24">
                            <label className="block text-[10px] font-bold text-gray-400 uppercase">Hours</label>
                            <input
                              type="number"
                              step="0.25"
                              min="0.1"
                              required
                              value={manualHours}
                              onChange={(e) => setManualHours(e.target.value)}
                              className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-xs font-mono font-bold text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                            />
                          </div>
                          <div className="flex-1 min-w-[160px]">
                            <label className="block text-[10px] font-bold text-gray-400 uppercase">Work Note</label>
                            <input
                              type="text"
                              value={manualNote}
                              onChange={(e) => setManualNote(e.target.value)}
                              placeholder="What was completed?"
                              className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                            />
                          </div>
                          <button
                            type="submit"
                            className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
                          >
                            Log Time
                          </button>
                        </form>

                        <div className="space-y-2">
                          {(task.timeLogs || []).length === 0 ? (
                            <p className="text-xs text-gray-400 italic">No worklogs recorded yet.</p>
                          ) : (
                            (task.timeLogs || []).map((entry) => (
                              <div
                                key={entry.id}
                                className="flex items-center justify-between rounded-xl border border-gray-100 bg-gray-50/50 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/40"
                              >
                                <div>
                                  <p className="font-bold text-gray-800 dark:text-slate-200">{entry.note}</p>
                                  <span className="text-[10px] text-gray-400">
                                    {entry.actor} •{' '}
                                    {new Date(entry.createdAt).toLocaleString([], {
                                      month: 'short',
                                      day: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                </div>
                                <span className="rounded-lg bg-blue-50 px-2.5 py-1 font-mono text-xs font-black text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 tabular-nums">
                                  +{entry.hours}h
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}

                    {bottomTab === 'files' && (
                      <div className="space-y-4">
                        <input
                          ref={fileInputRef}
                          type="file"
                          multiple
                          className="hidden"
                          onChange={(e) => handleUploadTaskFile(e.target.files)}
                        />
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-gray-500 dark:text-slate-400">
                            Attach screenshots, specs, or logs directly to this task.
                          </span>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center space-x-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                          >
                            <Plus size={12} />
                            <span>Attach File</span>
                          </button>
                        </div>

                        {taskFiles.length === 0 ? (
                          <p className="text-xs text-gray-400 italic">No files attached to this issue.</p>
                        ) : (
                          <div className="space-y-2">
                            {taskFiles.map((f) => (
                              <div
                                key={f.id}
                                className="flex items-center justify-between rounded-xl border border-gray-100 p-3 text-xs dark:border-slate-800"
                              >
                                <div className="min-w-0">
                                  <p className="font-bold text-gray-800 dark:text-slate-200 truncate">{f.name}</p>
                                  <span className="text-[10px] text-gray-400">
                                    {f.size} • {f.fileType} • {f.uploader}
                                  </span>
                                </div>
                                <div className="flex items-center space-x-1.5 shrink-0">
                                  <button
                                    onClick={() => handleDownloadFile(f)}
                                    className="p-1.5 rounded-lg text-gray-500 hover:text-blue-600"
                                  >
                                    <Download size={14} />
                                  </button>
                                  <button
                                    onClick={() => {
                                      deleteProjectFileRecord(f.id);
                                      loadTaskData();
                                      onUpdate();
                                    }}
                                    className="p-1.5 rounded-lg text-gray-400 hover:text-red-500"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {bottomTab === 'history' && (
                      <div className="space-y-2.5 max-h-60 overflow-y-auto">
                        {taskActivities.length === 0 ? (
                          <p className="text-xs text-gray-400 italic">No audit events logged yet.</p>
                        ) : (
                          taskActivities.map((act) => (
                            <div
                              key={act.id}
                              className="border-l-2 border-blue-500/40 pl-3 py-1 text-xs"
                            >
                              <p className="font-semibold text-gray-800 dark:text-slate-200">
                                <span className="font-bold">{act.actor}</span> {act.action}{' '}
                                <span className="font-bold text-blue-600 dark:text-blue-400">{act.target}</span>
                              </p>
                              <span className="text-[10px] font-mono text-gray-400">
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
                    )}
                  </div>
                </div>

                {/* Right Column Properties */}
                <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800/80 dark:bg-slate-900/60 space-y-4 h-fit">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider dark:text-slate-500">
                      Status
                    </label>
                    <select
                      value={task.status}
                      onChange={(e) => applyTaskPatch({ status: e.target.value as TaskStatus })}
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs font-bold text-gray-800 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="BACKLOG">Backlog</option>
                      <option value="TODO">To Do</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="REVIEW">In Review</option>
                      <option value="DONE">Completed</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider dark:text-slate-500">
                        Priority
                      </label>
                      <select
                        value={task.priority}
                        onChange={(e) => applyTaskPatch({ priority: e.target.value as TaskPriority })}
                        className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-2.5 py-2 text-xs font-bold text-gray-800 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                      >
                        <option value="LOW">Low</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HIGH">High</option>
                        <option value="CRITICAL">Critical</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider dark:text-slate-500">
                        Type
                      </label>
                      <select
                        value={task.taskType || 'ISSUE'}
                        onChange={(e) => applyTaskPatch({ taskType: e.target.value as TaskType })}
                        className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-2.5 py-2 text-xs font-bold text-gray-800 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                      >
                        <option value="ISSUE">Issue</option>
                        <option value="BUG">Bug</option>
                        <option value="FEATURE">Feature</option>
                        <option value="TASK">Task</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider dark:text-slate-500">
                      Project
                    </label>
                    <select
                      value={task.projectId || ''}
                      onChange={(e) =>
                        applyTaskPatch({
                          projectId: e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs font-bold text-gray-800 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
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
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider dark:text-slate-500">
                      Milestone / Sprint
                    </label>
                    <select
                      value={task.sprintId || ''}
                      onChange={(e) =>
                        applyTaskPatch({
                          sprintId: e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs font-bold text-gray-800 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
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
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider dark:text-slate-500">
                      Assignee
                    </label>
                    <select
                      value={task.assigneeId || ''}
                      onChange={(e) =>
                        applyTaskPatch({
                          assigneeId: e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs font-bold text-gray-800 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="">Unassigned</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.firstName} {u.lastName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider dark:text-slate-500">
                        Due Date
                      </label>
                      <input
                        type="date"
                        value={task.dueDate || ''}
                        onChange={(e) => applyTaskPatch({ dueDate: e.target.value || undefined })}
                        className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-2.5 py-2 text-xs font-bold text-gray-800 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider dark:text-slate-500">
                        Story Points
                      </label>
                      <select
                        value={task.storyPoints ?? 3}
                        onChange={(e) => applyTaskPatch({ storyPoints: Number(e.target.value) })}
                        className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-2.5 py-2 text-xs font-bold text-gray-800 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white tabular-nums"
                      >
                        {[1, 2, 3, 5, 8, 13].map((pts) => (
                          <option key={pts} value={pts}>
                            {pts} pts
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider dark:text-slate-500">
                      Git Branch
                    </label>
                    <div className="mt-1 flex items-center rounded-xl border border-gray-150 bg-white px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-950">
                      <GitBranch size={12} className="text-gray-400 mr-1.5 shrink-0" />
                      <input
                        type="text"
                        value={task.branchName || ''}
                        onChange={(e) => applyTaskPatch({ branchName: e.target.value })}
                        placeholder="feat/branch-name"
                        className="w-full bg-transparent font-mono text-xs text-gray-800 outline-none dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-gray-150 dark:border-slate-800">
                    <div>
                      <span className="block text-[9px] font-bold text-gray-400 uppercase tracking-wider">Est. Hours</span>
                      <input
                        type="number"
                        min="0"
                        value={task.estimatedHours ?? 0}
                        onChange={(e) => applyTaskPatch({ estimatedHours: Number(e.target.value) })}
                        className="mt-1 w-full rounded-lg border border-gray-150 bg-white px-2 py-1 text-xs font-black tabular-nums dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                    <div>
                      <span className="block text-[9px] font-bold text-gray-400 uppercase tracking-wider">Logged Hours</span>
                      <input
                        type="number"
                        min="0"
                        step="0.25"
                        value={task.actualHours ?? 0}
                        onChange={(e) => applyTaskPatch({ actualHours: Number(e.target.value) })}
                        className="mt-1 w-full rounded-lg border border-gray-150 bg-white px-2 py-1 text-xs font-black text-blue-600 dark:text-blue-400 tabular-nums dark:border-slate-800 dark:bg-slate-950"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
export default TaskDetailModal;
