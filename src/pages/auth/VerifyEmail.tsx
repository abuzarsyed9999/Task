import React, { useEffect, useState, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { CheckCircle, XCircle, RefreshCw, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';

export const VerifyEmail: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const hasRequested = useRef(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const performVerification = async () => {
      if (!token) {
        setError('Verification token is missing in the URL.');
        setLoading(false);
        return;
      }

      try {
        const response = await api.post(`/auth/verify-email?token=${encodeURIComponent(token)}`);
        setSuccess(response.data.message || 'Email verified successfully!');
        setLoading(false);
      } catch (err: any) {
        setError(err.response?.data?.message || 'Verification failed. The token may be invalid or expired.');
        setLoading(false);
      }
    };

    if (!hasRequested.current) {
      hasRequested.current = true;
      performVerification();
    }
  }, [token]);

  return (
    <div className="flex min-h-screen w-screen items-center justify-center bg-gray-50 px-6 dark:bg-slate-950">
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-xl border border-gray-100 dark:border-slate-800 dark:bg-slate-900"
      >
        {loading && (
          <div className="space-y-4 py-6">
            <RefreshCw className="mx-auto h-12 w-12 animate-spin text-blue-600 dark:text-blue-400" />
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Verifying your email...</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Please wait while we validate your security token.
            </p>
          </div>
        )}

        {!loading && success && (
          <div className="space-y-4 py-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
              <CheckCircle size={36} />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Email Verified!</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Thank you! Your email address has been verified successfully. You can now log into your account.
            </p>
            <div className="pt-4">
              <Link
                to="/login"
                className="inline-flex w-full items-center justify-center rounded-xl bg-blue-600 py-3.5 px-4 text-sm font-semibold text-white shadow-md hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
              >
                Sign In
                <ArrowRight className="ml-2 h-4.5 w-4.5" />
              </Link>
            </div>
          </div>
        )}

        {!loading && error && (
          <div className="space-y-4 py-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-400">
              <XCircle size={36} />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Verification Failed</h2>
            <p className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Please try registering again or contact your administrator if this issue persists.
            </p>
            <div className="pt-4">
              <Link
                to="/login"
                className="inline-flex w-full items-center justify-center rounded-xl border border-gray-200 bg-white py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
              >
                Back to Login
              </Link>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
