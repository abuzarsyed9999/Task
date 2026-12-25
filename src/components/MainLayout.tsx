import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { logout } from '../store/slices/authSlice';
import { toggleTheme } from '../store/slices/themeSlice';
import { RootState } from '../store';
import {
  LayoutDashboard,
  Briefcase,
  CheckSquare,
  Trello,
  Calendar as CalendarIcon,
  MessageSquare,
  Sparkles,
  BarChart3,
  Users,
  Settings,
  ChevronLeft,
  ChevronRight,
  Menu,
  Search,
  Bell,
  Sun,
  Moon,
  LogOut,
  User as UserIcon,
  Shield,
  CheckCircle2,
  X,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import api from '../services/api';
import { Notification, Project, Task } from '../types';
import { listProjects, listTasks } from '../services/workspaceData';

export const MainLayout: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [searchProjects, setSearchProjects] = useState<Project[]>([]);
  const [searchTasks, setSearchTasks] = useState<Task[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const { user, token } = useSelector((state: RootState) => state.auth);
  const { darkMode } = useSelector((state: RootState) => state.theme);
  const isMockSession = !token || token.startsWith('mock_access_token_');

  // Keep global search index synced with workspace data
  useEffect(() => {
    const syncSearchData = async () => {
      const [projs, tks] = await Promise.all([listProjects(), listTasks()]);
      setSearchProjects(projs);
      setSearchTasks(tks);
    };
    syncSearchData();
    window.addEventListener('taskflow:workspace-updated', syncSearchData);
    return () => window.removeEventListener('taskflow:workspace-updated', syncSearchData);
  }, [user]);

  // Fetch notifications (unwrapping Spring Page<NotificationDto>) with single reference fallback
  useEffect(() => {
    const loadReferenceFallback = async () => {
      const projs = await listProjects();
      const refName = projs[0]?.name || 'Reference Workspace Project';
      const fallback: Notification[] = [
        {
          id: 1,
          userId: user?.id || 1,
          title: 'Workspace Reference Guide',
          message: `Explore "${refName}" or create your own projects and tasks anytime.`,
          type: 'SYSTEM',
          isRead: false,
          createdAt: new Date().toISOString(),
        },
      ];
      setNotifications(fallback);
      setUnreadCount(1);
    };

    const fetchNotifications = async () => {
      if (isMockSession) {
        await loadReferenceFallback();
        return;
      }
      try {
        const response = await api.get('/notifications');
        const list: Notification[] = Array.isArray(response.data)
          ? response.data
          : Array.isArray(response.data?.content)
          ? response.data.content
          : [];
        setNotifications(list);
        setUnreadCount(list.filter((n) => !n.isRead).length);
      } catch {
        await loadReferenceFallback();
      }
    };
    fetchNotifications();
  }, [user, isMockSession]);

  const markAllAsRead = async () => {
    if (!isMockSession) {
      try {
        await api.patch('/notifications/read-all');
      } catch {
        // Update local state cleanly
      }
    }
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  const markAsRead = async (id: number) => {
    const target = notifications.find((n) => n.id === id);
    if (!target || target.isRead) return;
    if (!isMockSession) {
      try {
        await api.patch(`/notifications/${id}/read`);
      } catch {
        // Update local state cleanly
      }
    }
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((prev) => Math.max(0, prev - 1));
  };

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const matchedProjects = trimmedQuery
    ? searchProjects
        .filter(
          (p) =>
            p.name.toLowerCase().includes(trimmedQuery) ||
            (p.description || '').toLowerCase().includes(trimmedQuery) ||
            (p.repoSlug || '').toLowerCase().includes(trimmedQuery)
        )
        .slice(0, 4)
    : [];
  const matchedTasks = trimmedQuery
    ? searchTasks
        .filter(
          (t) =>
            t.title.toLowerCase().includes(trimmedQuery) ||
            `#${t.issueNumber || t.id}`.includes(trimmedQuery) ||
            (t.projectName || '').toLowerCase().includes(trimmedQuery)
        )
        .slice(0, 5)
    : [];

  const sidebarItems = [
    { label: 'Dashboard', path: '/', icon: LayoutDashboard },
    { label: 'Projects', path: '/projects', icon: Briefcase },
    { label: 'Tasks', path: '/tasks', icon: CheckSquare },
    { label: 'Kanban', path: '/kanban', icon: Trello },
    { label: 'Calendar', path: '/calendar', icon: CalendarIcon },
    { label: 'Chat', path: '/chat', icon: MessageSquare },
    { label: 'AI Assistant', path: '/ai-assistant', icon: Sparkles },
    { label: 'Reports', path: '/reports', icon: BarChart3 },
    { label: 'Team', path: '/team', icon: Users },
    { label: 'Settings', path: '/settings', icon: Settings },
  ];

  // Breadcrumbs generation
  const getBreadcrumbs = () => {
    const paths = location.pathname.split('/').filter(x => x);
    const breadcrumbs = [{ label: 'Home', path: '/' }];
    
    let currentPath = '';
    paths.forEach((p, idx) => {
      currentPath += `/${p}`;
      const label = p.charAt(0).toUpperCase() + p.slice(1).replace('-', ' ');
      breadcrumbs.push({ label, path: currentPath });
    });

    if (location.pathname === '/') {
      return [{ label: 'Dashboard', path: '/' }];
    }
    return breadcrumbs;
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-gray-50 text-gray-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      
      {/* SIDEBAR NAVIGATION */}
      <motion.aside
        animate={{ width: sidebarCollapsed ? '72px' : '260px' }}
        transition={{ duration: 0.25, ease: 'easeInOut' }}
        className="relative z-20 flex h-full flex-col border-r border-gray-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 shrink-0"
      >
        {/* Sidebar Header Logo */}
        <div className="flex h-16 items-center justify-between px-4">
          <Link to="/" className="flex items-center space-x-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white dark:bg-blue-500 shadow-md shadow-blue-500/15">
              <CheckCircle2 size={20} />
            </div>
            {!sidebarCollapsed && (
              <motion.span
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                className="text-lg font-bold tracking-tight bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent dark:from-blue-400 dark:to-indigo-400"
              >
                TaskFlow AI
              </motion.span>
            )}
          </Link>
          
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="hidden sm:flex h-7 w-7 items-center justify-center rounded-lg border border-gray-100 bg-white text-gray-500 shadow-xs hover:bg-gray-50 hover:text-gray-900 dark:border-slate-800 dark:bg-slate-850 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            {sidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        </div>

        {/* Sidebar Navigation Items */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4 scrollbar-thin">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path || 
              (item.path !== '/' && location.pathname.startsWith(item.path));
            
            return (
              <Link
                key={item.label}
                to={item.path}
                className={`group flex items-center rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-150 ${
                  isActive
                    ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400'
                    : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-200'
                }`}
              >
                <Icon
                  size={19}
                  className={`shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                    isActive ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 group-hover:text-gray-600 dark:text-slate-500 dark:group-hover:text-slate-300'
                  }`}
                />
                {!sidebarCollapsed && (
                  <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="ml-3 truncate"
                  >
                    {item.label}
                  </motion.span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer User Card */}
        <div className="border-t border-gray-200 p-3 dark:border-slate-800">
          <div className="flex items-center justify-between">
            {!sidebarCollapsed ? (
              <div className="flex items-center space-x-3 overflow-hidden">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-600 dark:bg-blue-900/40 dark:text-blue-400">
                  {user?.firstName?.charAt(0) || 'U'}
                </div>
                <div className="truncate text-left">
                  <p className="text-xs font-bold leading-none truncate dark:text-white">
                    {user?.firstName} {user?.lastName}
                  </p>
                  <p className="mt-1 text-[10px] text-gray-400 leading-none truncate capitalize">
                    {user?.role?.replace('ROLE_', '').toLowerCase().replace('_', ' ')}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-600 dark:bg-blue-900/40 dark:text-blue-400">
                {user?.firstName?.charAt(0) || 'U'}
              </div>
            )}
          </div>
        </div>
      </motion.aside>

      {/* MAIN CONTAINER */}
      <div className="flex h-full flex-1 flex-col overflow-hidden">
        
        {/* TOP NAVBAR */}
        <header className="sticky top-0 z-10 flex h-16 w-full items-center justify-between border-b border-gray-200 bg-white px-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/80 dark:backdrop-blur-md">
          {/* Breadcrumbs / Search Bar */}
          <div className="flex items-center space-x-4 flex-1">
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="sm:hidden text-gray-500 hover:text-gray-900 dark:hover:text-white"
            >
              <Menu size={20} />
            </button>

            {/* Breadcrumbs */}
            <div className="hidden md:flex items-center space-x-1.5 text-xs text-gray-400 font-semibold dark:text-slate-500">
              {getBreadcrumbs().map((b, idx, arr) => (
                <React.Fragment key={b.path}>
                  {idx > 0 && <span>/</span>}
                  <Link
                    to={b.path}
                    className={`hover:text-blue-600 dark:hover:text-blue-400 transition-colors ${
                      idx === arr.length - 1 ? 'text-gray-800 dark:text-white font-bold' : ''
                    }`}
                  >
                    {b.label}
                  </Link>
                </React.Fragment>
              ))}
            </div>

            {/* Global Search Bar */}
            <div className="relative max-w-md w-full ml-0 md:ml-4">
              <Search className="absolute top-2.5 left-3 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search projects or tasks..."
                value={searchQuery}
                onFocus={() => setShowSearchResults(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setShowSearchResults(false);
                  }
                }}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSearchResults(true);
                }}
                className="w-full rounded-xl border border-gray-200 bg-gray-50/50 py-2 pl-9 pr-8 text-xs font-medium outline-none transition-all placeholder:text-gray-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/10 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-500 dark:focus:bg-slate-900"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setShowSearchResults(false);
                  }}
                  aria-label="Clear search"
                  className="absolute top-2 right-2.5 text-gray-400 hover:text-gray-600 dark:hover:text-slate-200"
                >
                  <X size={14} />
                </button>
              )}

              <AnimatePresence>
                {showSearchResults && trimmedQuery.length > 0 && (
                  <React.Fragment key="search-results-portal">
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setShowSearchResults(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.12 }}
                      className="absolute left-0 right-0 mt-2 z-40 rounded-2xl border border-gray-100 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900"
                    >
                      {matchedProjects.length === 0 && matchedTasks.length === 0 ? (
                        <div className="px-3 py-4 text-center text-xs text-gray-400">
                          No matching projects or tasks for &ldquo;{searchQuery}&rdquo;
                        </div>
                      ) : (
                        <div className="max-h-72 overflow-y-auto space-y-2 scrollbar-thin">
                          {matchedProjects.length > 0 && (
                            <div>
                              <span className="block px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-gray-400">
                                Projects
                              </span>
                              {matchedProjects.map((p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => {
                                    setShowSearchResults(false);
                                    setSearchQuery('');
                                    navigate(`/projects/${p.id}`);
                                  }}
                                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-gray-800 hover:bg-gray-50 dark:text-slate-200 dark:hover:bg-slate-800/60"
                                >
                                  <span className="flex items-center space-x-2 truncate">
                                    <Briefcase size={13} className="text-blue-500 shrink-0" />
                                    <span className="truncate">{p.name}</span>
                                  </span>
                                  <span className="ml-2 text-[10px] font-bold text-gray-400 shrink-0">
                                    {p.status}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}

                          {matchedTasks.length > 0 && (
                            <div>
                              <span className="block px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-gray-400">
                                Tasks
                              </span>
                              {matchedTasks.map((t) => (
                                <button
                                  key={t.id}
                                  type="button"
                                  onClick={() => {
                                    setShowSearchResults(false);
                                    setSearchQuery('');
                                    navigate(t.projectId ? `/projects/${t.projectId}` : '/tasks');
                                  }}
                                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-gray-800 hover:bg-gray-50 dark:text-slate-200 dark:hover:bg-slate-800/60"
                                >
                                  <span className="flex items-center space-x-2 truncate">
                                    <CheckSquare size={13} className="text-emerald-500 shrink-0" />
                                    <span className="font-mono text-[10px] text-gray-400 shrink-0">
                                      #{t.issueNumber || t.id}
                                    </span>
                                    <span className="truncate">{t.title}</span>
                                  </span>
                                  <span className="ml-2 text-[10px] font-bold text-gray-400 shrink-0">
                                    {t.status}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </motion.div>
                  </React.Fragment>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Right actions */}
          <div className="flex items-center space-x-3.5 ml-4">
            
            {/* Theme Toggle */}
            <button
              onClick={() => dispatch(toggleTheme())}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-gray-100 bg-white text-gray-500 shadow-xs hover:bg-gray-50 hover:text-gray-900 dark:border-slate-850 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
              aria-label="Toggle Theme"
            >
              {darkMode ? <Sun size={17} className="text-yellow-400" /> : <Moon size={17} />}
            </button>

            {/* Notification Bell with Badge */}
            <div className="relative">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-gray-100 bg-white text-gray-500 shadow-xs hover:bg-gray-50 hover:text-gray-900 dark:border-slate-850 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <Bell size={17} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white shadow-xs animate-pulse">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Dropdown Panel */}
              <AnimatePresence>
                {showNotifications && (
                  <React.Fragment key="notifications-dropdown-portal">
                    <div className="fixed inset-0 z-30" onClick={() => setShowNotifications(false)} />
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 mt-2.5 z-40 w-80 rounded-2xl border border-gray-100 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2.5 dark:border-slate-800">
                        <span className="text-xs font-bold text-gray-900 dark:text-white">Notifications</span>
                        {unreadCount > 0 && (
                          <button
                            onClick={markAllAsRead}
                            className="text-[10px] font-semibold text-blue-600 hover:text-blue-500 dark:text-blue-400"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>

                      <div className="max-h-72 overflow-y-auto py-1 scrollbar-thin">
                        {notifications.length === 0 ? (
                          <div className="py-8 text-center text-xs text-gray-400">
                            No notifications yet
                          </div>
                        ) : (
                          notifications.map((n) => (
                            <div
                              key={n.id}
                              onClick={() => markAsRead(n.id)}
                              className={`flex flex-col p-3 rounded-xl cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-800/50 transition-colors ${
                                !n.isRead ? 'bg-blue-50/30 dark:bg-blue-950/10 font-medium' : ''
                              }`}
                            >
                              <div className="flex items-start justify-between">
                                <span className="text-xs font-bold text-gray-800 dark:text-slate-200">{n.title}</span>
                                {!n.isRead && <span className="h-2 w-2 rounded-full bg-blue-500 shrink-0 mt-1" />}
                              </div>
                              <p className="mt-1 text-xs text-gray-500 dark:text-slate-400 leading-normal">{n.message}</p>
                              <span className="mt-1.5 text-[9px] text-gray-400 font-mono">
                                {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </motion.div>
                  </React.Fragment>
                )}
              </AnimatePresence>
            </div>

            <div className="h-5 w-px bg-gray-200 dark:bg-slate-800" />

            {/* User Dropdown Selector */}
            <div className="relative">
              <button
                onClick={() => setShowUserDropdown(!showUserDropdown)}
                className="flex items-center space-x-2 focus:outline-none"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 font-bold text-blue-600 dark:bg-blue-900/50 dark:text-blue-400 shadow-inner">
                  {user?.firstName?.charAt(0) || 'U'}
                </div>
              </button>

              <AnimatePresence>
                {showUserDropdown && (
                  <React.Fragment key="user-dropdown-portal">
                    <div className="fixed inset-0 z-30" onClick={() => setShowUserDropdown(false)} />
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 mt-2.5 z-40 w-56 rounded-2xl border border-gray-100 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="border-b border-gray-100 px-3 py-2.5 dark:border-slate-800">
                        <p className="text-xs font-bold text-gray-900 dark:text-white">
                          {user?.firstName} {user?.lastName}
                        </p>
                        <p className="text-[10px] text-gray-400 truncate mt-0.5">{user?.email}</p>
                      </div>

                      <div className="py-1">
                        <Link
                          to="/settings"
                          onClick={() => setShowUserDropdown(false)}
                          className="flex items-center px-3 py-2 text-xs font-semibold text-gray-600 rounded-xl hover:bg-gray-50 hover:text-gray-900 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-200"
                        >
                          <UserIcon size={14} className="mr-2" />
                          My Profile
                        </Link>
                        <Link
                          to="/settings"
                          onClick={() => setShowUserDropdown(false)}
                          className="flex items-center px-3 py-2 text-xs font-semibold text-gray-600 rounded-xl hover:bg-gray-50 hover:text-gray-900 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-200"
                        >
                          <Shield size={14} className="mr-2" />
                          Security Settings
                        </Link>
                      </div>

                      <div className="border-t border-gray-100 pt-1 dark:border-slate-800">
                        <button
                          onClick={handleLogout}
                          className="flex w-full items-center px-3 py-2 text-xs font-semibold text-red-600 rounded-xl hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/20 dark:hover:text-red-400"
                        >
                          <LogOut size={14} className="mr-2" />
                          Sign Out
                        </button>
                      </div>
                    </motion.div>
                  </React.Fragment>
                )}
              </AnimatePresence>
            </div>

          </div>
        </header>

        {/* CONTENT VIEWPORT */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8 scrollbar-thin">
          <Outlet />
        </main>
      </div>

    </div>
  );
};
export default MainLayout;
