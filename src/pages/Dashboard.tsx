import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { RootState } from '../store';
import {
  Briefcase,
  ListTodo,
  Users,
  Sparkles,
  AlertTriangle,
  Plus,
  TrendingUp,
  ArrowRight,
  CheckCircle,
  GitPullRequest,
  GitCommit,
  FolderGit2,
  Star,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
} from 'recharts';
import {
  ActivityEntry,
  Project,
  ProjectStatus,
  PullRequest,
  Task,
  TaskPriority,
  TaskType,
  User,
} from '../types';
import {
  createProjectRecord,
  createTaskRecord,
  listActivities,
  listEmployees,
  listProjects,
  listTasks,
  readStore,
} from '../services/workspaceData';

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useSelector((state: RootState) => state.auth);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [pullRequests, setPullRequests] = useState<PullRequest[]>([]);
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);

  // Quick Action Modal states
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showProjectModal, setShowProjectModal] = useState(false);

  // Form states: Project
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');
  const [newProjectObjectives, setNewProjectObjectives] = useState('');
  const [newProjectCategory, setNewProjectCategory] = useState('Software');
  const [newProjectVisibility, setNewProjectVisibility] = useState<'PRIVATE' | 'PUBLIC'>('PRIVATE');
  const [newProjectStatus, setNewProjectStatus] = useState<ProjectStatus>('ACTIVE');
  const [newProjectPriority, setNewProjectPriority] = useState<TaskPriority>('HIGH');

  // Form states: Task
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskProjId, setNewTaskProjId] = useState<number | ''>('');
  const [newTaskAssigneeId, setNewTaskAssigneeId] = useState<number | ''>('');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('MEDIUM');
  const [newTaskType, setNewTaskType] = useState<TaskType>('ISSUE');
  const [newTaskLabels, setNewTaskLabels] = useState('enhancement');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');

  const loadDashboardData = useCallback(async () => {
    try {
      const [projData, taskData, empData] = await Promise.all([
        listProjects(),
        listTasks(),
        listEmployees(),
      ]);
      const storeSnapshot = readStore();
      setProjects(projData);
      setTasks(taskData);
      setEmployees(empData);
      setPullRequests(storeSnapshot.pullRequests);
      setActivities(listActivities());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
    const handleSync = () => loadDashboardData();
    window.addEventListener('taskflow:workspace-updated', handleSync);
    return () => window.removeEventListener('taskflow:workspace-updated', handleSync);
  }, [loadDashboardData]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    await createProjectRecord({
      name: newProjectName,
      description: newProjectDesc,
      objectives: newProjectObjectives,
      category: newProjectCategory,
      visibility: newProjectVisibility,
      status: newProjectStatus,
      priority: newProjectPriority,
      startDate: new Date().toISOString().split('T')[0],
    });
    setShowProjectModal(false);
    setNewProjectName('');
    setNewProjectDesc('');
    setNewProjectObjectives('');
    await loadDashboardData();
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const labels = newTaskLabels
      .split(',')
      .map((l) => l.trim())
      .filter(Boolean);
    await createTaskRecord({
      title: newTaskTitle,
      description: newTaskDesc,
      projectId: newTaskProjId ? Number(newTaskProjId) : undefined,
      assigneeId: newTaskAssigneeId ? Number(newTaskAssigneeId) : undefined,
      priority: newTaskPriority,
      taskType: newTaskType,
      labels,
      dueDate: newTaskDueDate || undefined,
      status: 'TODO',
    });
    setShowTaskModal(false);
    setNewTaskTitle('');
    setNewTaskDesc('');
    setNewTaskProjId('');
    setNewTaskAssigneeId('');
    setNewTaskDueDate('');
    await loadDashboardData();
  };

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

  // Dynamic Chart Data derived from actual projects & tasks
  const taskPipelineData = useMemo(() => {
    const columns = [
      { key: 'BACKLOG', label: 'Backlog' },
      { key: 'TODO', label: 'To Do' },
      { key: 'IN_PROGRESS', label: 'In Progress' },
      { key: 'REVIEW', label: 'Review' },
      { key: 'DONE', label: 'Done' },
    ];
    return columns.map((c) => {
      const colTasks = tasks.filter((t) => t.status === c.key);
      return {
        stage: c.label,
        count: colTasks.length,
        hours: colTasks.reduce((sum, t) => sum + (t.estimatedHours || 4), 0),
      };
    });
  }, [tasks]);

  const projectStatusData = useMemo(() => {
    const statuses = projects.reduce((acc: Record<string, number>, p) => {
      const statusKey = p.status || 'ACTIVE';
      acc[statusKey] = (acc[statusKey] || 0) + 1;
      return acc;
    }, {});
    return Object.entries(statuses).map(([name, value], index) => ({
      name,
      value,
      fill: COLORS[index % COLORS.length],
    }));
  }, [projects]);

  const openPrCount = pullRequests.filter((pr) => pr.status === 'OPEN').length;
  const overdueCount = tasks.filter(
    (t) => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'DONE'
  ).length;
  const activeTaskCount = tasks.filter((t) => t.status !== 'DONE').length;
  const doneTaskCount = tasks.filter((t) => t.status === 'DONE').length;

  const stats = [
    {
      label: 'Repositories / Projects',
      value: projects.length,
      icon: Briefcase,
      color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/30 dark:text-blue-400',
    },
    {
      label: 'Open Issues & Tasks',
      value: activeTaskCount,
      icon: ListTodo,
      color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-400',
    },
    {
      label: 'Open Pull Requests',
      value: openPrCount,
      icon: GitPullRequest,
      color: 'text-purple-600 bg-purple-50 dark:bg-purple-950/30 dark:text-purple-400',
    },
    {
      label: 'Team Contributors',
      value: employees.length,
      icon: Users,
      color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 dark:text-emerald-400',
    },
  ];

  const completionPct =
    tasks.length > 0 ? Math.round((doneTaskCount / tasks.length) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white md:text-3xl">
            Welcome back, {user?.firstName || 'User'}
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Organization Workspace: <span className="font-semibold text-gray-700 dark:text-slate-300">Acme Inc.</span> • Role:{' '}
            <span className="font-mono text-xs text-blue-600 dark:text-blue-400 uppercase">
              {user?.role?.replace('ROLE_', '') || 'ADMIN'}
            </span>
          </p>
        </div>

        {/* Quick Actions Bar */}
        <div className="flex items-center space-x-3 shrink-0">
          <button
            onClick={() => setShowProjectModal(true)}
            className="inline-flex items-center space-x-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-bold text-gray-700 shadow-xs hover:bg-gray-50 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus size={15} />
            <span>New Project</span>
          </button>
          <button
            onClick={() => setShowTaskModal(true)}
            className="inline-flex items-center space-x-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 focus:outline-none dark:bg-blue-500 dark:hover:bg-blue-600 whitespace-nowrap"
          >
            <Plus size={15} />
            <span>New Issue / Task</span>
          </button>
        </div>
      </div>

      {/* Statistics Blocks */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.04 }}
              className="flex items-center justify-between rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800/80 dark:bg-slate-900"
            >
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
                  {stat.label}
                </span>
                <p className="text-3xl font-black leading-none tracking-tight tabular-nums text-gray-900 dark:text-white">
                  {stat.value}
                </p>
              </div>
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${stat.color}`}>
                <Icon size={22} />
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Main Grid Content */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Live Issue Pipeline Distribution */}
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800/80 dark:bg-slate-900 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
                Workspace Pipeline Breakdown
              </h3>
              <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {doneTaskCount} of {tasks.length} tasks closed ({completionPct}% completion) • {overdueCount} overdue
              </p>
            </div>
            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-md dark:bg-emerald-950/30 dark:text-emerald-400 flex items-center tabular-nums">
              <TrendingUp size={12} className="mr-1" /> Live Sync
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={taskPipelineData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:stroke-slate-800/50" />
                <XAxis dataKey="stage" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip cursor={{ fill: 'rgba(59, 130, 246, 0.04)' }} />
                <Bar dataKey="count" name="Tasks" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={22} />
                <Bar dataKey="hours" name="Est. Hours" fill="#e2e8f0" radius={[4, 4, 0, 0]} barSize={22} className="dark:fill-slate-800" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* AI Insights & Health Summary */}
        <div className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/60 to-indigo-50/20 p-5 shadow-xs dark:border-blue-950/30 dark:from-slate-900 dark:to-indigo-950/20 flex flex-col justify-between">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md dark:bg-blue-500 shadow-blue-500/20">
              <Sparkles size={18} />
            </div>
            <h3 className="mt-4 text-sm font-extrabold text-gray-900 dark:text-white">Workspace Delivery Summary</h3>
            <div className="mt-4 space-y-3">
              <div className="flex items-start space-x-2.5 rounded-xl bg-amber-500/10 p-3 text-amber-800 dark:text-amber-300 border border-amber-500/15">
                <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                <div className="text-[11px] font-semibold leading-relaxed">
                  {overdueCount > 0
                    ? `${overdueCount} open issue${overdueCount > 1 ? 's have' : ' has'} passed target due dates. Review on Tasks or Calendar.`
                    : `${tasks.filter((t) => t.priority === 'CRITICAL' && t.status !== 'DONE').length} critical-priority issues currently queued across active repositories.`}
                </div>
              </div>
              <div className="flex items-start space-x-2.5 rounded-xl bg-blue-500/10 p-3 text-blue-800 dark:text-blue-300 border border-blue-500/15">
                <CheckCircle size={15} className="shrink-0 mt-0.5" />
                <div className="text-[11px] font-semibold leading-relaxed">
                  {openPrCount} open Pull Request{openPrCount !== 1 ? 's' : ''} awaiting review & merge across {projects.length} project repositories.
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 flex gap-2">
            <button
              onClick={() => navigate('/projects')}
              className="inline-flex flex-1 items-center justify-center rounded-xl bg-white px-3 py-2.5 text-xs font-bold text-blue-600 shadow-sm border border-blue-100 hover:bg-gray-50 dark:border-slate-800 dark:bg-slate-900 dark:text-blue-400 dark:hover:bg-slate-800"
            >
              <span>All Projects</span>
              <ArrowRight size={13} className="ml-1.5" />
            </button>
            <button
              onClick={() => navigate('/ai-assistant')}
              className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-blue-700 dark:bg-blue-500"
            >
              <span>AI Assistant</span>
            </button>
          </div>
        </div>

        {/* Active Repositories Quick Access */}
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800/80 dark:bg-slate-900">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">Repositories</h3>
            <button
              onClick={() => navigate('/projects')}
              className="text-[11px] font-bold text-blue-600 hover:underline dark:text-blue-400"
            >
              View all
            </button>
          </div>
          {loading ? (
            <p className="text-xs text-gray-400">Loading repositories...</p>
          ) : projects.length === 0 ? (
            <div className="text-center py-6">
              <p className="text-xs text-gray-500 dark:text-slate-400 mb-3">No projects created yet.</p>
              <button
                onClick={() => setShowProjectModal(true)}
                className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white"
              >
                Create First Project
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {projects.slice(0, 5).map((p, idx) => {
                const projTasks = tasks.filter((t) => t.projectId === p.id);
                const openIssues = projTasks.filter((t) => t.status !== 'DONE').length;
                return (
                  <div
                    key={`dash-proj-${p.id ?? 'item'}-${idx}`}
                    onClick={() => navigate(`/projects/${p.id}`)}
                    className="flex items-center justify-between rounded-xl border border-gray-100 p-3 cursor-pointer hover:border-blue-300 dark:border-slate-800 dark:hover:border-slate-700 transition-colors"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="flex items-center space-x-1.5">
                        <FolderGit2 size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
                        <p className="text-xs font-extrabold text-gray-900 dark:text-white truncate">{p.name}</p>
                      </div>
                      <p className="text-[10px] font-mono text-gray-500 dark:text-slate-400 truncate mt-0.5">
                        {p.repoSlug || `acme-inc/${(p.name || 'project').toLowerCase().replace(/\s+/g, '-')}`}
                      </p>
                    </div>
                    <div className="flex items-center space-x-3 shrink-0 text-[11px] font-bold text-gray-500 dark:text-slate-400 tabular-nums">
                      <span>{openIssues} open</span>
                      <span className="inline-flex items-center">
                        <Star size={11} className="mr-0.5 text-amber-500" />
                        {p.stars || 0}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Project Status Spread */}
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800/80 dark:bg-slate-900">
          <h3 className="text-sm font-extrabold text-gray-900 dark:text-white mb-4">Project Status Spread</h3>
          <div className="h-52 w-full flex items-center justify-center">
            {projectStatusData.length === 0 ? (
              <p className="text-xs text-gray-400">No projects available</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie
                    data={projectStatusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={76}
                    paddingAngle={4}
                    dataKey="value"
                  />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            {projectStatusData.map((entry, index) => (
              <div
                key={`status-legend-${entry.name}-${index}`}
                className="flex items-center space-x-1.5 text-[10px] font-bold text-gray-500 dark:text-slate-400"
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.fill }} />
                <span className="capitalize">{entry.name.replace('_', ' ').toLowerCase()} ({entry.value})</span>
              </div>
            ))}
          </div>
        </div>

        {/* Live Workspace Activity Feed */}
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800/80 dark:bg-slate-900">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">Recent Activity</h3>
            <span className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider">Workspace Feed</span>
          </div>

          <div className="space-y-3.5 max-h-64 overflow-y-auto pr-1">
            {activities.length === 0 ? (
              <p className="text-xs text-gray-400">No activity recorded yet.</p>
            ) : (
              activities.slice(0, 6).map((act, idx) => (
                <div
                  key={`dash-act-${act.id ?? 'item'}-${idx}`}
                  onClick={() => act.projectId && navigate(`/projects/${act.projectId}`)}
                  className={`flex items-start space-x-3 ${act.projectId ? 'cursor-pointer hover:opacity-85' : ''}`}
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 font-bold text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 text-[10px]">
                    {act.type === 'PR' ? (
                      <GitPullRequest size={14} />
                    ) : act.type === 'COMMIT' ? (
                      <GitCommit size={14} />
                    ) : (
                      (act.actor || 'Workspace')
                        .split(' ')
                        .filter(Boolean)
                        .map((s) => s[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()
                    )}
                  </div>
                  <div className="text-xs min-w-0">
                    <p className="font-semibold text-gray-800 dark:text-slate-200 leading-snug">
                      <span className="font-extrabold">{act.actor || 'Workspace'}</span> {act.action}{' '}
                      <span className="font-bold text-blue-600 dark:text-blue-400">{act.target}</span>
                    </p>
                    <p className="mt-0.5 text-[10px] text-gray-400 dark:text-slate-500">
                      {new Date(act.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      {act.projectName ? ` • ${act.projectName}` : ''}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* CREATE PROJECT MODAL */}
      <AnimatePresence>
        {showProjectModal && (
          <div key="dashboard-project-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setShowProjectModal(false)} />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-lg rounded-2xl border border-gray-100 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Create New Project & Repository</h3>
              <form onSubmit={handleCreateProject} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Project Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    placeholder="e.g. Mobile Core v2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Description
                  </label>
                  <textarea
                    value={newProjectDesc}
                    onChange={(e) => setNewProjectDesc(e.target.value)}
                    className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    placeholder="Summary of scope, architecture, and deliverables..."
                    rows={2}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Objectives
                  </label>
                  <input
                    type="text"
                    value={newProjectObjectives}
                    onChange={(e) => setNewProjectObjectives(e.target.value)}
                    className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    placeholder="Key outcomes or release goals..."
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Status
                    </label>
                    <select
                      value={newProjectStatus}
                      onChange={(e) => setNewProjectStatus(e.target.value as ProjectStatus)}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="PLANNING">Planning</option>
                      <option value="ACTIVE">Active</option>
                      <option value="ON_HOLD">On Hold</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Priority
                    </label>
                    <select
                      value={newProjectPriority}
                      onChange={(e) => setNewProjectPriority(e.target.value as TaskPriority)}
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
                      Category
                    </label>
                    <input
                      type="text"
                      value={newProjectCategory}
                      onChange={(e) => setNewProjectCategory(e.target.value)}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Repo Visibility
                    </label>
                    <select
                      value={newProjectVisibility}
                      onChange={(e) => setNewProjectVisibility(e.target.value as 'PRIVATE' | 'PUBLIC')}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="PRIVATE">Private</option>
                      <option value="PUBLIC">Public</option>
                    </select>
                  </div>
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowProjectModal(false)}
                    className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-850"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
                  >
                    Create Project
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CREATE TASK MODAL */}
      <AnimatePresence>
        {showTaskModal && (
          <div key="dashboard-task-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setShowTaskModal(false)} />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-lg rounded-2xl border border-gray-100 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Create Issue / Task</h3>
              <form onSubmit={handleCreateTask} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    placeholder="e.g. Add webhook signature verification"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Description
                  </label>
                  <textarea
                    value={newTaskDesc}
                    onChange={(e) => setNewTaskDesc(e.target.value)}
                    className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    placeholder="Acceptance criteria, steps to reproduce, or technical notes..."
                    rows={3}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Project
                    </label>
                    <select
                      value={newTaskProjId}
                      onChange={(e) => setNewTaskProjId(e.target.value === '' ? '' : Number(e.target.value))}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="">Independent (No Project)</option>
                      {projects.map((p, idx) => (
                        <option key={`opt-proj-${p.id ?? 'item'}-${idx}`} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Assignee
                    </label>
                    <select
                      value={newTaskAssigneeId}
                      onChange={(e) => setNewTaskAssigneeId(e.target.value === '' ? '' : Number(e.target.value))}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="">Unassigned</option>
                      {employees.map((emp, idx) => (
                        <option key={`opt-emp-${emp.id ?? 'item'}-${idx}`} value={emp.id}>
                          {emp.firstName} {emp.lastName}
                        </option>
                      ))}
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
                      Priority
                    </label>
                    <select
                      value={newTaskPriority}
                      onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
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
                      Labels (comma separated)
                    </label>
                    <input
                      type="text"
                      value={newTaskLabels}
                      onChange={(e) => setNewTaskLabels(e.target.value)}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                      placeholder="bug, backend, security"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={newTaskDueDate}
                      onChange={(e) => setNewTaskDueDate(e.target.value)}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowTaskModal(false)}
                    className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-850"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
                  >
                    Create Issue
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
export default Dashboard;
