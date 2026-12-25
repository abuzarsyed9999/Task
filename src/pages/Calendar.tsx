import React, { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Project, Sprint, Task, TaskPriority } from '../types';
import {
  createTaskRecord,
  listProjects,
  listProjectSprints,
  listTasks,
} from '../services/workspaceData';
import TaskDetailModal from '../components/TaskDetailModal';

export const Calendar: React.FC = () => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [currentDate, setCurrentDate] = useState(new Date());

  // Quick Schedule Task Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(new Date().toISOString().split('T')[0]);
  const [newProjectId, setNewProjectId] = useState<number | ''>('');
  const [newPriority, setNewPriority] = useState<TaskPriority>('MEDIUM');

  const fetchCalendarData = useCallback(async () => {
    const [taskList, sprintList, projList] = await Promise.all([
      listTasks(),
      listProjectSprints(),
      listProjects(),
    ]);
    setTasks(taskList);
    setSprints(sprintList);
    setProjects(projList);
  }, []);

  useEffect(() => {
    fetchCalendarData();
    const handleSync = () => fetchCalendarData();
    window.addEventListener('taskflow:workspace-updated', handleSync);
    return () => window.removeEventListener('taskflow:workspace-updated', handleSync);
  }, [fetchCalendarData]);

  const handleQuickSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await createTaskRecord({
      title: newTitle,
      dueDate: newDate,
      projectId: newProjectId ? Number(newProjectId) : undefined,
      priority: newPriority,
      status: 'TODO',
    });
    setShowAddModal(false);
    setNewTitle('');
    await fetchCalendarData();
  };

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const numDays = new Date(year, month + 1, 0).getDate();
    return { firstDay, numDays };
  };

  const { firstDay, numDays } = getDaysInMonth(currentDate);

  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  const cells: (Date | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= numDays; d++) {
    cells.push(new Date(currentDate.getFullYear(), currentDate.getMonth(), d));
  }

  const formatLocalYmd = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const getTasksForDate = (date: Date) => {
    const dStr = formatLocalYmd(date);
    return tasks.filter((t) => t.dueDate === dStr);
  };

  const getSprintsEndingOnDate = (date: Date) => {
    const dStr = formatLocalYmd(date);
    return sprints.filter((sp) => sp.endDate === dStr);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white md:text-3xl">
            Workspace Calendar
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Coordinate milestones, task due dates, and sprint deadlines across projects.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 bg-white border border-gray-150 rounded-xl p-1 dark:border-slate-800 dark:bg-slate-900">
            <button
              onClick={prevMonth}
              className="p-1.5 hover:bg-gray-55 rounded-lg dark:hover:bg-slate-800 text-gray-600 dark:text-slate-400"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="px-3 text-xs font-black text-gray-800 dark:text-white min-w-[130px] text-center uppercase tracking-wider">
              {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
            </span>
            <button
              onClick={nextMonth}
              className="p-1.5 hover:bg-gray-55 rounded-lg dark:hover:bg-slate-800 text-gray-600 dark:text-slate-400"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <button
            onClick={() => {
              setNewDate(formatLocalYmd(new Date()));
              setShowAddModal(true);
            }}
            className="inline-flex items-center space-x-1.5 rounded-xl bg-blue-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
          >
            <Plus size={14} />
            <span>Schedule Task</span>
          </button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="rounded-3xl border border-gray-150 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900 shadow-xs">
        <div className="grid grid-cols-7 border-b border-gray-100 bg-gray-50/50 py-2.5 text-center text-[10px] font-black uppercase tracking-wider text-gray-400 dark:border-slate-800 dark:bg-slate-950/20">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <div key={day}>{day}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-gray-100 dark:divide-slate-800 border-t border-gray-100 dark:border-slate-800">
          {cells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="bg-gray-50/30 dark:bg-slate-950/5 min-h-[115px]" />;
            }

            const dayTasks = getTasksForDate(cell);
            const daySprints = getSprintsEndingOnDate(cell);
            const isToday = cell.toDateString() === new Date().toDateString();

            return (
              <div
                key={cell.toISOString()}
                className={`p-2 min-h-[120px] hover:bg-gray-50/40 dark:hover:bg-slate-850/20 flex flex-col justify-between group ${
                  isToday ? 'bg-blue-50/25 dark:bg-blue-950/15' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[11px] font-black h-5 w-5 flex items-center justify-center rounded-full tabular-nums ${
                      isToday ? 'bg-blue-600 text-white dark:bg-blue-500' : 'text-gray-600 dark:text-slate-400'
                    }`}
                  >
                    {cell.getDate()}
                  </span>
                  <button
                    onClick={() => {
                      setNewDate(formatLocalYmd(cell));
                      setShowAddModal(true);
                    }}
                    title="Add task on this date"
                    className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-gray-400 hover:bg-blue-50 hover:text-blue-600 transition-opacity"
                  >
                    <Plus size={12} />
                  </button>
                </div>

                <div className="mt-2 flex-1 space-y-1 overflow-y-auto max-h-[85px] scrollbar-none">
                  {daySprints.map((sp) => (
                    <div
                      key={`sp-${sp.id}`}
                      className="text-[9px] font-bold text-purple-700 bg-purple-50 border border-purple-200 px-1.5 py-0.5 rounded truncate dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800"
                    >
                      Milestone Due: {sp.name}
                    </div>
                  ))}
                  {dayTasks.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTaskId(t.id)}
                      className={`cursor-pointer text-[10px] font-bold px-2 py-0.5 rounded-md truncate border ${
                        t.status === 'DONE'
                          ? 'text-emerald-700 bg-emerald-50 border-emerald-200 line-through dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
                          : 'text-blue-700 bg-blue-50 hover:bg-blue-100 border-blue-100 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900/50'
                      }`}
                    >
                      #{t.issueNumber || t.id} {t.title}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SCHEDULE TASK MODAL */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setShowAddModal(false)} />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-md rounded-2xl border border-gray-150 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white">Schedule Task on {newDate}</h3>
              <form onSubmit={handleQuickSchedule} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase dark:text-slate-400">Title *</label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g. Production release signoff"
                    className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase dark:text-slate-400">Project</label>
                    <select
                      value={newProjectId}
                      onChange={(e) => setNewProjectId(e.target.value === '' ? '' : Number(e.target.value))}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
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
                    <label className="block text-xs font-bold text-gray-500 uppercase dark:text-slate-400">Priority</label>
                    <select
                      value={newPriority}
                      onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
                      className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="CRITICAL">Critical</option>
                    </select>
                  </div>
                </div>
                <div className="flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-bold text-gray-600 dark:border-slate-800 dark:text-slate-400"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700">
                    Schedule Task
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
          onUpdate={fetchCalendarData}
        />
      )}
    </div>
  );
};
export default Calendar;
