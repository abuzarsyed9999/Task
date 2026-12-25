import React, { useState, useEffect, useCallback } from 'react';
import { Download, CheckCircle2 } from 'lucide-react';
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
import { Project, PullRequest, Task } from '../types';
import { listProjects, listTasks, readStore } from '../services/workspaceData';

export const ReportsPage: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [pullRequests, setPullRequests] = useState<PullRequest[]>([]);
  const [projectId, setProjectId] = useState<string>('ALL');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const loadReportsData = useCallback(async () => {
    const [projList, taskList] = await Promise.all([listProjects(), listTasks()]);
    const snap = readStore();
    setProjects(projList);
    setTasks(taskList);
    setPullRequests(snap.pullRequests);
  }, []);

  useEffect(() => {
    loadReportsData();
    const handleSync = () => loadReportsData();
    window.addEventListener('taskflow:workspace-updated', handleSync);
    return () => window.removeEventListener('taskflow:workspace-updated', handleSync);
  }, [loadReportsData]);

  const scopedTasks =
    projectId === 'ALL' ? tasks : tasks.filter((t) => String(t.projectId) === projectId);
  const scopedPrs =
    projectId === 'ALL'
      ? pullRequests
      : pullRequests.filter((pr) => String(pr.projectId) === projectId);

  const closedTasks = scopedTasks.filter((t) => t.status === 'DONE').length;
  const openTasks = scopedTasks.length - closedTasks;
  const completionRate =
    scopedTasks.length > 0 ? Math.round((closedTasks / scopedTasks.length) * 100) : 0;
  const totalEstHours = scopedTasks.reduce((sum, t) => sum + (t.estimatedHours || 8), 0);
  const totalActualHours = scopedTasks.reduce((sum, t) => sum + (t.actualHours || 0), 0);
  const mergedPrs = scopedPrs.filter((pr) => pr.status === 'MERGED').length;

  const statusChartData = [
    { name: 'Backlog', count: scopedTasks.filter((t) => t.status === 'BACKLOG').length },
    { name: 'To Do', count: scopedTasks.filter((t) => t.status === 'TODO').length },
    { name: 'In Progress', count: scopedTasks.filter((t) => t.status === 'IN_PROGRESS').length },
    { name: 'Review', count: scopedTasks.filter((t) => t.status === 'REVIEW').length },
    { name: 'Done', count: closedTasks },
  ];

  const COLORS = ['#ef4444', '#f59e0b', '#3b82f6', '#10b981'];

  const priorityData = [
    { name: 'Critical', value: scopedTasks.filter((t) => t.priority === 'CRITICAL').length, fill: COLORS[0] },
    { name: 'High', value: scopedTasks.filter((t) => t.priority === 'HIGH').length, fill: COLORS[1] },
    { name: 'Medium', value: scopedTasks.filter((t) => t.priority === 'MEDIUM').length, fill: COLORS[2] },
    { name: 'Low', value: scopedTasks.filter((t) => t.priority === 'LOW').length, fill: COLORS[3] },
  ].filter((d) => d.value > 0);

  const triggerExport = (format: 'csv' | 'md') => {
    const scopeName =
      projectId === 'ALL'
        ? 'All_Projects'
        : (projects.find((p) => String(p.id) === projectId)?.name || 'Project').replace(/\s+/g, '_');

    let content = '';
    const filename = `TaskFlow_${scopeName}_Report.${format}`;
    if (format === 'csv') {
      const header = 'Issue,Title,Project,Status,Priority,Assignee,EstHours,ActualHours,DueDate';
      const rows = scopedTasks.map(
        (t) =>
          `"#${t.issueNumber || t.id}","${t.title.replace(/"/g, '""')}","${t.projectName || 'Independent'}","${t.status}","${t.priority}","${t.assigneeName || 'Unassigned'}",${t.estimatedHours || 0},${t.actualHours || 0},"${t.dueDate || ''}"`
      );
      content = [header, ...rows].join('\n');
    } else {
      content = `# TaskFlow Project Delivery Report (${scopeName})\n\n- Total Tasks: ${scopedTasks.length}\n- Completion Rate: ${completionRate}%\n- Logged / Est Hours: ${totalActualHours}h / ${totalEstHours}h\n- Pull Requests Merged: ${mergedPrs} / ${scopedPrs.length}\n\n## Issues\n${scopedTasks
        .map((t) => `- [#${t.issueNumber || t.id}] **${t.title}** — \`${t.status}\` (${t.priority})`)
        .join('\n')}\n`;
    }

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    setExportNotice(`Downloaded ${filename}`);
    setTimeout(() => setExportNotice(null), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white md:text-3xl">
            Analytics & Reports
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Live project delivery metrics, issue distribution, and exportable audit summaries.
          </p>
        </div>

        <div className="flex items-center space-x-3 shrink-0">
          {exportNotice && (
            <span className="inline-flex items-center space-x-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 size={13} />
              <span>{exportNotice}</span>
            </span>
          )}
          <button
            onClick={() => triggerExport('md')}
            className="inline-flex items-center space-x-1.5 rounded-xl border border-gray-150 bg-white px-3.5 py-2.5 text-xs font-bold text-gray-700 hover:bg-gray-55 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          >
            <Download size={14} />
            <span>Export Markdown</span>
          </button>
          <button
            onClick={() => triggerExport('csv')}
            className="inline-flex items-center space-x-1.5 rounded-xl bg-blue-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 dark:bg-blue-500"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800/80 dark:bg-slate-900 flex flex-wrap gap-4 items-end">
        <div>
          <label className="block text-[10px] font-black text-gray-400 uppercase tracking-wider">
            Project Context
          </label>
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="mt-1.5 block rounded-xl border border-gray-150 bg-white px-3.5 py-2 text-xs font-bold text-gray-700 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="ALL">All Workspace Projects ({projects.length})</option>
            {projects.map((p, idx) => (
              <option key={`rep-proj-${p.id ?? 'item'}-${idx}`} value={String(p.id)}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main KPI blocks */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Completion Rate</span>
          <p className="text-3xl font-black mt-1.5 text-gray-900 dark:text-white tabular-nums">{completionRate}%</p>
          <p className="text-[11px] text-gray-500 dark:text-slate-400 font-semibold mt-1 tabular-nums">
            {closedTasks} closed • {openTasks} open issues
          </p>
        </div>
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Hours Logged vs Estimated</span>
          <p className="text-3xl font-black mt-1.5 text-gray-900 dark:text-white tabular-nums">
            {totalActualHours}h / {totalEstHours}h
          </p>
          <p className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold mt-1">
            Across {scopedTasks.length} tracked tasks
          </p>
        </div>
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Pull Requests Merged</span>
          <p className="text-3xl font-black mt-1.5 text-gray-900 dark:text-white tabular-nums">
            {mergedPrs} / {scopedPrs.length}
          </p>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 tabular-nums">
            {scopedPrs.filter((pr) => pr.status === 'OPEN').length} open pull requests
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <h3 className="text-xs font-extrabold text-gray-900 dark:text-white uppercase tracking-wider mb-4">
            Tasks by Pipeline Stage
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={statusChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:stroke-slate-800/30" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" name="Issues" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-xs font-extrabold text-gray-900 dark:text-white uppercase tracking-wider mb-4">
            Priority Breakdown
          </h3>
          <div className="h-48 w-full flex items-center justify-center">
            {priorityData.length === 0 ? (
              <p className="text-xs text-gray-400">No tasks in selected scope</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie
                    data={priorityData}
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                  />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1">
            {priorityData.map((item, idx) => (
              <div key={`rep-prio-${item.name}-${idx}`} className="flex items-center space-x-1.5 text-[10px] font-bold text-gray-500 dark:text-slate-400">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.fill }} />
                <span>{item.name} ({item.value})</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
export default ReportsPage;
