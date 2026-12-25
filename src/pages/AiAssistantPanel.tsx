import React, { useState, useEffect, useCallback, useRef } from 'react';
import Markdown from 'react-markdown';
import {
  AlertCircle,
  Bot,
  Check,
  Send,
  ClipboardList,
  Code2,
  Copy,
  FileText,
  BrainCircuit,
  MessageSquare,
  Wand2,
  X,
} from 'lucide-react';
import api from '../services/api';
import { listProjects, listTasks } from '../services/workspaceData';
import { Project, Task } from '../types';

const extractApiError = (err: unknown, fallback: string): string => {
  const e = err as { response?: { data?: { message?: string } }; message?: string };
  return e?.response?.data?.message || e?.message || fallback;
};

export const AiAssistantPanel: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);

  const loadWorkspaceContext = useCallback(async () => {
    const [projList, taskList] = await Promise.all([listProjects(), listTasks()]);
    setProjects(projList);
    setTasks(taskList);
  }, []);

  useEffect(() => {
    loadWorkspaceContext();
    window.addEventListener('taskflow:workspace-updated', loadWorkspaceContext);
    return () => window.removeEventListener('taskflow:workspace-updated', loadWorkspaceContext);
  }, [loadWorkspaceContext]);

  const [activeFeature, setActiveFeature] = useState<
    'copilot' | 'planner' | 'summarizer' | 'coding' | 'report'
  >('copilot');
  const [loading, setLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Copilot Chat
  const [chatInput, setChatInput] = useState('');
  const [chatLog, setChatLog] = useState<{ sender: 'user' | 'ai'; text: string; isError?: boolean }[]>([
    {
      sender: 'ai',
      text: 'Good day! I am your **TaskFlow AI Copilot**. How can I help you coordinate sprints, analyze project risks, or debug code today?',
    },
  ]);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Project Planner
  const [plannerDesc, setPlannerDesc] = useState('');
  const [plannerResult, setPlannerResult] = useState<string>('');

  // Meeting Summarizer
  const [summarizerNotes, setSummarizerNotes] = useState('');
  const [summarizerResult, setSummarizerResult] = useState<string>('');

  // Coding Assistant
  const [codeSnippet, setCodeSnippet] = useState('');
  const [codingResult, setCodingResult] = useState<string>('');

  // Reports
  const [reportProject, setReportProject] = useState<number | ''>('');
  const [reportResult, setReportResult] = useState<string>('');

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [chatLog.length, loading]);

  const handleCopyOutput = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  // 1. COPILOT CHAT SUBMIT
  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const userMessage = chatInput.trim();
    if (!userMessage || loading) return;

    setErrorBanner(null);
    setChatLog((prev) => [...prev, { sender: 'user', text: userMessage }]);
    setChatInput('');
    setLoading(true);

    try {
      const activeProj = projects[0];
      const relevantTasks = (activeProj ? tasks.filter((t) => t.projectId === activeProj.id) : tasks)
        .slice(0, 12)
        .map((t) => ({
          id: t.issueNumber || t.id,
          title: t.title,
          status: t.status,
          priority: t.priority,
          dueDate: t.dueDate,
        }));

      const response = await api.post('/ai/chat', {
        userQuery: userMessage,
        projectId: activeProj?.id,
        context: {
          projectId: activeProj?.id,
          projectName: activeProj?.name || 'TaskFlow Workspace',
          projectDescription: activeProj?.description || 'TaskFlow Application Workspace',
          projectsCount: projects.length,
          openTasksCount: tasks.filter((t) => t.status !== 'DONE').length,
          sampleTasks: relevantTasks,
        },
      });
      const answer = response.data?.answer || response.data?.response || 'No response generated.';
      const actions =
        Array.isArray(response.data?.suggestedActions) && response.data.suggestedActions.length > 0
          ? `\n\n**Suggested Actions:**\n${response.data.suggestedActions
              .map((a: string) => `- ${a}`)
              .join('\n')}`
          : '';
      setChatLog((prev) => [...prev, { sender: 'ai', text: `${answer}${actions}` }]);
    } catch (err) {
      const msg = extractApiError(err, 'Unable to reach Gemini AI Copilot.');
      setErrorBanner(msg);
      setChatLog((prev) => [
        ...prev,
        {
          sender: 'ai',
          isError: true,
          text: `Request failed: ${msg}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // 2. PROJECT PLANNER SUBMIT
  const handlePlannerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plannerDesc.trim() || loading) return;

    setErrorBanner(null);
    setLoading(true);
    setPlannerResult('');

    try {
      const response = await api.post('/ai/generate-project-plan', {
        projectDescription: plannerDesc,
      });

      const p = response.data || {};
      if (Array.isArray(p.phases) && p.phases.length > 0) {
        const phasesMd = p.phases
          .map((phase: any, idx: number) => {
            const modulesMd = Array.isArray(phase.modules)
              ? phase.modules
                  .map((m: any) => {
                    const tasksMd = Array.isArray(m.tasks)
                      ? m.tasks
                          .map(
                            (t: any) =>
                              `  - **${t.title}** (${t.priority || 'MEDIUM'}, ~${t.estimatedHours || 4}h)`
                          )
                          .join('\n')
                      : '';
                    return `- **${m.name}**: ${m.description || ''}\n${tasksMd}`;
                  })
                  .join('\n')
              : '';
            return `#### Phase ${idx + 1}: ${phase.name}\n${phase.description || ''}\n\n${modulesMd}`;
          })
          .join('\n\n');
        setPlannerResult(
          `### ${p.projectName || 'Generated Project Roadmap'}\n\n**Scope:** ${p.projectScope || 'N/A'}\n\n**Suggested Timeline:** ${p.suggestedTimeline || '4-6 weeks'}\n\n**Recommended Team:** ${p.suggestedTeamComposition || 'PM + Full-Stack Engineers'}\n\n${phasesMd}`
        );
      } else {
        setPlannerResult(
          `### Project Name: ${p.projectName || 'AI Generated Project'}\n\n**Scope/Goal:** ${p.projectScope || 'N/A'}`
        );
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Unable to generate project roadmap.'));
    } finally {
      setLoading(false);
    }
  };

  // 3. MEETING SUMMARIZER SUBMIT
  const handleSummarizerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summarizerNotes.trim() || loading) return;

    setErrorBanner(null);
    setLoading(true);
    setSummarizerResult('');

    try {
      const response = await api.post('/ai/summarize-meeting', {
        meetingNotes: summarizerNotes,
      });

      const s = response.data || {};
      const decisions = Array.isArray(s.keyDecisions)
        ? s.keyDecisions.map((d: string) => `- ${d}`).join('\n')
        : s.decisionsMade || 'None explicitly recorded.';
      const actions = Array.isArray(s.actionItems)
        ? s.actionItems
            .map(
              (a: any, idx: number) =>
                `${idx + 1}. **${a.taskTitle || a.title || 'Action Item'}** — ${a.assignee || 'Unassigned'} (${a.deadline || 'TBD'})`
            )
            .join('\n')
        : s.actionItems || '';
      const formatted = `### Meeting Summary\n\n${s.summary ? `${s.summary}\n\n` : ''}**Key Decisions:**\n${decisions}\n\n**Action Items:**\n${actions || 'None specified.'}`;
      setSummarizerResult(formatted);
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Unable to summarize meeting notes.'));
    } finally {
      setLoading(false);
    }
  };

  // 4. CODING ASSISTANT SUBMIT
  const handleCodingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeSnippet.trim() || loading) return;

    setErrorBanner(null);
    setLoading(true);
    setCodingResult('');

    try {
      const response = await api.post('/ai/coding-assist', {
        codeOrError: codeSnippet,
      });
      const c = response.data || {};
      const bestPractices =
        Array.isArray(c.bestPractices) && c.bestPractices.length > 0
          ? `\n\n**Best Practices:**\n${c.bestPractices.map((b: string) => `- ${b}`).join('\n')}`
          : '';
      const formatted = `### Code Analysis & Solution\n\n**Root Cause:** ${c.cause || c.problemExplanation || 'N/A'}\n\n**Solution:** ${c.solution || c.keyDetails || ''}\n\n**Suggested Implementation:**\n\`\`\`\n${c.optimizedCode || c.suggestedCode || ''}\n\`\`\`${bestPractices}`;
      setCodingResult(formatted);
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Unable to analyze code snippet.'));
    } finally {
      setLoading(false);
    }
  };

  // 5. REPORT GENERATION SUBMIT
  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setErrorBanner(null);
    setLoading(true);
    setReportResult('');

    try {
      const selectedProj = projects.find((p) => p.id === reportProject);
      const scopedTasks = (reportProject ? tasks.filter((t) => t.projectId === reportProject) : tasks)
        .slice(0, 20)
        .map((t) => ({
          issue: `#${t.issueNumber || t.id}`,
          title: t.title,
          status: t.status,
          priority: t.priority,
          dueDate: t.dueDate,
          assignee: t.assigneeName || 'Unassigned',
        }));

      const response = await api.post('/ai/generate-report', {
        projectId: reportProject || undefined,
        projectName: selectedProj?.name,
        tasksSummary: scopedTasks,
      });
      const r = response.data || {};
      const formatted = `### Developer Daily Standup Report\n\n**Yesterday:** ${r.yesterday || 'N/A'}\n\n**Today:** ${r.today || 'N/A'}\n\n**Blockers:** ${r.impediments || 'None.'}${r.summary ? `\n\n**Summary:** ${r.summary}` : ''}`;
      setReportResult(formatted);
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Unable to generate daily standup report.'));
    } finally {
      setLoading(false);
    }
  };

  const featureTabs = [
    { id: 'copilot', label: 'AI Copilot Chat', icon: MessageSquare, desc: 'Chat freely with the TaskFlow AI assistant' },
    { id: 'planner', label: 'Project Planner', icon: BrainCircuit, desc: 'Generate multi-phase structured project roadmaps' },
    { id: 'summarizer', label: 'Meeting Summarizer', icon: ClipboardList, desc: 'Convert transcription notes into action items' },
    { id: 'coding', label: 'Coding Assistant', icon: Code2, desc: 'Explain complex scripts or resolve error stack traces' },
    { id: 'report', label: 'Daily Standup', icon: FileText, desc: 'Auto-generate developer status updates' },
  ];

  const renderMarkdownResultBox = (key: string, content: string) => (
    <div className="flex-1 min-h-0 mt-4 flex flex-col rounded-2xl border border-gray-100 bg-gray-50/40 dark:border-slate-800 dark:bg-slate-950/20 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100 dark:border-slate-800 shrink-0">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-500 dark:text-slate-400">
          Generated Output
        </span>
        <button
          type="button"
          onClick={() => void handleCopyOutput(key, content)}
          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
        >
          {copiedKey === key ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
          <span>{copiedKey === key ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-5 scrollbar-thin">
        <div className="markdown-body text-xs font-medium leading-relaxed text-gray-800 dark:text-slate-200">
          <Markdown>{content}</Markdown>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col md:flex-row gap-6 h-[calc(100vh-8rem)] min-h-[380px]">
      {/* Left side options sidebar */}
      <div className="w-full md:w-64 shrink-0 flex flex-col space-y-2 border-b md:border-b-0 md:border-r border-gray-100 dark:border-slate-800 pb-3 md:pb-0 md:pr-4 min-h-0">
        <div className="pb-3 border-b border-gray-100 dark:border-slate-800">
          <h2 className="text-sm font-extrabold text-gray-900 dark:text-white uppercase tracking-wider">
            AI Feature Hub
          </h2>
          <p className="text-[10px] text-gray-400 font-semibold mt-0.5">
            Power workflows with Gemini AI
          </p>
        </div>

        <nav className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto flex-1">
          {featureTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeFeature === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveFeature(tab.id as any);
                  setErrorBanner(null);
                }}
                className={`flex items-center space-x-3 shrink-0 md:w-full px-3.5 py-2.5 md:py-3 text-left rounded-2xl transition-all ${
                  isActive
                    ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400'
                    : 'text-gray-500 hover:bg-gray-50 dark:text-slate-400 dark:hover:bg-slate-850/40'
                }`}
              >
                <Icon size={16} className="shrink-0" />
                <div className="truncate">
                  <p className="text-xs font-bold leading-none">{tab.label}</p>
                  <p className="hidden md:block text-[9px] text-gray-400 dark:text-slate-500 mt-1 truncate font-semibold">
                    {tab.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Right side interactive playground */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col rounded-3xl border border-gray-150 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900/40 overflow-hidden">
        {errorBanner && (
          <div className="mx-6 mt-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300 shrink-0">
            <span className="flex items-center gap-2 min-w-0">
              <AlertCircle size={14} className="shrink-0" />
              <span className="truncate">{errorBanner}</span>
            </span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              aria-label="Dismiss error"
              className="text-red-500 hover:text-red-700 dark:hover:text-red-200 shrink-0"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Active Feature Viewport */}
        <div className="flex-1 min-h-0 p-5 md:p-6 flex flex-col">
          {/* COPILOT CHAT VIEWPORT */}
          {activeFeature === 'copilot' && (
            <div className="flex-1 min-h-0 flex flex-col space-y-4">
              <div className="space-y-3.5 flex-1 min-h-0 overflow-y-auto pr-2 scrollbar-thin">
                {chatLog.map((log, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start space-x-3 ${log.sender === 'user' ? 'justify-end' : ''}`}
                  >
                    {log.sender === 'ai' && (
                      <div className="h-8 w-8 rounded-full flex items-center justify-center text-xs shrink-0 font-bold bg-purple-100 text-purple-600 dark:bg-purple-950/50 dark:text-purple-300">
                        <Bot size={14} />
                      </div>
                    )}
                    <div
                      className={`max-w-2xl rounded-2xl p-4 text-xs font-medium leading-relaxed ${
                        log.sender === 'user'
                          ? 'bg-blue-600 text-white dark:bg-blue-500'
                          : log.isError
                          ? 'bg-red-50 border border-red-200 text-red-700 dark:bg-red-950/30 dark:border-red-900/50 dark:text-red-300'
                          : 'bg-gray-55/60 dark:bg-slate-850/70 border border-gray-100 dark:border-slate-800 text-gray-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="markdown-body">
                        <Markdown>{log.text}</Markdown>
                      </div>
                    </div>
                    {log.sender === 'user' && (
                      <div className="h-8 w-8 rounded-full flex items-center justify-center text-xs shrink-0 font-bold bg-blue-100 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300">
                        U
                      </div>
                    )}
                  </div>
                ))}
                {loading && (
                  <div className="flex items-center space-x-3 text-xs text-gray-500 dark:text-slate-400">
                    <div className="h-8 w-8 rounded-full flex items-center justify-center bg-purple-100 text-purple-600 dark:bg-purple-950/50 dark:text-purple-300">
                      <Bot size={14} className="animate-pulse" />
                    </div>
                    <span className="font-semibold">Thinking with Gemini...</span>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Chat Form */}
              <form
                onSubmit={handleChatSubmit}
                className="flex space-x-2 pt-3 border-t border-gray-100 dark:border-slate-800 shrink-0"
              >
                <input
                  type="text"
                  placeholder="Ask a question about your project, sprint tasks, architecture, or blockers..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  disabled={loading}
                  className="flex-1 rounded-xl border border-gray-150 bg-white px-3.5 py-3 text-xs font-semibold text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={loading || !chatInput.trim()}
                  aria-label="Send prompt"
                  className="rounded-xl bg-blue-600 px-4 py-3 text-white hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-500 shrink-0"
                >
                  <Send size={15} />
                </button>
              </form>
            </div>
          )}

          {/* PROJECT PLANNER VIEWPORT */}
          {activeFeature === 'planner' && (
            <div className="flex-1 min-h-0 flex flex-col space-y-4">
              <div className="space-y-4 shrink-0">
                <div>
                  <h3 className="text-sm font-extrabold text-gray-900 dark:text-white uppercase tracking-wider">
                    AI Project Planner
                  </h3>
                  <p className="text-[10px] text-gray-400 font-semibold mt-0.5">
                    Generate granular deliverables and sprint structures from plain descriptions
                  </p>
                </div>

                <form onSubmit={handlePlannerSubmit} className="space-y-3">
                  <textarea
                    required
                    placeholder="Describe the project goal, scope, and target integrations..."
                    value={plannerDesc}
                    onChange={(e) => setPlannerDesc(e.target.value)}
                    rows={3}
                    className="w-full rounded-xl border border-gray-150 bg-white px-3.5 py-3 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white font-semibold"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center space-x-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-500"
                  >
                    <Wand2 size={13} />
                    <span>{loading ? 'Analyzing objectives...' : 'Generate Roadmap'}</span>
                  </button>
                </form>
              </div>

              {plannerResult && renderMarkdownResultBox('planner', plannerResult)}
            </div>
          )}

          {/* MEETING SUMMARIZER VIEWPORT */}
          {activeFeature === 'summarizer' && (
            <div className="flex-1 min-h-0 flex flex-col space-y-4">
              <div className="space-y-4 shrink-0">
                <div>
                  <h3 className="text-sm font-extrabold text-gray-900 dark:text-white uppercase tracking-wider">
                    AI Meeting Summarizer
                  </h3>
                  <p className="text-[10px] text-gray-400 font-semibold mt-0.5">
                    Parse discussion notes into structural action items and deadlines
                  </p>
                </div>

                <form onSubmit={handleSummarizerSubmit} className="space-y-3">
                  <textarea
                    required
                    placeholder="Paste transcripts or raw discussion points..."
                    value={summarizerNotes}
                    onChange={(e) => setSummarizerNotes(e.target.value)}
                    rows={3}
                    className="w-full rounded-xl border border-gray-150 bg-white px-3.5 py-3 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white font-semibold"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center space-x-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-500"
                  >
                    <ClipboardList size={13} />
                    <span>{loading ? 'Synthesizing transcription...' : 'Generate Summary'}</span>
                  </button>
                </form>
              </div>

              {summarizerResult && renderMarkdownResultBox('summarizer', summarizerResult)}
            </div>
          )}

          {/* CODING ASSISTANT VIEWPORT */}
          {activeFeature === 'coding' && (
            <div className="flex-1 min-h-0 flex flex-col space-y-4">
              <div className="space-y-4 shrink-0">
                <div>
                  <h3 className="text-sm font-extrabold text-gray-900 dark:text-white uppercase tracking-wider">
                    AI Coding Copilot
                  </h3>
                  <p className="text-[10px] text-gray-400 font-semibold mt-0.5">
                    Audit scripts, resolve compile errors, or design robust SQL/TS models
                  </p>
                </div>

                <form onSubmit={handleCodingSubmit} className="space-y-3">
                  <textarea
                    required
                    placeholder="Paste script snippet or error stacktrace..."
                    value={codeSnippet}
                    onChange={(e) => setCodeSnippet(e.target.value)}
                    rows={3}
                    className="w-full rounded-xl border border-gray-150 bg-white px-3.5 py-3 text-xs text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white font-mono"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center space-x-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-500"
                  >
                    <Code2 size={13} />
                    <span>{loading ? 'Auditing script structure...' : 'Analyze Code'}</span>
                  </button>
                </form>
              </div>

              {codingResult && renderMarkdownResultBox('coding', codingResult)}
            </div>
          )}

          {/* REPORTS GENERATION VIEWPORT */}
          {activeFeature === 'report' && (
            <div className="flex-1 min-h-0 flex flex-col space-y-4">
              <div className="space-y-4 shrink-0">
                <div>
                  <h3 className="text-sm font-extrabold text-gray-900 dark:text-white uppercase tracking-wider">
                    AI Developer Standup
                  </h3>
                  <p className="text-[10px] text-gray-400 font-semibold mt-0.5">
                    Parse active tasks and sprint status into clear standup updates
                  </p>
                </div>

                <form onSubmit={handleReportSubmit} className="space-y-3">
                  <div className="flex flex-col sm:flex-row gap-4 items-end">
                    <div className="flex-1 w-full">
                      <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                        Select Project Context
                      </label>
                      <select
                        value={reportProject}
                        onChange={(e) =>
                          setReportProject(e.target.value === '' ? '' : Number(e.target.value))
                        }
                        className="mt-1.5 block w-full rounded-xl border border-gray-150 bg-white px-3 py-2.5 text-xs font-bold text-gray-900 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                      >
                        <option value="">Independent (All tasks)</option>
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex shrink-0 items-center space-x-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-500 h-[40px]"
                    >
                      <FileText size={13} />
                      <span>{loading ? 'Compiling logs...' : 'Generate Standup'}</span>
                    </button>
                  </div>
                </form>
              </div>

              {reportResult && renderMarkdownResultBox('report', reportResult)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default AiAssistantPanel;
