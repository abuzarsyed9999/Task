import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Provider, useSelector } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { store, RootState } from './store';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Login } from './pages/auth/Login';
import { Register } from './pages/auth/Register';
import { ForgotPassword } from './pages/auth/ForgotPassword';
import { ResetPassword } from './pages/auth/ResetPassword';
import { VerifyEmail } from './pages/auth/VerifyEmail';
import { Dashboard } from './pages/Dashboard';
import { MainLayout } from './components/MainLayout';
import { Projects } from './pages/Projects';
import { ProjectDetail } from './pages/ProjectDetail';
import { Tasks } from './pages/Tasks';
import { KanbanBoard } from './pages/KanbanBoard';
import { Calendar } from './pages/Calendar';
import { ChatInterface } from './pages/ChatInterface';
import { AiAssistantPanel } from './pages/AiAssistantPanel';
import { ReportsPage } from './pages/ReportsPage';
import { Team } from './pages/Team';
import { SettingsPage } from './pages/SettingsPage';

// Create a React Query client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const ThemeSync: React.FC = () => {
  const darkMode = useSelector((state: RootState) => state.theme.darkMode);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    document.documentElement.style.colorScheme = darkMode ? 'dark' : 'light';
  }, [darkMode]);

  return null;
};

export default function App() {
  return (
    <Provider store={store}>
      <ThemeSync />
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Routes>
            {/* Authenticated Application Routes with Central Shell Layout */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <MainLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="projects" element={<Projects />} />
              <Route path="projects/:projectId" element={<ProjectDetail />} />
              <Route path="tasks" element={<Tasks />} />
              <Route path="kanban" element={<KanbanBoard />} />
              <Route path="calendar" element={<Calendar />} />
              <Route path="chat" element={<ChatInterface />} />
              <Route path="ai-assistant" element={<AiAssistantPanel />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="team" element={<Team />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            {/* Public Auth Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/verify-email" element={<VerifyEmail />} />

            {/* Fallback wildcard redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </QueryClientProvider>
    </Provider>
  );
}

