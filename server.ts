import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const GEMINI_MODEL = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add a valid Gemini API key in Settings > Secrets.'
    ) as Error & { status?: number };
    err.status = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function handleGeminiError(res: Response, error: unknown, fallbackLabel: string) {
  const errObj = error as { status?: number; statusCode?: number; message?: string };
  const status = errObj?.status || errObj?.statusCode || 502;
  const rawMessage = errObj?.message || `${fallbackLabel} failed.`;
  res.status(status >= 400 && status < 600 ? status : 502).json({
    message: rawMessage,
  });
}

function safeParseJson<T>(rawText: string | undefined, contextName: string): T {
  const cleaned = (rawText || '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error(`Empty JSON response received from Gemini for ${contextName}.`);
  }
  return JSON.parse(cleaned) as T;
}

function checkUpstreamTarget(targetUrl: string, timeoutMs = 300): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const req = http.get(`${targetUrl}/actuator/health`, { timeout: timeoutMs }, (resp) => {
        resp.resume();
        resolve(resp.statusCode !== undefined && resp.statusCode < 500);
      });
      req.on('timeout', () => {
        req.destroy();
        resolve(false);
      });
      req.on('error', () => resolve(false));
    } catch {
      resolve(false);
    }
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY?.trim() &&
        process.env.GEMINI_API_KEY.trim() !== 'your_gemini_api_key_here'
    );
    res.json({ ok: true, geminiConfigured: hasKey, model: GEMINI_MODEL });
  });

  // 1. AI Copilot Chat
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
      const { userQuery, context } = req.body || {};
      const queryText = String(userQuery || '').trim();
      if (!queryText) {
        return res.status(400).json({ message: 'Please provide a prompt or question.' });
      }

      const ai = getGeminiClient();
      const contextSummary = context ? JSON.stringify(context).slice(0, 6000) : 'None';

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Workspace context:\n${contextSummary}\n\nUser request:\n${queryText}`,
        config: {
          systemInstruction:
            'You are TaskFlow AI Copilot, a concise senior software architect and agile engineering assistant. Give accurate, actionable answers grounded in the provided workspace context. Format the answer in clean Markdown and include up to 3 concrete suggested next actions.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: {
                type: Type.STRING,
                description: 'Detailed Markdown response to the user query.',
              },
              suggestedActions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Up to 3 concise actionable follow-up steps.',
              },
            },
            required: ['answer', 'suggestedActions'],
          },
        },
      });

      const parsed = safeParseJson<{ answer: string; suggestedActions: string[] }>(
        response.text,
        'AI Copilot Chat'
      );
      return res.json(parsed);
    } catch (error) {
      return handleGeminiError(res, error, 'AI Copilot Chat');
    }
  });

  // 2. AI Project Planner
  app.post('/api/ai/generate-project-plan', async (req: Request, res: Response) => {
    try {
      const { projectDescription } = req.body || {};
      const desc = String(projectDescription || '').trim();
      if (!desc) {
        return res.status(400).json({ message: 'Please provide a project description.' });
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Create a practical multi-phase engineering delivery roadmap for this project:\n${desc}`,
        config: {
          systemInstruction:
            'You are a Principal Technical Program Manager. Break the project into realistic engineering phases, modules, and scoped tasks with realistic priorities (LOW, MEDIUM, HIGH, CRITICAL) and hour estimates.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              projectName: { type: Type.STRING },
              projectScope: { type: Type.STRING },
              suggestedTimeline: { type: Type.STRING },
              suggestedTeamComposition: { type: Type.STRING },
              phases: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    description: { type: Type.STRING },
                    modules: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          name: { type: Type.STRING },
                          description: { type: Type.STRING },
                          tasks: {
                            type: Type.ARRAY,
                            items: {
                              type: Type.OBJECT,
                              properties: {
                                title: { type: Type.STRING },
                                priority: { type: Type.STRING },
                                estimatedHours: { type: Type.INTEGER },
                              },
                              required: ['title', 'priority', 'estimatedHours'],
                            },
                          },
                        },
                        required: ['name', 'description', 'tasks'],
                      },
                    },
                  },
                  required: ['name', 'description', 'modules'],
                },
              },
            },
            required: [
              'projectName',
              'projectScope',
              'suggestedTimeline',
              'suggestedTeamComposition',
              'phases',
            ],
          },
        },
      });

      const parsed = safeParseJson(response.text, 'Project Planner');
      return res.json(parsed);
    } catch (error) {
      return handleGeminiError(res, error, 'AI Project Planner');
    }
  });

  // 3. AI Meeting Summarizer
  app.post('/api/ai/summarize-meeting', async (req: Request, res: Response) => {
    try {
      const { meetingNotes } = req.body || {};
      const notes = String(meetingNotes || '').trim();
      if (!notes) {
        return res.status(400).json({ message: 'Please provide meeting notes or a transcript.' });
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Summarize these meeting notes and extract decisions and action items:\n${notes}`,
        config: {
          systemInstruction:
            'You are an engineering meeting facilitator. Produce a concise summary, explicit key decisions, and structured action items with assignee and deadline (use "Unassigned" or "TBD" if not stated). Never invent commitments not supported by the notes.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              keyDecisions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              actionItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    taskTitle: { type: Type.STRING },
                    assignee: { type: Type.STRING },
                    deadline: { type: Type.STRING },
                  },
                  required: ['taskTitle', 'assignee', 'deadline'],
                },
              },
            },
            required: ['summary', 'keyDecisions', 'actionItems'],
          },
        },
      });

      const parsed = safeParseJson(response.text, 'Meeting Summarizer');
      return res.json(parsed);
    } catch (error) {
      return handleGeminiError(res, error, 'AI Meeting Summarizer');
    }
  });

  // 4. AI Coding Assistant
  app.post('/api/ai/coding-assist', async (req: Request, res: Response) => {
    try {
      const { codeOrError } = req.body || {};
      const input = String(codeOrError || '').trim();
      if (!input) {
        return res.status(400).json({ message: 'Please enter a code snippet, question, or error trace.' });
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Analyze this code snippet, technical prompt, or stack trace:\n${input}`,
        config: {
          systemInstruction:
            'You are a Principal Software Engineer. Diagnose the root cause or question accurately, explain the solution clearly, provide clean copy-ready code in optimizedCode (without outer markdown backticks), and list 2-4 practical best practices.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              cause: { type: Type.STRING },
              solution: { type: Type.STRING },
              optimizedCode: { type: Type.STRING },
              bestPractices: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['cause', 'solution', 'optimizedCode', 'bestPractices'],
          },
        },
      });

      const parsed = safeParseJson(response.text, 'Coding Assistant');
      return res.json(parsed);
    } catch (error) {
      return handleGeminiError(res, error, 'AI Coding Assistant');
    }
  });

  // 5. AI Daily Standup Report
  app.post('/api/ai/generate-report', async (req: Request, res: Response) => {
    try {
      const { projectId, projectName, tasksSummary } = req.body || {};
      const ai = getGeminiClient();

      const contextBlock = [
        projectName ? `Project: ${projectName}` : 'Scope: All workspace projects',
        projectId ? `Project ID: ${projectId}` : '',
        tasksSummary ? `Current Tasks & Status Snapshot:\n${JSON.stringify(tasksSummary).slice(0, 6000)}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Generate a concise daily engineering standup report based strictly on this workspace snapshot:\n${contextBlock}`,
        config: {
          systemInstruction:
            'You are a Staff Engineer writing a clear standup update. Base yesterday/today/impediments strictly on the provided task statuses and priorities. Highlight overdue or high-priority tasks as focus areas or blockers.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              yesterday: { type: Type.STRING },
              today: { type: Type.STRING },
              impediments: { type: Type.STRING },
              summary: { type: Type.STRING },
            },
            required: ['yesterday', 'today', 'impediments', 'summary'],
          },
        },
      });

      const parsed = safeParseJson(response.text, 'Daily Standup Report');
      return res.json(parsed);
    } catch (error) {
      return handleGeminiError(res, error, 'AI Daily Standup');
    }
  });

  // 6. AI Project Health Diagnostics
  const handleProjectHealth = async (req: Request, res: Response) => {
    try {
      const projectId = req.params.id || req.body?.projectId;
      const snapshot = req.body?.snapshot || { projectId };
      const ai = getGeminiClient();

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Evaluate the delivery health and risks of this software project:\n${JSON.stringify(snapshot).slice(0, 8000)}`,
        config: {
          systemInstruction:
            'You are an Engineering Delivery & Risk Analyst. Evaluate open vs completed tasks, overdue deadlines, unassigned work, blocked items, and open pull requests. Return a healthScore (0-100), status (HEALTHY, WARNING, or CRITICAL), concrete riskFactors, and actionable recommendations.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              healthScore: { type: Type.INTEGER },
              status: { type: Type.STRING },
              riskFactors: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              recommendations: { type: Type.STRING },
            },
            required: ['healthScore', 'status', 'riskFactors', 'recommendations'],
          },
        },
      });

      const parsed = safeParseJson(response.text, 'Project Health Diagnostics');
      return res.json(parsed);
    } catch (error) {
      return handleGeminiError(res, error, 'Project Health Diagnostics');
    }
  };

  app.post('/api/ai/project-health', handleProjectHealth);
  app.get('/api/ai/project-health/:id', handleProjectHealth);

  // 7. AI Sprint Planner
  app.post('/api/ai/generate-sprint', async (req: Request, res: Response) => {
    try {
      const { projectName, projectScope, sprintDuration, openTasks } = req.body || {};
      const ai = getGeminiClient();

      const prompt = [
        projectName ? `Project: ${projectName}` : '',
        `Scope/Objectives: ${String(projectScope || 'Core milestone delivery')}`,
        `Duration: ${Number(sprintDuration) || 14} days`,
        Array.isArray(openTasks) && openTasks.length > 0
          ? `Open Backlog Tasks:\n${JSON.stringify(openTasks.slice(0, 20))}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Propose the next focused agile sprint plan:\n${prompt}`,
        config: {
          systemInstruction:
            'You are an Agile Delivery Lead. Return a concise, realistic sprintName, sprintGoal, and up to 5 recommendedTasks.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              sprintName: { type: Type.STRING },
              sprintGoal: { type: Type.STRING },
              recommendedTasks: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['sprintName', 'sprintGoal', 'recommendedTasks'],
          },
        },
      });

      const parsed = safeParseJson(response.text, 'AI Sprint Planner');
      return res.json(parsed);
    } catch (error) {
      return handleGeminiError(res, error, 'AI Sprint Planner');
    }
  });

  // Non-AI /api/* requests: forward only if external Spring Boot backend is actually running
  const externalTarget = process.env.VITE_API_TARGET || 'http://localhost:8080';
  app.use('/api', async (req: Request, res: Response) => {
    const isUp = await checkUpstreamTarget(externalTarget);
    if (!isUp) {
      return res.status(503).json({ message: 'External backend server unavailable' });
    }
    try {
      const targetUrl = new URL(req.originalUrl, externalTarget);
      const upstreamRes = await fetch(targetUrl, {
        method: req.method,
        headers: {
          'content-type': req.headers['content-type'] || 'application/json',
          ...(req.headers.authorization ? { authorization: req.headers.authorization } : {}),
        },
        body: ['GET', 'HEAD'].includes(req.method) ? undefined : JSON.stringify(req.body),
      });
      const text = await upstreamRes.text();
      res.status(upstreamRes.status);
      const contentType = upstreamRes.headers.get('content-type');
      if (contentType) res.setHeader('Content-Type', contentType);
      return res.send(text);
    } catch {
      return res.status(503).json({ message: 'External backend proxy error' });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TaskFlow AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TaskFlow AI server:', err);
  process.exit(1);
});
