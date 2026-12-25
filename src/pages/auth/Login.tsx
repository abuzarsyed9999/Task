import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { RootState } from '../../store';
import { loginStart, loginSuccess, loginFailure } from '../../store/slices/authSlice';
import { toggleTheme } from '../../store/slices/themeSlice';
import api from '../../services/api';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Sun,
  Moon,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Shield,
  Kanban,
  Code2,
  Check,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { syncAuthenticatedUser } from '../../services/workspaceData';
import { User } from '../../types';

const LOCAL_ACCOUNTS_KEY = 'taskflow_registered_users_v1';

interface LocalRegisteredAccount {
  user: User;
  password: string;
}

type RolePresetId = 'admin' | 'pm' | 'dev';

interface RolePreset {
  id: RolePresetId;
  shortLabel: string;
  title: string;
  scopeSummary: string;
  email: string;
  password: string;
  description: string;
  capabilities: string[];
  accentText: string;
  accentSurface: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
}

const ROLE_PRESETS: RolePreset[] = [
  {
    id: 'admin',
    shortLabel: 'Admin',
    title: 'Organization Admin',
    scopeSummary: 'Org, team & security',
    email: 'admin@taskflow.ai',
    password: 'Password123!',
    description:
      'Full workspace governance across organization projects, team invitations, role permissions, and delivery analytics.',
    capabilities: [
      'Invite team members & manage role assignments',
      'Create, configure, and archive organization repositories',
      'Monitor workspace delivery health, analytics & exports',
    ],
    accentText: 'text-blue-600 dark:text-blue-400',
    accentSurface: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
    icon: Shield,
  },
  {
    id: 'pm',
    shortLabel: 'Project Mgr',
    title: 'Project Manager',
    scopeSummary: 'Sprints & delivery',
    email: 'pm@taskflow.ai',
    password: 'Password123!',
    description:
      'Coordinate sprint backlogs, Kanban pipelines, project milestones, and AI risk diagnostics across engineering teams.',
    capabilities: [
      'Plan sprint timelines, milestones & backlog priorities',
      'Review Kanban flow, overdue alerts & team workload',
      'Run AI sprint planning, standup reports & risk checks',
    ],
    accentText: 'text-indigo-600 dark:text-indigo-400',
    accentSurface: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
    icon: Kanban,
  },
  {
    id: 'dev',
    shortLabel: 'Developer',
    title: 'Developer',
    scopeSummary: 'Issues & branches',
    email: 'dev@taskflow.ai',
    password: 'Password123!',
    description:
      'Execute scoped engineering tasks, commit repository updates, open pull requests, and track active build timers.',
    capabilities: [
      'Pick up tasks, update checklists & log build timers',
      'Create feature branches, file commits & pull requests',
      'Collaborate in project channels & use AI coding assist',
    ],
    accentText: 'text-emerald-600 dark:text-emerald-400',
    accentSurface: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    icon: Code2,
  },
];

const getDemoProfile = (
  normalizedEmail: string
): { id: number; role: User['role']; firstName: string; lastName: string } => {
  if (normalizedEmail === 'admin@taskflow.ai' || normalizedEmail.includes('admin')) {
    return { id: 100, role: 'ROLE_ORGANIZATION_ADMIN', firstName: 'TaskFlow', lastName: 'Admin' };
  }
  if (normalizedEmail === 'pm@taskflow.ai' || normalizedEmail.includes('pm')) {
    return { id: 101, role: 'ROLE_PROJECT_MANAGER', firstName: 'Sarah', lastName: 'Connor' };
  }
  if (normalizedEmail === 'dev@taskflow.ai' || normalizedEmail.includes('dev')) {
    return { id: 102, role: 'ROLE_DEVELOPER', firstName: 'Alex', lastName: 'Dev' };
  }
  return {
    id: 103,
    role: 'ROLE_DEVELOPER',
    firstName: normalizedEmail.split('@')[0] || 'User',
    lastName: 'Member',
  };
};

export const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [previewRoleId, setPreviewRoleId] = useState<RolePresetId>('admin');
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { loading, error } = useSelector((state: RootState) => state.auth);
  const { darkMode } = useSelector((state: RootState) => state.theme);

  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/';

  const normalizedInputEmail = email.trim().toLowerCase();
  const activeRolePreset =
    ROLE_PRESETS.find((preset) => preset.email.toLowerCase() === normalizedInputEmail) || null;
  const showcaseRole =
    activeRolePreset ||
    ROLE_PRESETS.find((preset) => preset.id === previewRoleId) ||
    ROLE_PRESETS[0];

  const handleSelectRole = (preset: RolePreset) => {
    setPreviewRoleId(preset.id);
    setEmail(preset.email);
    setPassword(preset.password);
    setValidationError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setValidationError('Please enter both email and password.');
      return;
    }

    if (password.length < 6) {
      setValidationError('Password must be at least 6 characters long.');
      return;
    }

    dispatch(loginStart());

    try {
      const response = await api.post('/auth/login', { email: trimmedEmail, password });
      const { id, accessToken, refreshToken, role, firstName, lastName, organizationId } = response.data;
      let resolvedId = typeof id === 'number' && id > 0 ? id : 0;
      if (!resolvedId && accessToken) {
        try {
          const meRes = await api.get('/auth/me', {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          if (typeof meRes.data?.id === 'number' && meRes.data.id > 0) {
            resolvedId = meRes.data.id;
          }
        } catch {
          // Keep resolvedId fallback
        }
      }

      const rawUser: User = {
        id: resolvedId || 1,
        username: trimmedEmail.split('@')[0],
        email: trimmedEmail,
        firstName: firstName || 'User',
        lastName: lastName || 'Member',
        role: (role?.startsWith('ROLE_') ? role : `ROLE_${role || 'ORGANIZATION_ADMIN'}`) as User['role'],
        organizationId: organizationId || 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const syncedUser = syncAuthenticatedUser(rawUser);
      dispatch(loginSuccess({ user: syncedUser, token: accessToken, refreshToken }));
      navigate(from, { replace: true });
    } catch (err: any) {
      const normalizedEmail = trimmedEmail.toLowerCase();
      const isQuickDemoEmail =
        normalizedEmail === 'admin@taskflow.ai' ||
        normalizedEmail === 'pm@taskflow.ai' ||
        normalizedEmail === 'dev@taskflow.ai';

      // Check locally registered accounts first
      let localAccounts: LocalRegisteredAccount[] = [];
      try {
        const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
        localAccounts = raw ? (JSON.parse(raw) as LocalRegisteredAccount[]) : [];
      } catch {
        localAccounts = [];
      }
      const matchedAccount = localAccounts.find(
        (acc) => acc.user.email.toLowerCase() === normalizedEmail
      );
      if (matchedAccount) {
        if (matchedAccount.password !== password) {
          dispatch(loginFailure('Invalid credentials. Please verify your email and password.'));
          return;
        }
        const syncedUser = syncAuthenticatedUser(matchedAccount.user);
        dispatch(
          loginSuccess({
            user: syncedUser,
            token: 'mock_access_token_' + Date.now(),
            refreshToken: 'mock_refresh_token_' + Date.now(),
          })
        );
        navigate(from, { replace: true });
        return;
      }

      // If live backend returned 401/403 for a real non-demo account, surface the backend error
      const status = err?.response?.status;
      if (status && status >= 400 && status < 500 && !isQuickDemoEmail) {
        dispatch(
          loginFailure(
            err?.response?.data?.message || 'Invalid credentials. Please check your email and password.'
          )
        );
        return;
      }

      // Offline / quick-demo preview authentication
      const demo = getDemoProfile(normalizedEmail);
      const previewUser: User = {
        id: demo.id,
        username: trimmedEmail.split('@')[0],
        email: trimmedEmail,
        firstName: demo.firstName,
        lastName: demo.lastName,
        role: demo.role,
        organizationId: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const syncedUser = syncAuthenticatedUser(previewUser);
      const mockToken = 'mock_access_token_' + Date.now();
      const mockRefreshToken = 'mock_refresh_token_' + Date.now();

      dispatch(loginSuccess({ user: syncedUser, token: mockToken, refreshToken: mockRefreshToken }));
      navigate(from, { replace: true });
    }
  };

  const ShowcaseIcon = showcaseRole.icon;

  return (
    <div className="relative flex min-h-screen w-full bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100 lg:grid lg:grid-cols-12">
      {/* Left Workspace Overview Column (Desktop) */}
      <aside className="relative hidden lg:col-span-6 lg:flex flex-col justify-between bg-[#0B1220] px-12 py-10 text-slate-100 border-r border-slate-800/80 overflow-hidden">
        {/* Crisp Architectural Grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(148,163,184,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.06)_1px,transparent_1px)] bg-[size:44px_44px]"
        />

        {/* Brand Header */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap">
            TaskFlow AI
          </span>
        </div>

        {/* Hero Copy + Live Synced Role Capability Card */}
        <div className="relative z-10 my-auto max-w-lg space-y-8 py-8">
          <div className="space-y-4">
            <h1 className="text-4xl font-extrabold leading-[1.15] tracking-tight text-white [text-wrap:balance] xl:text-[2.65rem]">
              Coordinate engineering delivery across every role.
            </h1>
            <p className="text-[15px] leading-relaxed text-slate-300 max-w-md">
              Plan sprints, manage issues and Git branches, and surface project risks from one unified workspace.
            </p>
          </div>

          {/* Interactive Role Preview Surface */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6 transition-all duration-150">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-800/90 text-blue-400">
                  <ShowcaseIcon size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">{showcaseRole.title}</p>
                  <p className="text-xs font-mono text-slate-400 truncate">
                    {showcaseRole.email} · {showcaseRole.scopeSummary}
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-300">
              {showcaseRole.description}
            </p>

            <ul className="mt-4 space-y-2.5">
              {showcaseRole.capabilities.map((cap) => (
                <li key={cap} className="flex items-start gap-2.5 text-xs text-slate-200">
                  <Check size={14} className="mt-0.5 shrink-0 text-blue-400" />
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400">
          <span>© 2026 TaskFlow AI Inc.</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="hover:text-white transition-colors focus-visible:outline-none focus-visible:underline"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="hover:text-white transition-colors focus-visible:outline-none focus-visible:underline"
            >
              Terms
            </button>
          </div>
        </div>
      </aside>

      {/* Right Authentication Column */}
      <main className="relative flex w-full flex-col justify-center bg-white px-6 py-10 dark:bg-slate-950 sm:px-10 lg:col-span-6 lg:px-14 xl:px-20">
        {/* Theme Toggle */}
        <div className="absolute top-6 right-6 z-20">
          <button
            type="button"
            onClick={() => dispatch(toggleTheme())}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            id="theme-toggle"
            aria-label="Toggle Theme"
          >
            {darkMode ? <Sun className="h-4.5 w-4.5 text-amber-400" /> : <Moon className="h-4.5 w-4.5" />}
          </button>
        </div>

        <div className="mx-auto w-full max-w-md">
          {/* Mobile Brand Lockup */}
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              TaskFlow AI
            </span>
          </div>

          {/* Heading */}
          <div className="space-y-1.5">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Welcome back
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Don&apos;t have an account?{' '}
              <Link
                to="/register"
                className="font-semibold text-blue-600 hover:text-blue-700 hover:underline dark:text-blue-400 dark:hover:text-blue-300"
              >
                Create an organization
              </Link>
            </p>
          </div>

          {/* Workspace Role Selector (Admin, Project Mgr, Developer) */}
          <div className="mt-7">
            <div className="flex items-baseline justify-between mb-2.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Select workspace role
              </span>
              <span className="text-xs text-slate-400 dark:text-slate-500">
                Fills demo credentials
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3" role="group" aria-label="Workspace role quick select">
              {ROLE_PRESETS.map((preset) => {
                const Icon = preset.icon;
                const isSelected = activeRolePreset?.id === preset.id;

                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isSelected}
                    onMouseEnter={() => {
                      if (!activeRolePreset) setPreviewRoleId(preset.id);
                    }}
                    onClick={() => handleSelectRole(preset)}
                    className={`group relative flex flex-col items-start rounded-xl border p-3.5 text-left transition-all duration-150 min-h-[88px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/35'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-slate-700 dark:hover:bg-slate-900'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                          isSelected
                            ? preset.accentSurface
                            : 'bg-slate-100 text-slate-600 group-hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:group-hover:text-white'
                        }`}
                      >
                        <Icon size={16} />
                      </div>
                      {isSelected && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white dark:bg-blue-500">
                          <Check size={12} />
                        </span>
                      )}
                    </div>

                    <span
                      className={`mt-2.5 text-xs font-bold whitespace-nowrap ${
                        isSelected
                          ? 'text-blue-700 dark:text-blue-300'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {preset.shortLabel}
                    </span>
                    <span className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate w-full">
                      {preset.scopeSummary}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Error Feedback */}
          {(error || validationError) && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.15 }}
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span className="font-medium leading-relaxed">{validationError || error}</span>
            </motion.div>
          )}

          {/* Credentials Form */}
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email address
              </label>
              <div className="relative mt-1.5">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
                  <Mail className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/15 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:focus:border-blue-500"
                  placeholder="you@company.com"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline dark:text-blue-400"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative mt-1.5">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
                  <Lock className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/15 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:focus:border-blue-500"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="group relative flex w-full min-h-[44px] items-center justify-center rounded-xl bg-blue-600 py-3 px-4 text-sm font-semibold text-white transition-all duration-150 hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 disabled:opacity-60 dark:bg-blue-500 dark:hover:bg-blue-600"
              >
                {loading ? (
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <>
                    <span>
                      {activeRolePreset ? `Sign in as ${activeRolePreset.shortLabel}` : 'Sign In'}
                    </span>
                    <ArrowRight className="ml-2 h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Mobile Legal Footer */}
          <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5 text-xs text-slate-400 dark:border-slate-900 lg:hidden">
            <span>© 2026 TaskFlow AI Inc.</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="hover:text-slate-700 dark:hover:text-slate-200"
              >
                Privacy
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="hover:text-slate-700 dark:hover:text-slate-200"
              >
                Terms
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Inline Privacy / Terms Modal */}
      <AnimatePresence>
        {legalModal && (
          <div
            key="login-legal-modal"
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="legal-modal-title"
          >
            <div
              className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs"
              onClick={() => setLegalModal(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.15 }}
              className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <h3 id="legal-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                  {legalModal === 'privacy' ? 'Workspace Privacy Notice' : 'Workspace Terms of Service'}
                </h3>
                <button
                  type="button"
                  onClick={() => setLegalModal(null)}
                  aria-label="Close modal"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {legalModal === 'privacy'
                  ? 'TaskFlow AI stores workspace sessions, projects, tasks, and chat threads locally in your browser or on your connected enterprise backend. AI assistant requests are routed securely through the server endpoint without exposing API credentials to the browser.'
                  : 'Access to TaskFlow AI workspace modules follows organization role policies for Organization Admins, Project Managers, and Developers. Only authorized members invited to your team roster appear in workspace assignments and direct channels.'}
              </p>
              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setLegalModal(null)}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
