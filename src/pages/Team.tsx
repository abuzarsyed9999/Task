import React, { useState, useEffect, useCallback } from 'react';
import { Mail, Shield, Plus, Users, Search, Trash2, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { User } from '../types';
import {
  deleteEmployeeRecord,
  inviteEmployeeRecord,
  listEmployees,
  updateEmployeeRoleRecord,
} from '../services/workspaceData';

export const Team: React.FC = () => {
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmRemoveId, setConfirmRemoveId] = useState<number | null>(null);

  // Invite states
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [role, setRole] = useState<User['role']>('ROLE_DEVELOPER');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);

  const fetchEmployees = useCallback(async () => {
    try {
      setLoading(true);
      const data = await listEmployees();
      setEmployees(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEmployees();
    const handleSync = () => fetchEmployees();
    window.addEventListener('taskflow:workspace-updated', handleSync);
    return () => window.removeEventListener('taskflow:workspace-updated', handleSync);
  }, [fetchEmployees]);

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    if (!email.trim() || !firstName.trim() || !lastName.trim()) {
      setInviteError('Please fill in first name, last name, and email.');
      return;
    }

    try {
      setInviting(true);
      await inviteEmployeeRecord({
        email,
        firstName,
        lastName,
        role,
      });
      setShowInvite(false);
      resetForm();
      await fetchEmployees();
    } catch (err: any) {
      setInviteError(err?.message || 'Unable to invite team member.');
    } finally {
      setInviting(false);
    }
  };

  const resetForm = () => {
    setEmail('');
    setFirstName('');
    setLastName('');
    setRole('ROLE_DEVELOPER');
    setInviteError(null);
  };

  const handleRoleChange = async (employeeId: number, nextRole: User['role']) => {
    await updateEmployeeRoleRecord(employeeId, nextRole);
    await fetchEmployees();
  };

  const handleRemoveMember = async (employeeId: number) => {
    await deleteEmployeeRecord(employeeId);
    setConfirmRemoveId(null);
    await fetchEmployees();
  };

  const getRoleLabel = (r: string) => {
    if (r === 'ROLE_SUPER_ADMIN' || r === 'ROLE_ADMIN') return 'System Admin';
    if (r === 'ROLE_ORGANIZATION_ADMIN') return 'Organization Admin';
    if (r === 'ROLE_PROJECT_MANAGER') return 'Project Manager';
    if (r === 'ROLE_TEAM_LEAD') return 'Team Lead';
    if (r === 'ROLE_DEVELOPER') return 'Developer';
    if (r === 'ROLE_QA_TESTER') return 'QA Tester';
    if (r === 'ROLE_UI_UX_DESIGNER') return 'UI/UX Designer';
    if (r === 'ROLE_HR') return 'HR';
    if (r === 'ROLE_CLIENT') return 'Client Collaborator';
    return 'Team Member';
  };

  const filteredEmployees = employees.filter((emp) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      `${emp.firstName} ${emp.lastName}`.toLowerCase().includes(q) ||
      emp.email.toLowerCase().includes(q) ||
      getRoleLabel(emp.role).toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white md:text-3xl">
            Team Roster
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Invite and manage organization developers, reviewers, managers, and administrative roles.
          </p>
        </div>

        <button
          onClick={() => {
            resetForm();
            setShowInvite(true);
          }}
          className="inline-flex items-center space-x-1 rounded-xl bg-blue-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 shrink-0"
        >
          <Plus size={14} />
          <span>Invite Member</span>
        </button>
      </div>

      {/* Search bar when members exist */}
      {employees.length > 0 && (
        <div className="relative max-w-sm">
          <Search className="absolute top-2.5 left-3 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Filter invited team members..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-gray-200 bg-white py-2 pl-9 pr-4 text-xs font-medium text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
        </div>
      )}

      {/* Roster list */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-2">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <span className="text-xs text-gray-500">Syncing directory roster...</span>
        </div>
      ) : employees.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-gray-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900/50">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
            <Users size={26} />
          </div>
          <h3 className="mt-4 text-base font-extrabold text-gray-900 dark:text-white">
            No team members invited yet
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-gray-500 dark:text-slate-400">
            Team members only appear here after you invite them. Add your first developer, manager, or collaborator to assign tasks and start direct messages.
          </p>
          <button
            onClick={() => {
              resetForm();
              setShowInvite(true);
            }}
            className="mt-5 inline-flex items-center space-x-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
          >
            <Plus size={14} />
            <span>Invite First Member</span>
          </button>
        </div>
      ) : filteredEmployees.length === 0 ? (
        <div className="rounded-2xl border border-gray-100 bg-white p-10 text-center text-xs font-semibold text-gray-400 dark:border-slate-800 dark:bg-slate-900">
          No invited team members match &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEmployees.map((emp) => (
            <div
              key={emp.id}
              className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs hover:shadow-md transition-all dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center space-x-3.5 min-w-0">
                  <div className="h-11 w-11 shrink-0 rounded-full bg-blue-50 text-blue-600 font-black flex items-center justify-center text-xs dark:bg-blue-950/40 dark:text-blue-400 uppercase">
                    {emp.firstName?.charAt(0)}
                    {emp.lastName?.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-extrabold text-gray-900 dark:text-white truncate">
                      {emp.firstName} {emp.lastName}
                    </h4>
                    <span className="text-[10px] text-gray-400 font-semibold lowercase block mt-0.5 truncate">
                      @{emp.username}
                    </span>
                  </div>
                </div>

                {confirmRemoveId === emp.id ? (
                  <div className="flex items-center space-x-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(emp.id)}
                      className="rounded-lg bg-red-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-red-700"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveId(null)}
                      className="rounded-lg border border-gray-200 px-2 py-1 text-[10px] font-bold text-gray-500 hover:bg-gray-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmRemoveId(emp.id)}
                    aria-label={`Remove ${emp.firstName} ${emp.lastName}`}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 dark:hover:text-red-400 transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>

              <div className="mt-5 border-t border-gray-50 pt-4 dark:border-slate-800 space-y-2.5 text-[11px] font-bold text-gray-500 dark:text-slate-400">
                <div className="flex items-center">
                  <Mail size={12} className="mr-2 text-gray-400 shrink-0" />
                  <span className="truncate">{emp.email}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center">
                    <Shield size={12} className="mr-2 text-gray-400 shrink-0" />
                    <span>{getRoleLabel(emp.role)}</span>
                  </div>
                  <select
                    value={emp.role}
                    onChange={(e) => handleRoleChange(emp.id, e.target.value as User['role'])}
                    aria-label={`Change role for ${emp.firstName} ${emp.lastName}`}
                    className="rounded-lg border border-gray-150 bg-gray-50 px-2 py-1 text-[10px] font-bold text-gray-700 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                  >
                    <option value="ROLE_DEVELOPER">Developer</option>
                    <option value="ROLE_TEAM_MEMBER">Team Member</option>
                    <option value="ROLE_PROJECT_MANAGER">Project Manager</option>
                    <option value="ROLE_QA_TESTER">QA Tester</option>
                    <option value="ROLE_UI_UX_DESIGNER">UI/UX Designer</option>
                    <option value="ROLE_ORGANIZATION_ADMIN">Org Admin</option>
                    <option value="ROLE_CLIENT">Client</option>
                  </select>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Invite member modal */}
      <AnimatePresence>
        {showInvite && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs"
              onClick={() => setShowInvite(false)}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-md rounded-2xl border border-gray-150 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                Invite Team Colleague
              </h3>
              {inviteError && (
                <div className="mt-3 flex items-start space-x-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <span>{inviteError}</span>
                </div>
              )}
              <form onSubmit={handleInviteSubmit} className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      First Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3.5 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                      Last Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3.5 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 block w-full rounded-xl border border-gray-150 bg-white px-3.5 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white font-semibold"
                    placeholder="name@company.com"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-slate-400">
                    Workspace Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as User['role'])}
                    className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="ROLE_DEVELOPER">Developer (Tasks & Code)</option>
                    <option value="ROLE_TEAM_MEMBER">Team Member (Read / Write Tasks)</option>
                    <option value="ROLE_PROJECT_MANAGER">Project Manager (Sprints & Projects Planner)</option>
                    <option value="ROLE_QA_TESTER">QA Tester (Review & Testing)</option>
                    <option value="ROLE_UI_UX_DESIGNER">UI/UX Designer (Design & Specs)</option>
                    <option value="ROLE_ORGANIZATION_ADMIN">Organization Admin (Team & Settings)</option>
                    <option value="ROLE_CLIENT">Client Collaborator (View & Feedback)</option>
                  </select>
                </div>

                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowInvite(false);
                      resetForm();
                    }}
                    className="rounded-xl border border-gray-150 px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-55 dark:border-slate-800 dark:text-slate-400"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={inviting}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-500 dark:hover:bg-blue-600"
                  >
                    {inviting ? 'Inviting...' : 'Invite'}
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
export default Team;
