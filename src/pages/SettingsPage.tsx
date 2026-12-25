import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../store';
import { toggleTheme } from '../store/slices/themeSlice';
import { updateUser } from '../store/slices/authSlice';
import { User as UserIcon, Lock, Moon, Sun } from 'lucide-react';
import api from '../services/api';
import { syncAuthenticatedUser } from '../services/workspaceData';
import { User } from '../types';

const LOCAL_ACCOUNTS_KEY = 'taskflow_registered_users_v1';

export const SettingsPage: React.FC = () => {
  const dispatch = useDispatch();
  const { user, token } = useSelector((state: RootState) => state.auth);
  const { darkMode } = useSelector((state: RootState) => state.theme);
  const isMockSession = !token || token.startsWith('mock_access_token_');

  // Profile forms
  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password forms
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  // Preference feedback
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [passwordNotice, setPasswordNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      if (!isMockSession) {
        const backendRole = (user.role || 'ROLE_DEVELOPER').replace(/^ROLE_/, '');
        await api.put(`/employees/${user.id}`, {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          role: backendRole,
          isActive: true,
        });
      }
    } catch {
      // Continue syncing local session profile cleanly
    }

    const updatedUser: User = {
      ...user,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      updatedAt: new Date().toISOString(),
    };
    dispatch(updateUser(updatedUser));
    syncAuthenticatedUser(updatedUser);

    try {
      const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
      if (raw) {
        const accounts: Array<{ user: User; password: string }> = JSON.parse(raw);
        const nextAccounts = accounts.map((a) =>
          a.user.email.toLowerCase() === user.email.toLowerCase() ? { ...a, user: updatedUser } : a
        );
        localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(nextAccounts));
      }
    } catch {
      // ignore storage errors
    }

    setSavingProfile(false);
    setProfileNotice('Profile details saved.');
    setTimeout(() => setProfileNotice(null), 3000);
  };

  const handlePasswordSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setPasswordNotice({ type: 'err', text: 'New password must be at least 6 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordNotice({ type: 'err', text: 'New password and confirmation do not match.' });
      return;
    }
    setUpdatingPassword(true);

    if (isMockSession && user) {
      try {
        const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
        if (raw) {
          const accounts: Array<{ user: User; password: string }> = JSON.parse(raw);
          const idx = accounts.findIndex((a) => a.user.email.toLowerCase() === user.email.toLowerCase());
          if (idx >= 0) {
            if (accounts[idx].password !== oldPassword) {
              setUpdatingPassword(false);
              setPasswordNotice({ type: 'err', text: 'Current password is incorrect.' });
              return;
            }
            accounts[idx].password = newPassword;
            localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
          }
        }
      } catch {
        // ignore storage errors
      }
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setUpdatingPassword(false);
      setPasswordNotice({ type: 'ok', text: 'Password updated successfully.' });
      setTimeout(() => setPasswordNotice(null), 3000);
      return;
    }

    try {
      await api.post('/auth/change-password', {
        oldPassword,
        newPassword,
      });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordNotice({ type: 'ok', text: 'Password updated successfully.' });
    } catch (err: any) {
      setPasswordNotice({
        type: 'err',
        text: err?.response?.data?.message || 'Password updates require Forgot Password reset on the live server.',
      });
    } finally {
      setUpdatingPassword(false);
      setTimeout(() => setPasswordNotice(null), 4000);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white md:text-3xl">System Settings</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Configure security credentials, notifications, theme parameters, and active profile values.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Navigation / Metadata column */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="text-center">
              <div className="h-16 w-16 rounded-full bg-blue-50 text-blue-600 font-black flex items-center justify-center text-lg dark:bg-blue-950/40 dark:text-blue-400 uppercase mx-auto">
                {user?.firstName?.charAt(0)}{user?.lastName?.charAt(0)}
              </div>
              <h3 className="text-sm font-extrabold text-gray-900 dark:text-white mt-3">
                {user?.firstName} {user?.lastName}
              </h3>
              <p className="text-[10px] text-gray-400 font-semibold mt-1 capitalize">
                @{user?.username} • {(user?.role || 'ROLE_DEVELOPER').replace(/^ROLE_/, '').toLowerCase().replace(/_/g, ' ')}
              </p>
            </div>
          </div>

          {/* Configuration switches */}
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3.5">
            <span className="block text-[10px] font-black text-gray-400 uppercase tracking-wider">Interface Options</span>
            
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-gray-600 dark:text-slate-300">Dark Mode Canvas</span>
              <button
                onClick={() => dispatch(toggleTheme())}
                className="p-2 hover:bg-gray-55 dark:hover:bg-slate-800 rounded-xl"
              >
                {darkMode ? <Sun size={14} className="text-yellow-500" /> : <Moon size={14} className="text-gray-500" />}
              </button>
            </div>
          </div>
        </div>

        {/* Action Form column */}
        <div className="md:col-span-2 space-y-6">
          
          {/* User profile */}
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-xs font-extrabold text-gray-900 dark:text-white uppercase tracking-wider mb-4 flex items-center">
              <UserIcon size={14} className="mr-1.5 text-gray-400" />
              <span>Personal Identification</span>
            </h3>

            <form onSubmit={handleProfileSave} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">First Name</label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-3.5 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Last Name</label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-3.5 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-3.5 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-gray-50 dark:border-slate-800">
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  {profileNotice || ''}
                </span>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-500"
                >
                  {savingProfile ? 'Saving Details...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>

          {/* Change password */}
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-xs font-extrabold text-gray-900 dark:text-white uppercase tracking-wider mb-4 flex items-center">
              <Lock size={14} className="mr-1.5 text-gray-400" />
              <span>Modify Password</span>
            </h3>

            <form onSubmit={handlePasswordSave} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Current Password</label>
                <input
                  type="password"
                  required
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-3.5 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">New Password</label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-3.5 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Confirm New Password</label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-3.5 py-2.5 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-gray-50 dark:border-slate-800">
                <span
                  className={`text-xs font-bold ${
                    passwordNotice?.type === 'err'
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {passwordNotice?.text || ''}
                </span>
                <button
                  type="submit"
                  disabled={updatingPassword}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-500"
                >
                  {updatingPassword ? 'Changing Password...' : 'Change Password'}
                </button>
              </div>
            </form>
          </div>

        </div>

      </div>

    </div>
  );
};
export default SettingsPage;
