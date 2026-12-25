import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  Search,
  Filter,
  Plus,
  Calendar,
  Users,
  ChevronRight,
  Folder,
  FolderGit2,
  GitPullRequest,
  GitBranch,
  Star,
  Edit3,
  Trash2,
  CircleDot,
  Lock,
  Globe,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Project,
  ProjectStatus,
  PullRequest,
  Task,
  TaskPriority,
} from '../types';
import {
  createProjectRecord,
  deleteProjectRecord,
  listProjects,
  listTasks,
  readStore,
  toggleProjectStar,
  updateProjectRecord,
} from '../services/workspaceData';

interface ProjectFormData {
  name: string;
  description: string;
  objectives: string;
  budget: number | string;
  startDate: string;
  endDate: string;
  status: ProjectStatus;
  priority: TaskPriority;
  category: string;
  tags: string;
  visibility: 'PUBLIC' | 'PRIVATE';
  teamName: string;
}

const parseLocalDate = (dateStr?: string): Date | null => {
  if (!dateStr) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const Projects: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [pullRequests, setPullRequests] = useState<PullRequest[]>([]);
  const [branchCounts, setBranchCounts] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'name' | 'startDate' | 'priority'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProjectFormData>();

  const fetchProjects = useCallback(async () => {
    try {
      setLoading(true);
      const [projList, taskList] = await Promise.all([listProjects(), listTasks()]);
      const storeSnapshot = readStore();
      const bMap: Record<number, number> = {};
      storeSnapshot.branches.forEach((b) => {
        bMap[b.projectId] = (bMap[b.projectId] || 0) + 1;
      });
      setProjects(projList);
      setTasks(taskList);
      setPullRequests(storeSnapshot.pullRequests);
      setBranchCounts(bMap);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
    const handleSync = () => fetchProjects();
    window.addEventListener('taskflow:workspace-updated', handleSync);
    return () => window.removeEventListener('taskflow:workspace-updated', handleSync);
  }, [fetchProjects]);

  const openCreateModal = () => {
    setEditingProject(null);
    setSubmitError(null);
    reset({
      name: '',
      description: '',
      objectives: '',
      budget: '',
      startDate: new Date().toISOString().split('T')[0],
      endDate: '',
      status: 'ACTIVE',
      priority: 'MEDIUM',
      category: 'Software',
      tags: '',
      visibility: 'PRIVATE',
      teamName: 'Engineering Core',
    });
    setShowCreateModal(true);
  };

  const openEditModal = (project: Project) => {
    setEditingProject(project);
    setSubmitError(null);
    reset({
      name: project.name,
      description: project.description || '',
      objectives: project.objectives || '',
      budget: project.budget ?? '',
      startDate: project.startDate || '',
      endDate: project.endDate || '',
      status: project.status,
      priority: project.priority,
      category: project.category || 'Software',
      tags: project.tags || '',
      visibility: project.visibility || 'PRIVATE',
      teamName: project.teamName || 'Engineering Core',
    });
    setShowCreateModal(true);
  };

  const onSubmit = async (data: ProjectFormData) => {
    setSubmitError(null);
    setSubmitting(true);
    try {
      const parsedBudget =
        data.budget !== '' && data.budget !== undefined && !Number.isNaN(Number(data.budget))
          ? Number(data.budget)
          : undefined;
      const payload = {
        name: data.name,
        description: data.description,
        objectives: data.objectives,
        budget: parsedBudget,
        startDate: data.startDate,
        endDate: data.endDate,
        status: data.status,
        priority: data.priority,
        category: data.category,
        tags: data.tags,
        visibility: data.visibility,
        teamName: data.teamName,
      };
      if (editingProject) {
        await updateProjectRecord(editingProject.id, payload);
      } else {
        await createProjectRecord(payload);
      }
      setShowCreateModal(false);
      setEditingProject(null);
      reset();
      await fetchProjects();
    } catch (err: any) {
      setSubmitError(err?.message || 'Could not save project. Please check your entries.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteProjectRecord(deleteTarget.id);
    setDeleteTarget(null);
    await fetchProjects();
  };

  const handleStar = async (e: React.MouseEvent, projectId: number) => {
    e.stopPropagation();
    await toggleProjectStar(projectId);
    await fetchProjects();
  };

  const filteredProjects = projects
    .filter((p) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        p.name.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q) ||
        p.repoSlug?.toLowerCase().includes(q) ||
        p.tags?.toLowerCase().includes(q);

      const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'name') {
        comparison = a.name.localeCompare(b.name);
      } else if (sortBy === 'startDate') {
        const dateA = parseLocalDate(a.startDate)?.getTime() || 0;
        const dateB = parseLocalDate(b.startDate)?.getTime() || 0;
        comparison = dateA - dateB;
      } else if (sortBy === 'priority') {
        const weight = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
        comparison = (weight[a.priority] || 0) - (weight[b.priority] || 0);
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });

  const toggleSort = (field: 'name' | 'startDate' | 'priority') => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const getStatusBadge = (status: ProjectStatus) => {
    const styles = {
      PLANNING: 'bg-purple-50 text-purple-600 border-purple-100 dark:bg-purple-950/20 dark:text-purple-400 dark:border-purple-900/50',
      ACTIVE: 'bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-950/20 dark:text-blue-400 dark:border-blue-900/50',
      ON_HOLD: 'bg-yellow-50 text-yellow-600 border-yellow-100 dark:bg-yellow-950/20 dark:text-yellow-400 dark:border-yellow-900/50',
      COMPLETED: 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/50',
      CANCELLED: 'bg-gray-50 text-gray-600 border-gray-100 dark:bg-gray-950/20 dark:text-gray-400 dark:border-gray-900/50',
    };
    return (
      <span className={`inline-flex items-center rounded-md border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${styles[status]}`}>
        {status.replace('_', ' ')}
      </span>
    );
  };

  const getPriorityBadge = (priority: TaskPriority) => {
    const styles = {
      CRITICAL: 'text-red-600 dark:text-red-400',
      HIGH: 'text-orange-600 dark:text-orange-400',
      MEDIUM: 'text-yellow-600 dark:text-yellow-400',
      LOW: 'text-green-600 dark:text-green-400',
    };
    return <span className={`inline-flex items-center text-xs font-bold ${styles[priority]}`}>• {priority}</span>;
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white md:text-3xl">
            Projects & Repositories
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Create, configure, and manage project workspaces, repositories, issues, and pull requests.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center space-x-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 whitespace-nowrap shrink-0"
        >
          <Plus size={16} />
          <span>Create Project</span>
        </button>
      </div>

      {/* Filter and Search Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-xs dark:border-slate-800/80 dark:bg-slate-900">
        <div className="relative max-w-md w-full">
          <Search className="absolute top-2.5 left-3 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search projects by name, repo slug, tags..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-gray-100 bg-gray-50 py-2.5 pl-9 pr-4 text-xs font-medium outline-none transition-all placeholder:text-gray-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/10 dark:border-slate-800 dark:bg-slate-950 dark:text-white dark:focus:border-blue-500 dark:focus:bg-slate-900"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center space-x-2">
            <Filter size={14} className="text-gray-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-2 text-xs font-bold text-gray-600 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
            >
              <option value="ALL">All Statuses</option>
              <option value="PLANNING">Planning</option>
              <option value="ACTIVE">Active</option>
              <option value="ON_HOLD">On Hold</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div className="flex items-center space-x-1 rounded-xl border border-gray-100 bg-gray-50 p-1 dark:border-slate-800 dark:bg-slate-950">
            <button
              onClick={() => toggleSort('name')}
              className={`rounded-lg px-2.5 py-1 text-[10px] font-bold transition-all ${
                sortBy === 'name'
                  ? 'bg-white text-blue-600 shadow-xs dark:bg-slate-900 dark:text-blue-400'
                  : 'text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Alphabetical {sortBy === 'name' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
            <button
              onClick={() => toggleSort('startDate')}
              className={`rounded-lg px-2.5 py-1 text-[10px] font-bold transition-all ${
                sortBy === 'startDate'
                  ? 'bg-white text-blue-600 shadow-xs dark:bg-slate-900 dark:text-blue-400'
                  : 'text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Start Date {sortBy === 'startDate' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
            <button
              onClick={() => toggleSort('priority')}
              className={`rounded-lg px-2.5 py-1 text-[10px] font-bold transition-all ${
                sortBy === 'priority'
                  ? 'bg-white text-blue-600 shadow-xs dark:bg-slate-900 dark:text-blue-400'
                  : 'text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Priority {sortBy === 'priority' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
          </div>
        </div>
      </div>

      {/* Projects Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 space-y-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          <p className="text-xs text-gray-500 dark:text-gray-400">Loading projects...</p>
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 rounded-2xl border border-dashed border-gray-200 bg-white dark:border-slate-800 dark:bg-slate-900 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gray-50 text-gray-400 dark:bg-slate-950">
            <Folder size={24} />
          </div>
          <h3 className="mt-4 text-sm font-bold text-gray-900 dark:text-white">No projects found</h3>
          <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400 max-w-sm">
            Try adjusting your search query or create a brand new project workspace.
          </p>
          <button
            onClick={openCreateModal}
            className="mt-4 inline-flex items-center space-x-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
          >
            <Plus size={14} />
            <span>Create Project</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {filteredProjects.map((project, idx) => {
            const projTasks = tasks.filter((t) => t.projectId === project.id);
            const openIssuesCount = projTasks.filter((t) => t.status !== 'DONE').length;
            const openPrCount = pullRequests.filter(
              (pr) => pr.projectId === project.id && pr.status === 'OPEN'
            ).length;
            const branchesCount = branchCounts[project.id] || 1;

            return (
              <motion.div
                key={project.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.03 }}
                onClick={() => navigate(`/projects/${project.id}`)}
                className="group relative flex flex-col justify-between rounded-2xl border border-gray-100 bg-white p-5 shadow-xs transition-all duration-200 hover:border-blue-200 hover:shadow-md dark:border-slate-800/80 dark:bg-slate-900 dark:hover:border-slate-700 cursor-pointer"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold text-blue-600 bg-blue-50 dark:bg-blue-950/30 dark:text-blue-400 px-2 py-0.5 rounded-md uppercase tracking-wider">
                          {project.category || 'Software'}
                        </span>
                        <span className="inline-flex items-center text-[10px] font-semibold text-gray-500 dark:text-slate-400">
                          {project.visibility === 'PUBLIC' ? (
                            <Globe size={11} className="mr-1" />
                          ) : (
                            <Lock size={11} className="mr-1" />
                          )}
                          {project.visibility || 'PRIVATE'}
                        </span>
                      </div>

                      <h3
                        onClick={() => navigate(`/projects/${project.id}`)}
                        className="text-base font-extrabold text-gray-900 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400 cursor-pointer pt-1 truncate"
                      >
                        {project.name}
                      </h3>

                      <div className="flex items-center text-[11px] font-mono text-gray-500 dark:text-slate-400">
                        <FolderGit2 size={12} className="mr-1.5 shrink-0" />
                        <span className="truncate">{project.repoSlug || `acme-inc/${project.name.toLowerCase().replace(/\s+/g, '-')}`}</span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1.5 shrink-0">
                      <button
                        onClick={(e) => handleStar(e, project.id)}
                        title="Star repository"
                        className={`inline-flex items-center space-x-1 rounded-lg border px-2 py-1 text-[11px] font-bold tabular-nums transition-colors ${
                          project.starredByCurrentUser
                            ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300'
                            : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        <Star size={12} className={project.starredByCurrentUser ? 'fill-amber-500 text-amber-500' : ''} />
                        <span>{project.stars || 0}</span>
                      </button>
                      {getStatusBadge(project.status)}
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-gray-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                    {project.description}
                  </p>

                  {/* Repository & Schedule Metrics */}
                  <div className="mt-4 flex flex-wrap gap-y-2 gap-x-4 border-t border-gray-100 pt-3.5 dark:border-slate-800 text-xs">
                    <span className="inline-flex items-center font-semibold text-gray-600 dark:text-slate-300 tabular-nums">
                      <CircleDot size={13} className="mr-1 text-emerald-600 dark:text-emerald-400" />
                      {openIssuesCount} Open Issues
                    </span>
                    <span className="inline-flex items-center font-semibold text-gray-600 dark:text-slate-300 tabular-nums">
                      <GitPullRequest size={13} className="mr-1 text-purple-600 dark:text-purple-400" />
                      {openPrCount} Open PRs
                    </span>
                    <span className="inline-flex items-center font-semibold text-gray-600 dark:text-slate-300 tabular-nums">
                      <GitBranch size={13} className="mr-1 text-blue-600 dark:text-blue-400" />
                      {branchesCount} Branch{branchesCount !== 1 ? 'es' : ''}
                    </span>
                    {getPriorityBadge(project.priority)}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-gray-500 dark:text-slate-400">
                    <span className="inline-flex items-center">
                      <Calendar size={12} className="mr-1" />
                      {parseLocalDate(project.startDate)?.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) || 'TBD'} —{' '}
                      {parseLocalDate(project.endDate)?.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) || 'Ongoing'}
                    </span>
                    <span className="inline-flex items-center">
                      <Users size={12} className="mr-1" />
                      {project.teamName || 'Engineering Core'}
                    </span>
                  </div>
                </div>

                {/* Card Footer */}
                <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-3.5 dark:border-slate-800">
                  <div className="flex items-center space-x-2">
                    <div className="h-6 w-6 rounded-full bg-blue-50 text-blue-600 text-[10px] font-bold flex items-center justify-center dark:bg-blue-950/40 dark:text-blue-400 uppercase">
                      {project.managerName?.charAt(0) || 'A'}
                    </div>
                    <span className="text-[11px] font-bold text-gray-600 dark:text-slate-400">
                      {project.managerName || 'Admin'}
                    </span>
                  </div>

                  <div className="flex items-center space-x-2" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => openEditModal(project)}
                      title="Edit Project"
                      className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 dark:hover:text-blue-400 transition-colors"
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(project)}
                      title="Delete Project"
                      className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-800 dark:hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/projects/${project.id}`)}
                      className="inline-flex items-center text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 pl-1"
                    >
                      <span>Open Workspace</span>
                      <ChevronRight size={14} className="ml-0.5 transition-transform group-hover:translate-x-0.5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* CREATE / EDIT PROJECT MODAL */}
      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setShowCreateModal(false)} />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-gray-100 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between border-b border-gray-100 pb-3 dark:border-slate-800">
                <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">
                  {editingProject ? 'Edit Project Settings' : 'Create New Project & Repository'}
                </h3>
                <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md dark:bg-blue-950/30 dark:text-blue-400">
                  Git + Agile
                </span>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Project Name *
                    </label>
                    <input
                      type="text"
                      {...register('name', { required: 'Project name is required' })}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                      placeholder="e.g. Next-Gen Mobile Core"
                    />
                    {errors.name && <p className="mt-1 text-[10px] font-semibold text-red-500">{errors.name.message}</p>}
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Description
                    </label>
                    <textarea
                      {...register('description')}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                      placeholder="High-level description of what this project entails..."
                      rows={2}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Objectives & Milestones
                    </label>
                    <input
                      type="text"
                      {...register('objectives')}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                      placeholder="e.g. Launch v1.0, automate CI checks"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Category
                    </label>
                    <input
                      type="text"
                      {...register('category')}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                      placeholder="e.g. Software, DevOps"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Team Name
                    </label>
                    <input
                      type="text"
                      {...register('teamName')}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                      placeholder="e.g. Web Core"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Budget ($USD)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      {...register('budget')}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                      placeholder="e.g. 50000"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Repository Visibility
                    </label>
                    <select
                      {...register('visibility')}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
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
                      {...register('startDate')}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      End Date
                    </label>
                    <input
                      type="date"
                      {...register('endDate')}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Status
                    </label>
                    <select
                      {...register('status')}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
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
                      {...register('priority')}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="CRITICAL">Critical</option>
                    </select>
                  </div>
                </div>

                {submitError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
                    {submitError}
                  </div>
                )}

                <div className="flex justify-end space-x-2 pt-4 border-t border-gray-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateModal(false);
                      setEditingProject(null);
                    }}
                    className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-850"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-500 dark:hover:bg-blue-600"
                  >
                    {submitting ? 'Saving...' : editingProject ? 'Save Changes' : 'Create Project'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DELETE CONFIRMATION MODAL */}
      <AnimatePresence>
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setDeleteTarget(null)} />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-sm rounded-2xl border border-gray-100 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white">Delete Project?</h3>
              <p className="mt-2 text-xs text-gray-500 dark:text-slate-400 leading-relaxed">
                This will permanently remove <span className="font-bold text-gray-800 dark:text-white">{deleteTarget.name}</span> along with its repository branches, pull requests, sprints, and tasks.
              </p>
              <div className="mt-5 flex justify-end space-x-2">
                <button
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-50 dark:border-slate-800 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmDelete}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
                >
                  Delete Project
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
export default Projects;
