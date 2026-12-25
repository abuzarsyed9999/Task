import React from 'react';
import { useSelector } from 'react-redux';
import { Navigate, useNavigate } from 'react-router-dom';
import { RootState } from '../store';
import { ShieldAlert } from 'lucide-react';

import { User } from '../types';

interface RoleRouteGuardProps {
  children: React.ReactNode;
  allowedRoles: Array<User['role']>;
}

export const RoleRouteGuard: React.FC<RoleRouteGuardProps> = ({ children, allowedRoles }) => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useSelector((state: RootState) => state.auth);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const userRole = user?.role;

  if (!userRole || !allowedRoles.includes(userRole)) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center bg-gray-50 p-6 dark:bg-slate-950">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-xl border border-gray-100 dark:border-slate-800 dark:bg-slate-900 transition-all">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400">
            <ShieldAlert size={36} />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Access Denied</h1>
          <p className="mt-3 text-gray-500 dark:text-gray-400">
            You do not have the required permissions to view this page. This section is restricted to{' '}
            <span className="font-semibold text-gray-800 dark:text-gray-200">
              {allowedRoles.map((r) => r.replace('ROLE_', '').replace('_', ' ')).join(', ')}
            </span>
            .
          </p>
          <div className="mt-6">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:bg-blue-500 dark:hover:bg-blue-600"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
