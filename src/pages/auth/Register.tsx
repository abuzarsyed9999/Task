import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { toggleTheme } from '../../store/slices/themeSlice';
import { RootState } from '../../store';
import api from '../../services/api';
import { Mail, Lock, User as UserIcon, Building, Globe, Sun, Moon, ArrowRight, ShieldCheck, AlertCircle, CheckCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { syncAuthenticatedUser } from '../../services/workspaceData';
import type { User } from '../../types';

const LOCAL_ACCOUNTS_KEY = 'taskflow_registered_users_v1';

export const Register: React.FC = () => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [domain, setDomain] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { darkMode } = useSelector((state: RootState) => state.theme);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const trimmedEmail = email.trim();
    if (!firstName.trim() || !lastName.trim() || !trimmedEmail || !password || !organizationName.trim() || !domain.trim()) {
      setError('Please fill in all required fields.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);

    try {
      const response = await api.post('/auth/register', {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: trimmedEmail,
        username: username.trim() || trimmedEmail.split('@')[0],
        password,
        organizationName: organizationName.trim(),
        domain: domain.trim(),
      });

      setSuccessMsg(response.data.message || 'Registration successful! A verification email has been sent.');
      setLoading(false);
    } catch (err: any) {
      const status = err?.response?.status;
      if (status && status >= 400 && status < 500) {
        setLoading(false);
        setError(err.response?.data?.message || 'Failed to register. Please check your details and try again.');
        return;
      }

      // Offline preview fallback: persist local account so user can immediately sign in
      try {
        const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
        const accounts: Array<{ user: User; password: string }> = raw ? JSON.parse(raw) : [];
        if (accounts.some((a) => a.user.email.toLowerCase() === trimmedEmail.toLowerCase())) {
          setLoading(false);
          setError('An account with this email is already registered.');
          return;
        }
        const nowIso = new Date().toISOString();
        const newUser: User = syncAuthenticatedUser({
          id: Date.now(),
          username: username.trim() || trimmedEmail.split('@')[0],
          email: trimmedEmail,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          role: 'ROLE_ORGANIZATION_ADMIN',
          organizationId: 1,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        accounts.push({ user: newUser, password });
        localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
        setSuccessMsg('Account created for workspace preview! You can sign in right away.');
      } catch {
        setError('Unable to save registration locally. Please try again.');
      } finally {
        setLoading(false);
      }
    }
  };

  if (successMsg) {
    return (
      <div className="flex min-h-screen w-screen items-center justify-center bg-gray-50 p-6 dark:bg-slate-950">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-xl border border-gray-100 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
            <CheckCircle size={36} />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Verify Your Email</h2>
          <p className="mt-4 text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
            {successMsg}
          </p>
          <p className="mt-2 text-xs text-gray-400 dark:text-gray-500">
            Please check your spam folder if you do not receive the email within a couple of minutes.
          </p>
          <div className="mt-6 pt-2">
            <Link
              to="/login"
              className="inline-flex w-full items-center justify-center rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white shadow-md hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
            >
              Go to Login
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-screen overflow-hidden bg-gray-50 text-gray-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      {/* visual banner */}
      <div className="relative hidden w-1/2 flex-col justify-between bg-[#0B1220] p-12 text-white border-r border-slate-800/80 lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(148,163,184,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.06)_1px,transparent_1px)] bg-[size:44px_44px]"
        />

        <div className="relative z-10 flex items-center space-x-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-bold tracking-tight">TaskFlow AI</span>
        </div>

        <div className="relative z-10 my-auto max-w-md space-y-5">
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-white lg:text-5xl [text-wrap:balance]">
            Empower your team.
          </h1>
          <p className="text-base leading-relaxed text-slate-300">
            Create an organization, define projects, manage deadlines, and streamline sprint delivery across Admin, Project Manager, and Developer roles.
          </p>
        </div>

        <div className="relative z-10 flex justify-between text-xs text-slate-400">
          <span>© 2026 TaskFlow AI Inc.</span>
        </div>
      </div>

      {/* form block */}
      <div className="flex w-full flex-col justify-start overflow-y-auto px-6 py-12 lg:w-1/2 lg:px-16 xl:px-24">
        {/* Theme Toggle */}
        <div className="absolute top-6 right-6 z-20">
          <button
            onClick={() => dispatch(toggleTheme())}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-white shadow-sm transition-colors hover:bg-gray-100 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800"
          >
            {darkMode ? <Sun className="h-5 w-5 text-yellow-400" /> : <Moon className="h-5 w-5 text-gray-600" />}
          </button>
        </div>

        <div className="mx-auto w-full max-w-lg pt-4 lg:pt-8">
          <div className="space-y-2 mb-6">
            <h2 className="text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white">
              Create an organization
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-blue-600 hover:text-blue-500 dark:text-blue-400">
                Sign in instead
              </Link>
            </p>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 flex items-start space-x-2 rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950/20 dark:text-red-400 border border-red-100 dark:border-red-900/30"
            >
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span className="font-medium">{error}</span>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                  First Name *
                </label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="mt-1.5 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-900 shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:focus:border-blue-500"
                  placeholder="John"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                  Last Name *
                </label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="mt-1.5 block w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-900 shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:focus:border-blue-500"
                  placeholder="Doe"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                  Username (optional)
                </label>
                <div className="relative mt-1.5">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                    <UserIcon className="h-4.5 w-4.5 text-gray-400" />
                  </div>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="block w-full rounded-xl border border-gray-200 bg-white pl-9 pr-4 py-2.5 text-sm text-gray-900 shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                    placeholder="johndoe"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                  Email Address *
                </label>
                <div className="relative mt-1.5">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                    <Mail className="h-4.5 w-4.5 text-gray-400" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="block w-full rounded-xl border border-gray-200 bg-white pl-9 pr-4 py-2.5 text-sm text-gray-900 shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                    placeholder="john@company.com"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                Password *
              </label>
              <div className="relative mt-1.5">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <Lock className="h-4.5 w-4.5 text-gray-400" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full rounded-xl border border-gray-200 bg-white pl-9 pr-4 py-2.5 text-sm text-gray-900 shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                  placeholder="Min. 6 characters"
                />
              </div>
            </div>

            <div className="border-t border-gray-100 pt-4 dark:border-slate-900">
              <h3 className="text-sm font-bold text-gray-800 dark:text-slate-200 mb-3">Organization Info</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                    Organization Name *
                  </label>
                  <div className="relative mt-1.5">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                      <Building className="h-4.5 w-4.5 text-gray-400" />
                    </div>
                    <input
                      type="text"
                      required
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      className="block w-full rounded-xl border border-gray-200 bg-white pl-9 pr-4 py-2.5 text-sm text-gray-900 shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                      placeholder="Acme Corp"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                    Corporate Domain *
                  </label>
                  <div className="relative mt-1.5">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                      <Globe className="h-4.5 w-4.5 text-gray-400" />
                    </div>
                    <input
                      type="text"
                      required
                      value={domain}
                      onChange={(e) => setDomain(e.target.value)}
                      className="block w-full rounded-xl border border-gray-200 bg-white pl-9 pr-4 py-2.5 text-sm text-gray-900 shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                      placeholder="acme.com"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={loading}
                className="group relative flex w-full items-center justify-center rounded-xl bg-blue-600 py-3 px-4 text-sm font-semibold text-white shadow-md transition-all hover:bg-blue-700 hover:shadow-lg disabled:opacity-60 dark:bg-blue-500 dark:hover:bg-blue-600"
              >
                {loading ? (
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <>
                    Create Account
                    <ArrowRight className="ml-2 h-4.5 w-4.5 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
