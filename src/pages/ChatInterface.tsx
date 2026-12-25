import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { RootState } from '../store';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import {
  AtSign,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Hash,
  ListTodo,
  Menu,
  MessageSquare,
  Pencil,
  Reply,
  Search,
  Send,
  Smile,
  Trash2,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import api from '../services/api';
import { listEmployees, listProjects, listTasks } from '../services/workspaceData';
import { ChatMessage, MessageReaction, Project, Task, User } from '../types';

type ChannelTab = 'team' | 'project' | 'direct';

interface ActiveChannel {
  tab: ChannelTab;
  id: number;
}

interface TeamChannelDef {
  id: number;
  name: string;
  description: string;
}

const TEAM_CHANNELS: TeamChannelDef[] = [
  {
    id: 1,
    name: 'general',
    description: 'Workspace-wide announcements, blockers, and daily coordination',
  },
  {
    id: 2,
    name: 'engineering',
    description: 'Pull requests, releases, architecture, and technical updates',
  },
];

const QUICK_EMOJIS = ['👍', '❤️', '🚀', '🔥', '🎉', '👀', '✅', '💡'];
const CHAT_STORAGE_KEY = 'taskflow_chat_messages_v1';
const CUSTOM_CHANNELS_KEY = 'taskflow_custom_channels_v1';

let lastUniqueMsgId = 0;
const createUniqueMsgId = () => {
  const candidate = Math.max(Date.now() * 1000, lastUniqueMsgId + 1);
  lastUniqueMsgId = candidate;
  return candidate;
};

const readChatStore = (): Record<string, ChatMessage[]> => {
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, ChatMessage[]>) : {};
  } catch {
    return {};
  }
};

const writeChatStore = (store: Record<string, ChatMessage[]>, updatedKey?: string) => {
  try {
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(store));
    window.dispatchEvent(new CustomEvent('taskflow:chat-updated', { detail: { key: updatedKey } }));
  } catch {
    // ignore storage quota errors
  }
};

const readCustomTeamChannels = (): TeamChannelDef[] => {
  try {
    const raw = localStorage.getItem(CUSTOM_CHANNELS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TeamChannelDef[]) : [];
  } catch {
    return [];
  }
};

const writeCustomTeamChannels = (channels: TeamChannelDef[]) => {
  try {
    localStorage.setItem(CUSTOM_CHANNELS_KEY, JSON.stringify(channels));
  } catch {
    // ignore storage errors
  }
};

const formatMessageDateLabel = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recent';
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatMessageTime = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const normalizeReaction = (r: MessageReaction): MessageReaction => ({
  ...r,
  userName: r.userName || r.username || 'Member',
});

const renderFormattedContent = (text: string, isSelf: boolean) => {
  const parts = text.split(/(@[\w.-]+|#\d+\b)/g);
  return parts.map((part, idx) => {
    if (/^@[\w.-]+$/.test(part) || /^#\d+$/.test(part)) {
      return (
        <span
          key={idx}
          className={`font-bold underline decoration-dotted underline-offset-2 ${
            isSelf ? 'text-white' : 'text-blue-600 dark:text-blue-400'
          }`}
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
};

export const ChatInterface: React.FC = () => {
  const navigate = useNavigate();
  const { user, token } = useSelector((state: RootState) => state.auth);
  const isMockSession = !token || token.startsWith('mock_access_token_');
  const currentUserId = user?.id || 1;
  const currentActorName =
    `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || user?.username || 'You';

  const [projects, setProjects] = useState<Project[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [workspaceTasks, setWorkspaceTasks] = useState<Task[]>([]);
  const [customTeamChannels, setCustomTeamChannels] = useState<TeamChannelDef[]>(() =>
    readCustomTeamChannels()
  );
  const [showNewChannelForm, setShowNewChannelForm] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const [chatSnapshot, setChatSnapshot] = useState<Record<string, ChatMessage[]>>(() => readChatStore());

  const [activeChannel, setActiveChannel] = useState<ActiveChannel>({ tab: 'team', id: 1 });
  const hasInitializedChannel = useRef(false);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [messageInput, setMessageInput] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  // Interactive features state
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [channelSearch, setChannelSearch] = useState('');
  const [showThreadSearch, setShowThreadSearch] = useState(false);
  const [threadSearch, setThreadSearch] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<number | null>(null);
  const [openReactionPickerId, setOpenReactionPickerId] = useState<number | null>(null);
  const [composerPopover, setComposerPopover] = useState<'emoji' | 'mention' | 'task' | null>(null);

  const [socketConnected, setSocketConnected] = useState(false);
  const stompClientRef = useRef<Client | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  const allTeamChannels = useMemo(
    () => [...TEAM_CHANNELS, ...customTeamChannels],
    [customTeamChannels]
  );

  const getStorageKeyForChannel = useCallback(
    (tab: ChannelTab, id: number): string => {
      if (tab === 'direct') {
        const a = Math.min(currentUserId, id);
        const b = Math.max(currentUserId, id);
        return `dm:${a}:${b}`;
      }
      return `${tab}:${id}`;
    },
    [currentUserId]
  );

  const channelKey = getStorageKeyForChannel(activeChannel.tab, activeChannel.id);

  const loadMeta = useCallback(async () => {
    const [projList, empList, taskList] = await Promise.all([
      listProjects(),
      listEmployees(),
      listTasks(),
    ]);
    setProjects(projList);
    const colleagues = empList.filter((e) => e.id !== user?.id);
    setEmployees(colleagues);
    setWorkspaceTasks(taskList);

    setActiveChannel((prev) => {
      if (!hasInitializedChannel.current) {
        hasInitializedChannel.current = true;
        if (projList.length > 0) {
          return { tab: 'project', id: projList[0].id };
        }
        return { tab: 'team', id: TEAM_CHANNELS[0].id };
      }

      if (prev.tab === 'project' && !projList.some((p) => p.id === prev.id)) {
        return projList.length > 0
          ? { tab: 'project', id: projList[0].id }
          : { tab: 'team', id: TEAM_CHANNELS[0].id };
      }
      if (prev.tab === 'direct' && !colleagues.some((e) => e.id === prev.id)) {
        return projList.length > 0
          ? { tab: 'project', id: projList[0].id }
          : { tab: 'team', id: TEAM_CHANNELS[0].id };
      }
      return prev;
    });
  }, [user?.id]);

  useEffect(() => {
    loadMeta();
    window.addEventListener('taskflow:workspace-updated', loadMeta);
    return () => window.removeEventListener('taskflow:workspace-updated', loadMeta);
  }, [loadMeta]);

  const loadLocalMessagesForKey = useCallback(
    (key: string, tab: ChannelTab = activeChannel.tab, id: number = activeChannel.id): ChatMessage[] => {
      const store = readChatStore();
      const rawList = Array.isArray(store[key])
        ? store[key]
        : tab === 'direct' && Array.isArray(store[`direct:${id}`])
        ? store[`direct:${id}`]
        : [];
      return rawList.map((m) => ({
        ...m,
        reactions: (m.reactions || []).map(normalizeReaction),
      }));
    },
    [activeChannel.id, activeChannel.tab]
  );

  const fetchMessages = useCallback(async () => {
    setLoadingMessages(true);
    try {
      if (isMockSession) {
        setMessages(loadLocalMessagesForKey(channelKey));
        return;
      }

      let endpoint = `/chat/team/${activeChannel.id}`;
      if (activeChannel.tab === 'project') endpoint = `/chat/project/${activeChannel.id}`;
      if (activeChannel.tab === 'direct') endpoint = `/chat/direct/${activeChannel.id}`;

      const response = await api.get(endpoint);
      const list: ChatMessage[] = Array.isArray(response.data)
        ? response.data
        : Array.isArray(response.data?.content)
        ? response.data.content
        : [];
      const normalized = list.map((m) => ({
        ...m,
        reactions: (m.reactions || []).map(normalizeReaction),
      }));
      setMessages(normalized);
    } catch {
      setMessages(loadLocalMessagesForKey(channelKey));
    } finally {
      setLoadingMessages(false);
    }
  }, [activeChannel, channelKey, isMockSession, loadLocalMessagesForKey]);

  useEffect(() => {
    setReplyTo(null);
    setEditingMsgId(null);
    setConfirmDeleteId(null);
    setOpenReactionPickerId(null);
    setThreadSearch('');
    fetchMessages();
  }, [fetchMessages]);

  // Cross-tab & in-app chat synchronization
  useEffect(() => {
    const refreshSnapshot = () => {
      const store = readChatStore();
      setChatSnapshot(store);
      if (isMockSession || !socketConnected) {
        const list = Array.isArray(store[channelKey])
          ? store[channelKey]
          : activeChannel.tab === 'direct' && Array.isArray(store[`direct:${activeChannel.id}`])
          ? store[`direct:${activeChannel.id}`]
          : [];
        setMessages(
          list.map((m) => ({
            ...m,
            reactions: (m.reactions || []).map(normalizeReaction),
          }))
        );
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === CHAT_STORAGE_KEY) {
        refreshSnapshot();
      }
    };

    window.addEventListener('taskflow:chat-updated', refreshSnapshot);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('taskflow:chat-updated', refreshSnapshot);
      window.removeEventListener('storage', handleStorage);
    };
  }, [channelKey, isMockSession, socketConnected]);

  // STOMP WebSocket Connection manager (live backend only)
  useEffect(() => {
    if (!user || isMockSession) {
      setSocketConnected(false);
      return;
    }

    let cancelled = false;
    let stompClient: Client | null = null;
    let pollingInterval: ReturnType<typeof setInterval> | null = null;

    const initSocket = async () => {
      try {
        const probe = await fetch(`/ws/info?t=${Date.now()}`);
        const contentType = probe.headers.get('content-type') || '';
        if (!probe.ok || contentType.includes('text/html')) {
          setSocketConnected(false);
          return;
        }
      } catch {
        setSocketConnected(false);
        return;
      }

      if (cancelled) return;

      stompClient = new Client({
        webSocketFactory: () => new SockJS('/ws'),
        reconnectDelay: 5000,
        heartbeatIncoming: 4000,
        heartbeatOutgoing: 4000,
      });

      stompClient.onConnect = () => {
        setSocketConnected(true);
        stompClientRef.current = stompClient;

        if (stompClient) {
          let topic = `/topic/teams/${activeChannel.id}`;
          if (activeChannel.tab === 'project') topic = `/topic/projects/${activeChannel.id}`;
          if (activeChannel.tab === 'direct') topic = `/topic/direct/${user.id}`;

          stompClient.subscribe(topic, (msg) => {
            try {
              const rawBody = JSON.parse(msg.body) as ChatMessage;
              const body: ChatMessage = {
                ...rawBody,
                reactions: (rawBody.reactions || []).map(normalizeReaction),
              };

              if (activeChannel.tab === 'direct') {
                const matchesThread =
                  (body.senderId === activeChannel.id && body.receiverId === user.id) ||
                  (body.senderId === user.id && body.receiverId === activeChannel.id);
                if (!matchesThread) return;
              }

              setMessages((prev) => {
                const idx = prev.findIndex((m) => m.id === body.id);
                if (idx >= 0) {
                  return prev.map((m) => (m.id === body.id ? body : m));
                }
                return [...prev, body];
              });
            } catch {
              // ignore malformed STOMP frame
            }
          });
        }
      };

      stompClient.onDisconnect = () => {
        setSocketConnected(false);
        stompClientRef.current = null;
      };

      stompClient.onStompError = () => {
        setSocketConnected(false);
      };

      stompClient.activate();

      pollingInterval = setInterval(() => {
        if (!stompClientRef.current) {
          fetchMessages();
        }
      }, 6000);
    };

    void initSocket();

    return () => {
      cancelled = true;
      stompClient?.deactivate();
      stompClientRef.current = null;
      if (pollingInterval) clearInterval(pollingInterval);
    };
  }, [user, isMockSession, activeChannel, fetchMessages]);

  useEffect(() => {
    if (!threadSearch.trim()) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, channelKey, threadSearch]);

  const selectChannel = (tab: ChannelTab, id: number) => {
    setActiveChannel({ tab, id });
    setSidebarOpenMobile(false);
    setComposerPopover(null);
  };

  const persistLocalMessage = (msg: ChatMessage) => {
    const store = readChatStore();
    const existing = Array.isArray(store[channelKey]) ? store[channelKey] : [];
    const updated = [...existing, msg];
    const nextStore = { ...store, [channelKey]: updated };
    writeChatStore(nextStore, channelKey);
    setChatSnapshot(nextStore);
    setMessages(updated);
  };

  const handleSendMessage = async (e?: React.FormEvent, overrideContent?: string) => {
    if (e) e.preventDefault();
    const trimmed = (overrideContent ?? messageInput).trim();
    if (!trimmed || sending) return;

    setSending(true);
    setSendError(null);
    setComposerPopover(null);

    const payload = {
      content: trimmed,
      type: 'TEXT' as const,
      senderId: currentUserId,
      senderName: currentActorName,
      parentMessageId: replyTo?.id,
    };

    try {
      if (socketConnected && stompClientRef.current) {
        let dest = `/app/team/${activeChannel.id}`;
        if (activeChannel.tab === 'project') dest = `/app/project/${activeChannel.id}`;
        if (activeChannel.tab === 'direct') dest = `/app/direct/${activeChannel.id}`;

        stompClientRef.current.publish({
          destination: dest,
          body: JSON.stringify(payload),
        });
        setMessageInput('');
        setReplyTo(null);
        return;
      }

      if (!isMockSession) {
        try {
          let endpoint = `/chat/team/${activeChannel.id}`;
          if (activeChannel.tab === 'project') endpoint = `/chat/project/${activeChannel.id}`;
          if (activeChannel.tab === 'direct') endpoint = `/chat/direct/${activeChannel.id}`;

          const response = await api.post(endpoint, payload);
          const created: ChatMessage = {
            ...response.data,
            reactions: (response.data?.reactions || []).map(normalizeReaction),
          };
          setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
          setMessageInput('');
          setReplyTo(null);
          return;
        } catch {
          // Fall back cleanly to local thread store
        }
      }

      const localMsg: ChatMessage = {
        id: createUniqueMsgId(),
        senderId: currentUserId,
        senderName: currentActorName,
        receiverId: activeChannel.tab === 'direct' ? activeChannel.id : undefined,
        projectId: activeChannel.tab === 'project' ? activeChannel.id : undefined,
        teamId: activeChannel.tab === 'team' ? activeChannel.id : undefined,
        content: trimmed,
        type: 'TEXT',
        parentMessageId: replyTo?.id,
        reactions: [],
        createdAt: new Date().toISOString(),
      };
      persistLocalMessage(localMsg);
      setMessageInput('');
      setReplyTo(null);
    } catch (err: any) {
      setSendError(err?.message || 'Could not send message. Please try again.');
    } finally {
      setSending(false);
      requestAnimationFrame(() => composerRef.current?.focus());
    }
  };

  const handleEmojiReaction = async (messageId: number, emoji: string) => {
    setOpenReactionPickerId(null);
    const targetMsg = messages.find((m) => m.id === messageId);
    const alreadyReacted = Boolean(
      targetMsg?.reactions?.some((r) => r.userId === currentUserId && r.emoji === emoji)
    );

    if (!isMockSession) {
      try {
        const response = alreadyReacted
          ? await api.delete(`/chat/message/${messageId}/reaction`, { params: { emoji } })
          : await api.post(`/chat/message/${messageId}/reaction`, null, { params: { emoji } });

        const updatedMsg: ChatMessage = {
          ...response.data,
          reactions: (response.data?.reactions || []).map(normalizeReaction),
        };
        setMessages((prev) => prev.map((m) => (m.id === messageId ? updatedMsg : m)));
        return;
      } catch {
        // Fallback to local reaction toggle
      }
    }

    const store = readChatStore();
    const baseList = store[channelKey] || messages;
    const nextMessages = baseList.map((m) => {
      if (m.id !== messageId) return m;
      const currentReactions = (m.reactions || []).map(normalizeReaction);
      const hasSelf = currentReactions.some((r) => r.userId === currentUserId && r.emoji === emoji);
      const newReactions = hasSelf
        ? currentReactions.filter((r) => !(r.userId === currentUserId && r.emoji === emoji))
        : [
            ...currentReactions,
            {
              id: createUniqueMsgId(),
              messageId,
              userId: currentUserId,
              userName: currentActorName,
              emoji,
            },
          ];
      return { ...m, reactions: newReactions };
    });

    const nextStore = { ...store, [channelKey]: nextMessages };
    writeChatStore(nextStore, channelKey);
    setChatSnapshot(nextStore);
    setMessages(nextMessages);
  };

  const handleSaveEdit = (messageId: number) => {
    const trimmed = editingText.trim();
    if (!trimmed) return;
    const nowIso = new Date().toISOString();

    const store = readChatStore();
    const baseList = store[channelKey] || messages;
    const nextMessages = baseList.map((m) =>
      m.id === messageId ? { ...m, content: trimmed, editedAt: nowIso } : m
    );
    const nextStore = { ...store, [channelKey]: nextMessages };
    writeChatStore(nextStore, channelKey);
    setChatSnapshot(nextStore);
    setMessages(nextMessages);
    setEditingMsgId(null);
    setEditingText('');
  };

  const handleDeleteMessage = (messageId: number) => {
    const store = readChatStore();
    const baseList = store[channelKey] || messages;
    const nextMessages = baseList.filter((m) => m.id !== messageId);
    const nextStore = { ...store, [channelKey]: nextMessages };
    writeChatStore(nextStore, channelKey);
    setChatSnapshot(nextStore);
    setMessages(nextMessages);
    setConfirmDeleteId(null);
    if (replyTo?.id === messageId) setReplyTo(null);
  };

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMsgId(msg.id);
      setTimeout(() => {
        setCopiedMsgId((prev) => (prev === msg.id ? null : prev));
      }, 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const insertTokenIntoComposer = (snippet: string) => {
    setMessageInput((prev) => {
      const needsSpace = prev.length > 0 && !/\s$/.test(prev);
      return `${prev}${needsSpace ? ' ' : ''}${snippet} `;
    });
    setComposerPopover(null);
    composerRef.current?.focus();
  };

  const handleCreateCustomChannel = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newChannelName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (!cleaned) return;
    if (allTeamChannels.some((c) => c.name === cleaned)) {
      const existing = allTeamChannels.find((c) => c.name === cleaned);
      if (existing) selectChannel('team', existing.id);
      setShowNewChannelForm(false);
      setNewChannelName('');
      return;
    }
    const created: TeamChannelDef = {
      id: Date.now(),
      name: cleaned,
      description: `Team channel #${cleaned}`,
    };
    const nextCustom = [...customTeamChannels, created];
    setCustomTeamChannels(nextCustom);
    writeCustomTeamChannels(nextCustom);
    setNewChannelName('');
    setShowNewChannelForm(false);
    selectChannel('team', created.id);
  };

  // Channel metadata
  const activeTeam = useMemo(
    () => (activeChannel.tab === 'team' ? allTeamChannels.find((t) => t.id === activeChannel.id) : undefined),
    [activeChannel, allTeamChannels]
  );
  const activeProject = useMemo(
    () => (activeChannel.tab === 'project' ? projects.find((p) => p.id === activeChannel.id) : undefined),
    [activeChannel, projects]
  );
  const activeEmployee = useMemo(
    () => (activeChannel.tab === 'direct' ? employees.find((e) => e.id === activeChannel.id) : undefined),
    [activeChannel, employees]
  );

  const activeChannelName = activeProject
    ? activeProject.name
    : activeEmployee
    ? `${activeEmployee.firstName} ${activeEmployee.lastName}`
    : activeTeam?.name || 'general';

  const activeChannelSubtitle = activeProject
    ? activeProject.repoSlug || 'Project discussion channel'
    : activeEmployee
    ? `${activeEmployee.email} · ${activeEmployee.role.replace('ROLE_', '').replace(/_/g, ' ')}`
    : activeTeam?.description || 'Workspace discussion channel';

  const sidebarQuery = channelSearch.trim().toLowerCase();
  const filteredTeamChannels = allTeamChannels.filter(
    (c) => !sidebarQuery || c.name.toLowerCase().includes(sidebarQuery)
  );
  const filteredProjects = projects.filter(
    (p) =>
      !sidebarQuery ||
      p.name.toLowerCase().includes(sidebarQuery) ||
      (p.repoSlug || '').toLowerCase().includes(sidebarQuery)
  );
  const filteredEmployees = employees.filter(
    (e) =>
      !sidebarQuery ||
      `${e.firstName} ${e.lastName}`.toLowerCase().includes(sidebarQuery) ||
      e.email.toLowerCase().includes(sidebarQuery)
  );

  const visibleMessages = useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter(
      (m) =>
        m.content.toLowerCase().includes(q) ||
        m.senderName.toLowerCase().includes(q)
    );
  }, [messages, threadSearch]);

  const messageMap = useMemo(() => {
    const map = new Map<number, ChatMessage>();
    messages.forEach((m) => map.set(m.id, m));
    return map;
  }, [messages]);

  const groupReactions = (reactions: MessageReaction[] = []) => {
    const grouped = new Map<
      string,
      { emoji: string; count: number; reactedBySelf: boolean; users: string[] }
    >();
    reactions.forEach((raw) => {
      const r = normalizeReaction(raw);
      const entry = grouped.get(r.emoji) || {
        emoji: r.emoji,
        count: 0,
        reactedBySelf: false,
        users: [],
      };
      entry.count += 1;
      if (r.userId === currentUserId) entry.reactedBySelf = true;
      if (r.userName) entry.users.push(r.userName);
      grouped.set(r.emoji, entry);
    });
    return Array.from(grouped.values());
  };

  const getChannelMessageCount = (tab: ChannelTab, id: number) => {
    const key = getStorageKeyForChannel(tab, id);
    const list = chatSnapshot[key];
    return Array.isArray(list) ? list.length : 0;
  };

  return (
    <div className="relative flex h-[calc(100vh-8rem)] min-h-[360px] w-full rounded-2xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpenMobile && (
        <div
          className="absolute inset-0 z-20 bg-slate-950/40 md:hidden"
          onClick={() => setSidebarOpenMobile(false)}
        />
      )}

      {/* Side Channels Navigation List */}
      <aside
        className={`${
          sidebarOpenMobile ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        } absolute inset-y-0 left-0 z-30 w-72 border-r border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950 md:bg-slate-50/80 md:dark:bg-slate-950/60 md:static md:flex flex-col min-h-0 shrink-0 transition-transform duration-200 flex`}
      >
        {/* Sidebar Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-slate-900 dark:text-white tracking-tight">
              Workspace Chat
            </span>
            <div className="flex items-center gap-2">
              {socketConnected ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  <Wifi size={12} /> Live
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <WifiOff size={12} /> Local sync
                </span>
              )}
              <button
                type="button"
                onClick={() => setSidebarOpenMobile(false)}
                aria-label="Close channel list"
                className="md:hidden p-1 rounded-lg text-slate-500 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          <div className="relative">
            <Search size={13} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={channelSearch}
              onChange={(e) => setChannelSearch(e.target.value)}
              placeholder="Filter channels & people..."
              className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
            />
            {channelSearch && (
              <button
                type="button"
                onClick={() => setChannelSearch('')}
                aria-label="Clear channel filter"
                className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Channel Groups */}
        <div className="flex-1 overflow-y-auto p-3 space-y-5 scrollbar-thin">
          {/* Team Channels */}
          <div className="space-y-1.5">
            <div className="px-2 flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
              <span>Team channels</span>
              <div className="flex items-center gap-1.5">
                <span className="tabular-nums font-mono">{filteredTeamChannels.length}</span>
                <button
                  type="button"
                  onClick={() => setShowNewChannelForm((prev) => !prev)}
                  title="Create team channel"
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  {showNewChannelForm ? <X size={12} /> : <span className="text-xs font-extrabold leading-none">+</span>}
                </button>
              </div>
            </div>
            {showNewChannelForm && (
              <form onSubmit={handleCreateCustomChannel} className="px-1 flex items-center gap-1.5 pb-1">
                <input
                  type="text"
                  autoFocus
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  placeholder="channel-name"
                  className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-700 shrink-0"
                >
                  Add
                </button>
              </form>
            )}
            <div className="space-y-0.5">
              {filteredTeamChannels.map((ch) => {
                const isSelected = activeChannel.tab === 'team' && activeChannel.id === ch.id;
                const count = getChannelMessageCount('team', ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => selectChannel('team', ch.id)}
                    className={`flex items-center justify-between w-full px-3 py-2 text-xs font-semibold rounded-xl text-left transition-colors ${
                      isSelected
                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Users size={14} className="shrink-0" />
                      <span className="truncate">#{ch.name}</span>
                    </span>
                    {count > 0 && (
                      <span className="ml-2 text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Project Channels */}
          <div className="space-y-1.5">
            <div className="px-2 flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
              <span>Project workspaces</span>
              <span className="tabular-nums font-mono">{filteredProjects.length}</span>
            </div>
            <div className="space-y-0.5">
              {filteredProjects.length === 0 ? (
                <p className="px-3 py-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                  {projects.length === 0 ? 'No projects created yet' : 'No matching projects'}
                </p>
              ) : (
                filteredProjects.map((p) => {
                  const isSelected = activeChannel.tab === 'project' && activeChannel.id === p.id;
                  const count = getChannelMessageCount('project', p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => selectChannel('project', p.id)}
                      className={`flex items-center justify-between w-full px-3 py-2 text-xs font-semibold rounded-xl text-left transition-colors ${
                        isSelected
                          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Hash size={14} className="shrink-0" />
                        <span className="truncate">{p.name}</span>
                      </span>
                      {count > 0 && (
                        <span className="ml-2 text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Direct Messages */}
          <div className="space-y-1.5">
            <div className="px-2 flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
              <span>Direct messages</span>
              <span className="tabular-nums font-mono">{filteredEmployees.length}</span>
            </div>
            <div className="space-y-0.5">
              {employees.length === 0 ? (
                <div className="px-3 py-2 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-2">
                  <p>No invited teammates yet.</p>
                  <button
                    type="button"
                    onClick={() => navigate('/team')}
                    className="inline-flex items-center gap-1.5 text-blue-600 hover:text-blue-700 dark:text-blue-400 font-semibold whitespace-nowrap"
                  >
                    <UserPlus size={12} />
                    <span>Invite team members</span>
                  </button>
                </div>
              ) : filteredEmployees.length === 0 ? (
                <p className="px-3 py-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                  No matching team members
                </p>
              ) : (
                filteredEmployees.map((emp) => {
                  const isSelected = activeChannel.tab === 'direct' && activeChannel.id === emp.id;
                  const count = getChannelMessageCount('direct', emp.id);
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => selectChannel('direct', emp.id)}
                      className={`flex items-center justify-between w-full px-3 py-2 text-xs font-semibold rounded-xl text-left transition-colors ${
                        isSelected
                          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="h-5 w-5 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-[10px] shrink-0 dark:bg-blue-900/50 dark:text-blue-300 uppercase">
                          {emp.firstName?.charAt(0) || 'M'}
                        </span>
                        <span className="truncate">
                          {emp.firstName} {emp.lastName}
                        </span>
                      </span>
                      {count > 0 && (
                        <span className="ml-2 text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Chat Viewport */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-white dark:bg-slate-900">
        {/* Top Channel Header */}
        <div className="border-b border-slate-200 dark:border-slate-800 px-4 md:px-6 py-3 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpenMobile(true)}
              aria-label="Open channel list"
              className="md:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 shrink-0"
            >
              <Menu size={16} />
            </button>

            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
              {activeChannel.tab === 'project' ? (
                <Hash size={17} />
              ) : activeChannel.tab === 'team' ? (
                <Users size={17} />
              ) : (
                <span className="text-xs font-extrabold uppercase">
                  {activeEmployee?.firstName?.charAt(0) || 'D'}
                </span>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {activeChannel.tab === 'team' ? `#${activeChannelName}` : activeChannelName}
                </h2>
                <span className="hidden sm:inline text-xs text-slate-400" aria-hidden="true">
                  ·
                </span>
                <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                  {messages.length} {messages.length === 1 ? 'message' : 'messages'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {activeChannelSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeProject && (
              <button
                type="button"
                onClick={() => navigate(`/projects/${activeProject.id}`)}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <ExternalLink size={12} />
                <span>Open Project</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowThreadSearch((prev) => !prev);
                if (showThreadSearch) setThreadSearch('');
              }}
              aria-label="Search messages in thread"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                showThreadSearch
                  ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Search size={13} />
              <span className="hidden sm:inline">Search</span>
            </button>
          </div>
        </div>

        {/* In-Thread Search Bar */}
        {showThreadSearch && (
          <div className="border-b border-slate-200 dark:border-slate-800 px-4 md:px-6 py-2.5 bg-slate-50/60 dark:bg-slate-950/40 flex items-center gap-3">
            <Search size={14} className="text-slate-400 shrink-0" />
            <input
              type="text"
              autoFocus
              value={threadSearch}
              onChange={(e) => setThreadSearch(e.target.value)}
              placeholder="Search messages or authors in this conversation..."
              className="flex-1 bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none"
            />
            {threadSearch && (
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {visibleMessages.length} found
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setThreadSearch('');
                setShowThreadSearch(false);
              }}
              aria-label="Close message search"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Messages Feed */}
        <div
          className="flex-1 overflow-y-auto px-4 md:px-6 py-5 space-y-4 scrollbar-thin"
          onClick={() => {
            if (openReactionPickerId !== null) setOpenReactionPickerId(null);
          }}
        >
          {loadingMessages ? (
            <div className="h-full flex flex-col items-center justify-center py-16 space-y-2">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
              <span className="text-xs text-slate-500 dark:text-slate-400">Loading messages...</span>
            </div>
          ) : visibleMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                <MessageSquare size={22} />
              </div>
              <h3 className="mt-4 text-sm font-bold text-slate-900 dark:text-white">
                {threadSearch
                  ? 'No messages match your search'
                  : `Start the conversation in ${activeChannel.tab === 'team' ? `#${activeChannelName}` : activeChannelName}`}
              </h3>
              <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                {threadSearch
                  ? 'Try another keyword or clear your search filter.'
                  : 'Post an update, @mention teammates, or reference a task like #101.'}
              </p>
              {!threadSearch && (
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {[
                    'Sharing daily progress update for the team.',
                    'Ready for code review on the latest changes.',
                    'Any blockers on upcoming deliverables?',
                  ].map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => void handleSendMessage(undefined, starter)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-blue-800 dark:hover:bg-blue-950/40 dark:hover:text-blue-300 transition-colors"
                    >
                      {starter}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            visibleMessages.map((msg, index) => {
              const isSelf = msg.senderId === currentUserId;
              const prevMsg = index > 0 ? visibleMessages[index - 1] : null;
              const currentDateLabel = formatMessageDateLabel(msg.createdAt);
              const showDateDivider =
                !prevMsg || formatMessageDateLabel(prevMsg.createdAt) !== currentDateLabel;
              const parentMsg = msg.parentMessageId ? messageMap.get(msg.parentMessageId) : undefined;
              const grouped = groupReactions(msg.reactions);

              return (
                <React.Fragment key={`msg-${msg.id ?? 'item'}-${index}`}>
                  {showDateDivider && (
                    <div className="flex items-center gap-3 py-2">
                      <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                      <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 whitespace-nowrap">
                        {currentDateLabel}
                      </span>
                      <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                    </div>
                  )}

                  <div className={`group flex items-start gap-3 ${isSelf ? 'justify-end' : ''}`}>
                    {!isSelf && (
                      <div className="h-8 w-8 rounded-full bg-blue-100 font-bold text-blue-700 flex items-center justify-center text-xs shrink-0 dark:bg-blue-900/50 dark:text-blue-300 uppercase">
                        {msg.senderName?.charAt(0) || 'U'}
                      </div>
                    )}

                    <div className={`flex flex-col max-w-xl ${isSelf ? 'items-end' : 'items-start'}`}>
                      {/* Sender + Time Metadata */}
                      <div
                        className={`flex items-center gap-2 mb-1 text-[11px] ${
                          isSelf ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {isSelf ? 'You' : msg.senderName}
                        </span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                          {formatMessageTime(msg.createdAt)}
                        </span>
                        {msg.editedAt && (
                          <span className="text-[10px] text-slate-400 dark:text-slate-500">
                            (edited)
                          </span>
                        )}
                      </div>

                      {/* Quoted Parent Message */}
                      {parentMsg && (
                        <div className="mb-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400 max-w-full">
                          <span className="font-bold text-slate-700 dark:text-slate-300 mr-1.5">
                            Replying to {parentMsg.senderName}:
                          </span>
                          <span className="line-clamp-1">{parentMsg.content}</span>
                        </div>
                      )}

                      {/* Message Bubble OR Inline Edit Form */}
                      {editingMsgId === msg.id ? (
                        <div className="w-full min-w-[260px] rounded-2xl border border-blue-400 bg-white p-3 dark:border-blue-700 dark:bg-slate-950 space-y-2">
                          <textarea
                            rows={2}
                            autoFocus
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleSaveEdit(msg.id);
                              } else if (e.key === 'Escape') {
                                setEditingMsgId(null);
                              }
                            }}
                            className="w-full resize-none bg-transparent text-xs text-slate-900 dark:text-white outline-none"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingMsgId(null)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(msg.id)}
                              className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                            isSelf
                              ? 'bg-blue-600 text-white dark:bg-blue-600'
                              : 'bg-slate-50 text-slate-900 border border-slate-200 dark:bg-slate-800/80 dark:text-slate-100 dark:border-slate-800'
                          }`}
                        >
                          <p>{renderFormattedContent(msg.content, isSelf)}</p>
                        </div>
                      )}

                      {/* Grouped Interactive Reactions */}
                      {grouped.length > 0 && (
                        <div
                          className={`mt-1.5 flex flex-wrap gap-1.5 ${
                            isSelf ? 'justify-end' : 'justify-start'
                          }`}
                        >
                          {grouped.map((g) => (
                            <button
                              key={g.emoji}
                              type="button"
                              title={g.users.join(', ')}
                              onClick={() => void handleEmojiReaction(msg.id, g.emoji)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold tabular-nums transition-colors ${
                                g.reactedBySelf
                                  ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                              }`}
                            >
                              <span>{g.emoji}</span>
                              <span>{g.count}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Message Action Toolbar */}
                      <div
                        className={`relative mt-1 flex items-center gap-1 transition-opacity ${
                          openReactionPickerId === msg.id || confirmDeleteId === msg.id
                            ? 'opacity-100'
                            : 'opacity-80 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenReactionPickerId((prev) => (prev === msg.id ? null : msg.id));
                          }}
                          title="Add reaction"
                          className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          <Smile size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTo(msg);
                            composerRef.current?.focus();
                          }}
                          title="Reply"
                          className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          <Reply size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopyMessage(msg)}
                          title="Copy message"
                          className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          {copiedMsgId === msg.id ? (
                            <Check size={13} className="text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy size={13} />
                          )}
                        </button>

                        {isSelf && msg.senderId !== 0 && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMsgId(msg.id);
                                setEditingText(msg.content);
                              }}
                              title="Edit message"
                              className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                            >
                              {editingMsgId === msg.id ? <Edit3 size={13} /> : <Pencil size={13} />}
                            </button>
                            {confirmDeleteId === msg.id ? (
                              <div className="inline-flex items-center gap-1 ml-1">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMessage(msg.id)}
                                  className="rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-red-700"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-md border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(msg.id)}
                                title="Delete message"
                                className="p-1 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </>
                        )}

                        {openReactionPickerId === msg.id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className={`absolute bottom-7 z-20 flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900 ${
                              isSelf ? 'right-0' : 'left-0'
                            }`}
                          >
                            {QUICK_EMOJIS.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => void handleEmojiReaction(msg.id, emoji)}
                                className="h-7 w-7 flex items-center justify-center rounded-lg text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Message Composer Footer */}
        <div className="relative border-t border-slate-200 dark:border-slate-800 p-3 md:px-6 md:py-3.5 shrink-0 bg-white dark:bg-slate-900">
          {/* Reply-To Banner */}
          {replyTo && (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center gap-2 min-w-0">
                <Reply size={13} className="text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="font-bold text-slate-700 dark:text-slate-200 shrink-0">
                  Replying to {replyTo.senderName}:
                </span>
                <span className="truncate text-slate-500 dark:text-slate-400">{replyTo.content}</span>
              </div>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                aria-label="Cancel reply"
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Composer Helper Popovers */}
          {composerPopover === 'emoji' && (
            <div className="absolute bottom-20 left-4 md:left-6 z-20 flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => insertTokenIntoComposer(emoji)}
                  className="h-8 w-8 flex items-center justify-center rounded-lg text-base hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {composerPopover === 'mention' && (
            <div className="absolute bottom-20 left-4 md:left-6 z-20 w-64 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900 space-y-0.5">
              <button
                type="button"
                onClick={() => insertTokenIntoComposer('@channel')}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <span>@channel</span>
                <span className="text-[10px] text-slate-400">Notify everyone</span>
              </button>
              {employees.map((emp) => (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => insertTokenIntoComposer(`@${emp.username || emp.firstName}`)}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span className="truncate">
                    {emp.firstName} {emp.lastName}
                  </span>
                  <span className="text-[10px] text-slate-400 ml-2 shrink-0">@{emp.username}</span>
                </button>
              ))}
            </div>
          )}

          {composerPopover === 'task' && (
            <div className="absolute bottom-20 left-4 md:left-6 z-20 w-72 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900 space-y-0.5">
              {workspaceTasks.length === 0 ? (
                <p className="px-3 py-2 text-xs text-slate-400">No tasks available to link.</p>
              ) : (
                workspaceTasks.slice(0, 12).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => insertTokenIntoComposer(`#${t.issueNumber || t.id}`)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span className="font-mono font-bold text-blue-600 dark:text-blue-400 shrink-0 tabular-nums">
                      #{t.issueNumber || t.id}
                    </span>
                    <span className="truncate font-medium">{t.title}</span>
                  </button>
                ))
              )}
            </div>
          )}

          <form onSubmit={(e) => void handleSendMessage(e)} className="flex items-end gap-2">
            <div className="flex-1 flex flex-col rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 focus-within:border-blue-500 focus-within:bg-white dark:border-slate-800 dark:bg-slate-950/60 dark:focus-within:bg-slate-950 transition-colors">
              <textarea
                ref={composerRef}
                rows={1}
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
                placeholder={`Message ${activeChannel.tab === 'team' ? `#${activeChannelName}` : activeChannelName}...`}
                className="w-full max-h-28 resize-none bg-transparent text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none leading-relaxed"
              />
              {sendError && (
                <p className="mt-1 text-[11px] font-semibold text-red-600 dark:text-red-400">
                  {sendError}
                </p>
              )}
              <div className="mt-1.5 flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setComposerPopover((prev) => (prev === 'emoji' ? null : 'emoji'))
                    }
                    title="Insert emoji"
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <Smile size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setComposerPopover((prev) => (prev === 'mention' ? null : 'mention'))
                    }
                    title="Mention team member"
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <AtSign size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setComposerPopover((prev) => (prev === 'task' ? null : 'task'))
                    }
                    title="Reference task or issue"
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <ListTodo size={14} />
                  </button>
                </div>
                <span className="hidden sm:inline text-[10px] text-slate-400 dark:text-slate-500">
                  Enter to send · Shift+Enter for new line
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={!messageInput.trim() || sending}
              aria-label="Send message"
              className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-40 dark:bg-blue-500 dark:hover:bg-blue-600 transition-colors whitespace-nowrap shrink-0"
            >
              <Send size={14} />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
export default ChatInterface;
