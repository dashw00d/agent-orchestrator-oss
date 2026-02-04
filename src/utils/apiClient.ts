/**
 * API Client for OpenClaw Gateway Integration (Local-first)
 *
 * Single-mode operation:
 * - Gateway tools for sessions/cron/memory
 * - Local workspace API for file I/O (via Vite middleware)
 */

import type { BuildState, Task, ProgressEntry, Blocker, TurnLogEntry, CronJob } from '../types/state';
import type { ProjectConfig, PhaseDefinition, RoleDefinition, SpecialistPrompt } from '../types/projects';
import type { AgentInfo } from '../types/agents';
import type { WorkspaceEntry } from '../types/workspace';
import type {
  Checkpoint,
  Blocker as AutonomyBlocker,
  BlockerSeverity,
  OverrideDirective,
  AutonomyIndex,
  PatternDocument,
  EscalationEvent,
  EscalationSeverity,
  RecoveryStrategy,
  EscalationRules,
  AuditEvent
} from '../types/autonomy';
import { parseState, parseProgress, parseBlockers } from './parser';
import { enqueueOperation, processQueue, type QueuedOperation } from './offlineQueue';

export interface ApiConfig {
  gatewayUrl?: string;
  gatewayToken?: string | null;
  workspacePath?: string;
  fileReadTool?: string;
  fileWriteTool?: string;
}

const DEFAULT_CONFIG: ApiConfig = {
  gatewayUrl: '/api/gateway',
  gatewayToken: null,
  workspacePath: '~/.openclaw/workspace',
};

// Load config from localStorage or use defaults
function getConfig(): ApiConfig {
  const stored = localStorage.getItem('agent-orchestrator-config');
  if (stored) {
    try {
      const parsed = JSON.parse(stored) as ApiConfig;
      const merged = { ...DEFAULT_CONFIG, ...parsed };
      if (merged.gatewayUrl && /^http:\/\/(127\.0\.0\.1|localhost):18789\/?$/.test(merged.gatewayUrl)) {
        merged.gatewayUrl = DEFAULT_CONFIG.gatewayUrl;
      }
      return merged;
    } catch {
      return DEFAULT_CONFIG;
    }
  }
  return DEFAULT_CONFIG;
}

export function setConfig(config: Partial<ApiConfig>): void {
  const current = getConfig();
  const updated = { ...current, ...config };
  localStorage.setItem('agent-orchestrator-config', JSON.stringify(updated));
}

// ============================================================
// Request management (retry, caching, dedupe)
// ============================================================

class GatewayError extends Error {
  status?: number;
  tool?: string;
  constructor(message: string, status?: number, tool?: string) {
    super(message);
    this.name = 'GatewayError';
    this.status = status;
    this.tool = tool;
  }
}

type InvokeOptions = {
  signal?: AbortSignal;
  cacheTtlMs?: number;
  retries?: number;
  timeoutMs?: number;
  dedupeKey?: string;
};

const inflightRequests = new Map<string, Promise<unknown>>();
const responseCache = new Map<string, { expiresAt: number; data: unknown }>();
const MAX_CACHE_SIZE = 200;

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, val]) => `"${key}":${stableStringify(val)}`);
  return `{${entries.join(',')}}`;
}

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function pruneCache(): void {
  const now = Date.now();
  for (const [key, entry] of responseCache) {
    if (entry.expiresAt <= now) {
      responseCache.delete(key);
    }
  }

  while (responseCache.size > MAX_CACHE_SIZE) {
    const oldestKey = responseCache.keys().next().value as string | undefined;
    if (!oldestKey) break;
    responseCache.delete(oldestKey);
  }
}

// ============================================================
// Gateway Tool Invocation
// ============================================================

/**
 * Session info returned from sessions_list tool
 */
export interface SessionInfo {
  sessionKey: string;
  sessionId: string;
  updatedAt: string;
  chatType?: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  compactionCount?: number;
  lastMessage?: {
    role: string;
    content: string;
  };
}

/**
 * Message from session history
 */
export interface SessionMessage {
  role: string;
  content: string;
  timestamp?: string;
}

// ============================================================
// Agent Operations
// ============================================================

function normalizeAgents(payload: unknown): AgentInfo[] {
  if (!payload || typeof payload !== 'object') return [];
  const record = payload as Record<string, unknown>;
  const list = (record.agents || record.list || record.items || record.data) as unknown[] | undefined;
  if (!Array.isArray(list)) return [];
  return list.map((entry) => {
    if (typeof entry === 'string') {
      return { id: entry, name: entry };
    }
    if (!entry || typeof entry !== 'object') {
      return { id: String(entry) };
    }
    const agent = entry as Record<string, unknown>;
    const identity = agent.identity && typeof agent.identity === 'object'
      ? agent.identity as Record<string, unknown>
      : undefined;
    return {
      id: (agent.id || agent.agentId || agent.key || agent.name || 'agent') as string,
      name: typeof agent.name === 'string' ? agent.name : undefined,
      model: typeof agent.model === 'string' ? agent.model : undefined,
      workspace: typeof agent.workspace === 'string' ? agent.workspace : undefined,
      identity: identity ? {
        name: typeof identity.name === 'string' ? identity.name : undefined,
        emoji: typeof identity.emoji === 'string' ? identity.emoji : undefined,
        avatar: typeof identity.avatar === 'string' ? identity.avatar : undefined,
      } : undefined,
      tools: Array.isArray(agent.tools) ? agent.tools.filter(item => typeof item === 'string') as string[] : undefined,
      default: typeof agent.default === 'boolean' ? agent.default : undefined,
    };
  });
}

export async function listAgents(): Promise<AgentInfo[]> {
  try {
    const result = await invokeTool<Record<string, unknown>>('agents_list', {}, { cacheTtlMs: 10000 });
    return normalizeAgents(result);
  } catch (error) {
    console.error('Failed to list agents:', error);
    return [];
  }
}

/**
 * Cron run info
 */
export interface CronRun {
  runId: string;
  jobId: string;
  startedAt: string;
  finishedAt?: string;
  status: 'running' | 'completed' | 'failed';
  error?: string;
}

/**
 * Invoke a Gateway tool via POST /tools/invoke
 */
async function invokeTool<T = unknown>(
  tool: string,
  args: Record<string, unknown> = {},
  options: InvokeOptions = {}
): Promise<T> {
  const config = getConfig();

  // Use the configured Gateway base URL (defaults to local proxy path)
  const baseUrl = config.gatewayUrl || DEFAULT_CONFIG.gatewayUrl!;

  const token = config.gatewayToken === undefined ? DEFAULT_CONFIG.gatewayToken : config.gatewayToken;
  const requestKey = options.dedupeKey || stableStringify({ tool, args });

  if (options.cacheTtlMs) {
    pruneCache();
    const cached = responseCache.get(requestKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T;
    }
  }

  const existing = inflightRequests.get(requestKey);
  if (existing) {
    return existing as Promise<T>;
  }

  const requestPromise = (async () => {
    const retries = options.retries ?? 2;
    const timeoutMs = options.timeoutMs ?? 15000;
    const retryStatuses = new Set([408, 429, 500, 502, 503, 504]);
    let attempt = 0;

    while (true) {
      // Check if external signal is already aborted before starting
      if (options.signal?.aborted) {
        return null; // Silent cancel
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);

      // If caller provides a signal, forward its abort to our controller
      const externalAbortHandler = () => controller.abort();
      options.signal?.addEventListener('abort', externalAbortHandler);

      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }

        const res = await fetch(`${baseUrl}/tools/invoke`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ tool, args }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errorText = await res.text();
          if (attempt < retries && retryStatuses.has(res.status)) {
            const delay = Math.min(8000, 500 * Math.pow(2, attempt)) + Math.floor(Math.random() * 250);
            attempt += 1;
            await sleep(delay);
            continue;
          }
          throw new GatewayError(`Gateway tool "${tool}" failed: ${res.status} ${errorText}`, res.status, tool);
        }

        const data = await res.json();

        // Unwrap Gateway response format: { ok: true, result: { details: {...} } }
        let unwrapped = data;
        if (data && typeof data === 'object' && 'result' in data) {
          unwrapped = data.result;
          // If result has 'details', use that (sessions_list returns this)
          if (unwrapped && typeof unwrapped === 'object' && 'details' in unwrapped) {
            unwrapped = unwrapped.details;
          }
        }

        if (options.cacheTtlMs) {
          responseCache.set(requestKey, { expiresAt: Date.now() + options.cacheTtlMs, data: unwrapped });
          pruneCache();
        }
        return unwrapped as T;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          // Check if this was an external cancellation vs timeout
          if (options.signal?.aborted) {
            return null; // Silent cancel for external abort
          }
          if (attempt < retries) {
            const delay = Math.min(8000, 500 * Math.pow(2, attempt)) + Math.floor(Math.random() * 250);
            attempt += 1;
            await sleep(delay);
            continue;
          }
          throw new GatewayError(`Gateway tool "${tool}" timed out after ${timeoutMs}ms`, 408, tool);
        }
        if (error instanceof GatewayError) {
          throw error;
        }
        if (attempt < retries) {
          const delay = Math.min(8000, 500 * Math.pow(2, attempt)) + Math.floor(Math.random() * 250);
          attempt += 1;
          await sleep(delay);
          continue;
        }
        const message = error instanceof Error ? error.message : 'Unknown error';
        throw new GatewayError(`Gateway tool "${tool}" failed: ${message}`, undefined, tool);
      } finally {
        clearTimeout(timeout);
        options.signal?.removeEventListener('abort', externalAbortHandler);
      }
    }
  })();

  inflightRequests.set(requestKey, requestPromise);

  try {
    const result = await requestPromise;
    return result as T;
  } finally {
    inflightRequests.delete(requestKey);
  }
}

function isToolNotFound(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /tool.*not (found|available)/i.test(message) || /unknown tool/i.test(message) || /not_found/i.test(message);
}

export function normalizeMessageContent(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object') {
          const entry = part as Record<string, unknown>;
          if (typeof entry.text === 'string') return entry.text;
          if (typeof entry.content === 'string') return entry.content;
          if (typeof entry.value === 'string') return entry.value;
        }
        return '';
      })
      .filter(Boolean)
      .join('\n');
  }
  if (content && typeof content === 'object') {
    const entry = content as Record<string, unknown>;
    if (typeof entry.text === 'string') return entry.text;
    if (typeof entry.content === 'string') return entry.content;
  }
  try {
    return JSON.stringify(content, null, 2);
  } catch {
    return String(content);
  }
}

// ============================================================
// Session Operations
// ============================================================

/**
 * Normalize Gateway session format to SessionInfo
 */
function normalizeSession(raw: any): SessionInfo {
  // Extract last message from messages array
  const messages = raw.messages || [];
  const lastMsg = messages[messages.length - 1];

  return {
    sessionKey: raw.key || raw.sessionKey,
    sessionId: raw.sessionId,
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt).toISOString() : new Date().toISOString(),
    chatType: raw.kind || raw.chatType,
    inputTokens: raw.usage?.input || raw.inputTokens || 0,
    outputTokens: raw.usage?.output || raw.outputTokens || 0,
    totalTokens: raw.totalTokens || raw.usage?.totalTokens || 0,
    compactionCount: raw.compactionCount,
    lastMessage: lastMsg ? {
      role: lastMsg.role,
      content: normalizeMessageContent(lastMsg.content)
    } : undefined,
  };
}

/**
 * List all active sessions from Gateway
 */
export async function listSessions(
  limit = 50,
  options: { throwOnError?: boolean; cacheTtlMs?: number; signal?: AbortSignal } = {}
): Promise<SessionInfo[]> {
  try {
    const result = await invokeTool<{ sessions: any[] }>('sessions_list', {
      limit,
      messageLimit: 1
    }, {
      signal: options.signal,
      cacheTtlMs: options.cacheTtlMs ?? 2000,
      dedupeKey: `sessions_list:${limit}`,
    });
    if (!result) return []; // Aborted
    const rawSessions = result.sessions || [];
    return rawSessions.map(normalizeSession);
  } catch (error) {
    if (options.throwOnError) {
      throw error;
    }
    console.error('Failed to list sessions:', error);
    return [];
  }
}

/**
 * Get message history for a session
 */
export async function getSessionHistory(
  sessionKey: string,
  limit = 20,
  options: { throwOnError?: boolean; signal?: AbortSignal } = {}
): Promise<SessionMessage[]> {
  try {
    const result = await invokeTool<{ messages?: Array<{ role?: unknown; content?: unknown; timestamp?: unknown }> }>('sessions_history', {
      sessionKey,
      limit
    }, {
      signal: options.signal,
      cacheTtlMs: 1000,
      dedupeKey: `sessions_history:${sessionKey}:${limit}`,
    });
    if (!result) return []; // Aborted
    const rawMessages = Array.isArray(result.messages) ? result.messages : [];
    return rawMessages.map((message) => ({
      role: typeof message.role === 'string' ? message.role : 'assistant',
      content: normalizeMessageContent(message.content),
      timestamp: typeof message.timestamp === 'string' ? message.timestamp : undefined,
    }));
  } catch (error) {
    if (options.throwOnError) {
      throw error;
    }
    console.error('Failed to get session history:', error);
    return [];
  }
}

/**
 * Send a message to a session
 */
export async function sendToSession(sessionKey: string, message: string): Promise<{ ok: boolean; error?: string }> {
  try {
    await invokeTool('sessions_send', { sessionKey, message }, { retries: 0 });
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

/**
 * Get current session status
 */
export async function getSessionStatus(): Promise<Record<string, unknown>> {
  try {
    return await invokeTool<Record<string, unknown>>('session_status', {}, { cacheTtlMs: 5000 });
  } catch (error) {
    console.error('Failed to get session status:', error);
    return {};
  }
}

// ============================================================
// Memory / Vector Operations
// ============================================================

export interface MemorySearchResult {
  id?: string;
  score?: number;
  content: string;
  source?: string;
  metadata?: Record<string, unknown>;
  sessionKey?: string;
}

function normalizeMemoryResults(raw: unknown): MemorySearchResult[] {
  if (!raw || typeof raw !== 'object') return [];
  const payload = raw as Record<string, unknown>;
  const results = (payload.results || payload.items || payload.matches) as unknown[] | undefined;
  if (!results || !Array.isArray(results)) return [];
  return results.map((item) => {
    if (typeof item === 'string') {
      return { content: item };
    }
    if (!item || typeof item !== 'object') {
      return { content: String(item) };
    }
    const entry = item as Record<string, unknown>;
    const content = String(entry.content ?? entry.text ?? entry.value ?? entry.snippet ?? '');
    return {
      id: entry.id as string | undefined,
      score: typeof entry.score === 'number' ? entry.score : undefined,
      content,
      source: entry.source as string | undefined,
      metadata: (entry.metadata as Record<string, unknown>) || undefined,
      sessionKey: entry.sessionKey as string | undefined,
    };
  }).filter(result => result.content);
}

export async function memorySearch(query: string, limit = 10, sessionKey?: string): Promise<MemorySearchResult[]> {
  const result = await invokeTool<Record<string, unknown>>('memory_search', {
    query,
    limit,
    sessionKey,
  }, { retries: 1 });
  return normalizeMemoryResults(result);
}

export async function memoryList(kind: 'facts' | 'learnings' = 'facts', limit = 20): Promise<MemorySearchResult[]> {
  const result = await invokeTool<Record<string, unknown>>('memory_list', {
    kind,
    limit,
  }, { retries: 1, cacheTtlMs: 5000 });
  return normalizeMemoryResults(result);
}

// ============================================================
// State Fetching
// ============================================================

const DEFAULT_FILE_READ_TOOLS = ['file_read', 'fs_read', 'workspace_read'];
const DEFAULT_FILE_LIST_TOOLS = ['file_list', 'fs_list', 'workspace_list', 'dir_list', 'ls'];
const DEFAULT_FILE_WRITE_TOOLS = ['file_write', 'fs_write', 'workspace_write'];
const DEFAULT_FILE_DELETE_TOOLS = ['file_delete', 'fs_delete', 'workspace_delete', 'file_remove', 'fs_remove', 'rm'];
const LOCAL_WORKSPACE_API = import.meta.env?.MODE !== 'test';
const WORKSPACE_IO_FALLBACK = false;

async function readWorkspaceFile(relativePath: string, signal?: AbortSignal): Promise<string | null> {
  const config = getConfig();
  const workspaceRoot = config.workspacePath || DEFAULT_CONFIG.workspacePath!;
  const path = relativePath.startsWith('/') ? relativePath : `${workspaceRoot.replace(/\/$/, '')}/${relativePath}`;

  // Prefer local workspace API — avoids hammering the gateway with tool probes
  if (LOCAL_WORKSPACE_API) {
    try {
      const response = await fetch(`/api/workspace/read?path=${encodeURIComponent(path)}`, { signal });
      if (response.status === 404) return null;
      if (!response.ok) return null;
      const data = await response.json();
      const content = extractFileContent(data as Record<string, unknown>);
      if (content !== null) return content;
    } catch (error) {
      // Silently ignore AbortError
      if (error instanceof DOMException && error.name === 'AbortError') {
        return null;
      }
      if (!WORKSPACE_IO_FALLBACK) {
        return null;
      }
      console.warn('Local workspace read failed, trying gateway tools:', error);
    }
  }

  if (!WORKSPACE_IO_FALLBACK) {
    return null;
  }

  // Fallback: try gateway file tools
  const toolCandidates = config.fileReadTool
    ? [config.fileReadTool]
    : DEFAULT_FILE_READ_TOOLS;

  for (const tool of toolCandidates) {
    try {
      const result = await invokeTool<Record<string, unknown>>(tool, { path, encoding: 'utf8' }, { retries: 0, signal });
      if (!result) return null; // Aborted
      const content = extractFileContent(result);
      if (content !== null) {
        if (!config.fileReadTool) {
          setConfig({ fileReadTool: tool });
        }
        return content;
      }
    } catch (error) {
      if (isToolNotFound(error)) {
        continue;
      }
      if (error instanceof GatewayError && error.status === 404) {
        return null;
      }
      throw error;
    }
  }
  return null;
}

export async function workspaceRead(path: string): Promise<string | null> {
  return readWorkspaceFile(path);
}

type FileListItem = string | Record<string, unknown>;

function extractFileList(result: unknown): FileListItem[] | null {
  if (Array.isArray(result)) return result as FileListItem[];
  if (typeof result === 'string') {
    return result.split('\n').map(line => line.trim()).filter(Boolean);
  }
  if (result && typeof result === 'object') {
    const payload = result as Record<string, unknown>;
    const list = (payload.files || payload.entries || payload.items || payload.children || payload.paths) as unknown;
    if (Array.isArray(list)) return list as FileListItem[];
  }
  return null;
}

function normalizeFilePaths(items: FileListItem[], baseDir: string): string[] {
  const normalized: string[] = [];
  const base = baseDir.replace(/\/$/, '');

  for (const item of items) {
    if (typeof item === 'string') {
      const path = item.trim();
      if (!path) continue;
      normalized.push(path.startsWith('/') ? path : `${base}/${path.replace(/^\/+/, '')}`);
      continue;
    }

    if (item && typeof item === 'object') {
      const entry = item as Record<string, unknown>;
      const type = typeof entry.type === 'string' ? entry.type : undefined;
      const isDir = entry.isDir === true || entry.isDirectory === true || type === 'dir' || type === 'directory';
      const isFile = entry.isFile === true || type === 'file' || (!isDir && type !== 'directory');

      if (!isFile) continue;

      const pathValue = (entry.path || entry.fullPath || entry.absolutePath || entry.name || entry.filename || entry.file) as string | undefined;
      if (!pathValue) continue;
      normalized.push(pathValue.startsWith('/') ? pathValue : `${base}/${pathValue.replace(/^\/+/, '')}`);
    }
  }

  return normalized;
}

async function listWorkspaceFiles(
  relativeDir: string,
  options: { jsonOnly?: boolean; includeIndex?: boolean; fallbackIndex?: boolean; signal?: AbortSignal } = {}
): Promise<string[]> {
  const config = getConfig();
  const workspaceRoot = config.workspacePath || DEFAULT_CONFIG.workspacePath!;
  const baseDir = relativeDir.startsWith('/')
    ? relativeDir
    : `${workspaceRoot.replace(/\/$/, '')}/${relativeDir.replace(/^\/+/, '')}`;

  // Prefer local workspace API — avoids hammering the gateway with tool probes
  if (LOCAL_WORKSPACE_API) {
    try {
      const response = await fetch(`/api/workspace/list?dir=${encodeURIComponent(baseDir)}`, { signal: options.signal });
      if (response.ok) {
        const data = await response.json();
        const list = extractFileList(data);
        if (list) {
          const paths = normalizeFilePaths(list, baseDir);
          const filtered = filterFileList(paths, options);
          if (filtered.length > 0) {
            return filtered;
          }
        }
        return [];
      } else if (response.status === 404) {
        return [];
      } else {
        // Non-OK, non-404 (e.g. 500) — don't fall through to gateway probes
        return [];
      }
    } catch (error) {
      // Silently ignore AbortError
      if (error instanceof DOMException && error.name === 'AbortError') {
        return [];
      }
      if (!WORKSPACE_IO_FALLBACK) {
        return [];
      }
      console.warn('Local workspace list failed, trying gateway tools:', error);
    }
  }

  if (!WORKSPACE_IO_FALLBACK) {
    return [];
  }

  // Fallback: try gateway file tools
  for (const tool of DEFAULT_FILE_LIST_TOOLS) {
    try {
      const result = await invokeTool<unknown>(tool, { path: baseDir, recursive: false }, { retries: 0, signal: options.signal });
      if (!result) return []; // Aborted
      const list = extractFileList(result);
      if (!list) continue;
      const paths = normalizeFilePaths(list, baseDir);
      const filtered = filterFileList(paths, options);
      if (filtered.length > 0) {
        return filtered;
      }
    } catch (error) {
      if (isToolNotFound(error)) {
        continue;
      }
      const status = error instanceof GatewayError ? error.status : undefined;
      if (status === 404) return [];
    }
  }

  if (options.fallbackIndex) {
    const indexPath = `${relativeDir.replace(/\/$/, '')}/index.json`;
    const index = await readWorkspaceJson<AutonomyIndex>(indexPath, options.signal);
    if (index?.items?.length) {
      const items = index.items.map(item => item.trim()).filter(Boolean);
      const paths = items.map(item => item.startsWith('/') ? item : `${baseDir}/${item.replace(/^\/+/, '')}`);
      return filterFileList(paths, { ...options, includeIndex: false });
    }
  }

  return [];
}

function filterFileList(
  paths: string[],
  options: { jsonOnly?: boolean; includeIndex?: boolean }
): string[] {
  const includeIndex = options.includeIndex ?? false;
  const seen = new Set<string>();
  return paths.filter((path) => {
    if (!path) return false;
    const normalized = path.trim();
    if (!normalized) return false;
    if (!includeIndex && normalized.endsWith('/index.json')) return false;
    if (options.jsonOnly && !normalized.toLowerCase().endsWith('.json')) return false;
    if (seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  });
}

async function readWorkspaceJson<T>(relativePath: string, signal?: AbortSignal): Promise<T | null> {
  const content = await readWorkspaceFile(relativePath, signal);
  if (!content) return null;
  try {
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}

async function writeWorkspaceFile(relativePath: string, content: string): Promise<boolean> {
  const config = getConfig();
  const workspaceRoot = config.workspacePath || DEFAULT_CONFIG.workspacePath!;
  const path = relativePath.startsWith('/') ? relativePath : `${workspaceRoot.replace(/\/$/, '')}/${relativePath}`;

  // Prefer local workspace API
  if (LOCAL_WORKSPACE_API) {
    try {
      const response = await fetch('/api/workspace/write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, content }),
      });
      if (response.ok) return true;
      
      // If offline, queue the operation
      if (!navigator.onLine || response.status === 503) {
        await enqueueOperation('update', 'file', relativePath, { content });
        return true; // Optimistic success
      }
    } catch (error) {
      // Network error - queue for offline sync
      if (error instanceof TypeError && error.message.includes('fetch')) {
        await enqueueOperation('update', 'file', relativePath, { content });
        return true; // Optimistic success
      }
      
      if (!WORKSPACE_IO_FALLBACK) {
        return false;
      }
      console.warn('Local workspace write failed, trying gateway tools:', error);
    }
  }

  if (!WORKSPACE_IO_FALLBACK) {
    return false;
  }

  // Fallback: try gateway file tools
  const toolCandidates = config.fileWriteTool
    ? [config.fileWriteTool]
    : DEFAULT_FILE_WRITE_TOOLS;

  for (const tool of toolCandidates) {
    try {
      await invokeTool(tool, { path, content, encoding: 'utf8' }, { retries: 0 });
      if (!config.fileWriteTool) {
        setConfig({ fileWriteTool: tool });
      }
      return true;
    } catch (error) {
      if (isToolNotFound(error)) {
        continue;
      }
      const status = error instanceof GatewayError ? error.status : undefined;
      if (status === 404 || status === 403) {
        continue;
      }
    }
  }

  return false;
}

export async function workspaceWrite(path: string, content: string): Promise<boolean> {
  return writeWorkspaceFile(path, content);
}

async function writeWorkspaceJson(relativePath: string, value: unknown): Promise<boolean> {
  const content = JSON.stringify(value, null, 2);
  return writeWorkspaceFile(relativePath, content);
}

async function deleteWorkspaceFile(relativePath: string): Promise<boolean> {
  const config = getConfig();
  const workspaceRoot = config.workspacePath || DEFAULT_CONFIG.workspacePath!;
  const path = relativePath.startsWith('/') ? relativePath : `${workspaceRoot.replace(/\/$/, '')}/${relativePath}`;

  // Prefer local workspace API
  if (LOCAL_WORKSPACE_API) {
    try {
      const response = await fetch('/api/workspace/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path }),
      });
      if (response.ok) return true;
    } catch (error) {
      if (!WORKSPACE_IO_FALLBACK) {
        return false;
      }
      console.warn('Local workspace delete failed, trying gateway tools:', error);
    }
  }

  if (!WORKSPACE_IO_FALLBACK) {
    return false;
  }

  // Fallback: try gateway file tools
  for (const tool of DEFAULT_FILE_DELETE_TOOLS) {
    try {
      await invokeTool(tool, { path }, { retries: 0 });
      return true;
    } catch (error) {
      if (isToolNotFound(error)) {
        continue;
      }
      const status = error instanceof GatewayError ? error.status : undefined;
      if (status === 404) return true;
    }
  }
  return false;
}

export async function workspaceDelete(path: string): Promise<boolean> {
  return deleteWorkspaceFile(path);
}

export async function listWorkspaceEntries(relativeDir: string): Promise<WorkspaceEntry[]> {
  const config = getConfig();
  const workspaceRoot = config.workspacePath || DEFAULT_CONFIG.workspacePath!;
  const baseDir = relativeDir.startsWith('/')
    ? relativeDir
    : `${workspaceRoot.replace(/\/$/, '')}/${relativeDir.replace(/^\/+/, '')}`;

  if (!LOCAL_WORKSPACE_API) {
    return [];
  }

  try {
    const response = await fetch(`/api/workspace/list?dir=${encodeURIComponent(baseDir)}`);
    if (!response.ok) return [];
    const data = await response.json();
    const files = Array.isArray(data.files) ? data.files : [];
    return files.map((entry: any) => ({
      name: String(entry.name ?? ''),
      path: String(entry.path ?? entry.fullPath ?? entry.absolutePath ?? ''),
      isDirectory: Boolean(entry.isDirectory || entry.type === 'directory' || entry.type === 'dir'),
      type: typeof entry.type === 'string' ? entry.type : undefined,
    })).filter((entry: WorkspaceEntry) => entry.name && entry.path);
  } catch (error) {
    console.warn('Local workspace list failed:', error);
    return [];
  }
}

function extractFileContent(result: Record<string, unknown>): string | null {
  if (typeof result === 'string') return result;
  const content = result.content ?? result.text ?? result.data ?? result.file;
  if (typeof content === 'string') return content;
  return null;
}

export function getWorkspaceRootPath(): string {
  const config = getConfig();
  return (config.workspacePath || DEFAULT_CONFIG.workspacePath || '').replace(/\/$/, '');
}

function toWorkspaceRelativePath(path: string): string {
  const root = getWorkspaceRootPath();
  if (root && path.startsWith(root)) {
    const trimmed = path.slice(root.length);
    return trimmed.startsWith('/') ? trimmed.slice(1) : trimmed;
  }
  return path.replace(/^\/+/, '');
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'project';
}

function createId(prefix = 'item'): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const DEFAULT_PHASES: PhaseDefinition[] = [
  { name: 'planning', order: 1 },
  { name: 'foundation', order: 2 },
  { name: 'core-ui', order: 3 },
  { name: 'agent-integration', order: 4 },
  { name: 'live-features', order: 5 },
  { name: 'polish', order: 6 },
  { name: 'evolution', order: 7 },
];

const DEFAULT_ROLES: RoleDefinition[] = [
  { name: 'planner' },
  { name: 'task_creator' },
  { name: 'implementer' },
  { name: 'reviewer' },
];

function normalizeListPayload<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    const items = record.items || record.entries || record.data || record.list || record.phases || record.roles || record.prompts;
    if (Array.isArray(items)) return items as T[];
  }
  return [];
}

export async function listProjects(signal?: AbortSignal): Promise<ProjectConfig[]> {
  const files = await listWorkspaceFiles('projects', { jsonOnly: true, includeIndex: false, fallbackIndex: true, signal });
  const projects: ProjectConfig[] = [];
  for (const filePath of files) {
    const relative = toWorkspaceRelativePath(filePath);
    const project = await readWorkspaceJson<ProjectConfig>(relative, signal);
    if (!project) continue;
    const filename = relative.split('/').pop() || 'project.json';
    const inferredId = filename.replace(/\.json$/i, '');
    projects.push({
      ...project,
      id: project.id || inferredId,
      name: project.name || inferredId,
    });
  }
  return projects.sort((a, b) => a.name.localeCompare(b.name));
}

export async function createProject(input: Partial<ProjectConfig>): Promise<ProjectConfig | null> {
  const now = new Date().toISOString();
  const name = input.name?.trim() || 'New Project';
  const id = input.id?.trim() || slugify(name);
  const project: ProjectConfig = {
    id,
    name,
    description: input.description?.trim() || '',
    workspacePath: input.workspacePath,
    objective: input.objective,
    currentPhase: input.currentPhase || input.defaultPhase,
    currentRole: input.currentRole || input.defaultRole,
    defaultPhase: input.defaultPhase || 'foundation',
    defaultRole: input.defaultRole || 'planner',
    phasesPath: input.phasesPath || 'phases/phases.json',
    rolesPath: input.rolesPath || 'roles/roles.json',
    specialistPromptsPath: input.specialistPromptsPath || 'prompts/specialists.json',
    autonomy: input.autonomy || {
      enabled: true,
      dispatchIntervalMs: 300000,
      maxConcurrentSessions: 2,
    },
    createdAt: now,
    updatedAt: now,
  };
  const ok = await writeWorkspaceJson(`projects/${id}.json`, project);
  if (!ok) return null;

  // Scaffold project: create memory dir, BRAIN.md, tag ChromaDB
  try {
    await fetch('/api/workspace/scaffold-project', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: id,
        name: project.name,
        workspacePath: project.workspacePath,
      }),
    });
  } catch {
    // Scaffold is best-effort — project still created even if this fails
  }

  return project;
}

export async function updateProject(id: string, patch: Partial<ProjectConfig>): Promise<ProjectConfig | null> {
  const existing = await readWorkspaceJson<ProjectConfig>(`projects/${id}.json`);
  if (!existing) return null;
  const updated: ProjectConfig = {
    ...existing,
    ...patch,
    id: existing.id || id,
    name: patch.name?.trim() || existing.name || id,
    updatedAt: new Date().toISOString(),
  };
  const ok = await writeWorkspaceJson(`projects/${id}.json`, updated);
  return ok ? updated : null;
}

export async function deleteProject(id: string): Promise<boolean> {
  return deleteWorkspaceFile(`projects/${id}.json`);
}

export async function listTasks(projectId?: string): Promise<Task[]> {
  const files = await listWorkspaceFiles('tasks', { jsonOnly: true, includeIndex: false, fallbackIndex: true });
  const tasks: Task[] = [];
  for (const filePath of files) {
    const relative = toWorkspaceRelativePath(filePath);
    const task = await readWorkspaceJson<Task>(relative);
    if (!task) continue;
    if (task.archivedAt) continue;
    if (projectId && task.projectId !== projectId) continue;
    tasks.push(task);
  }
  return tasks.sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
}

export async function createTask(input: Partial<Task>): Promise<Task | null> {
  if (!input.projectId) return null;
  const now = new Date().toISOString();
  const id = input.id?.trim() || createId('task');
  const task: Task = {
    id,
    projectId: input.projectId,
    title: input.title?.trim() || 'New Task',
    description: input.description || '',
    acceptance: input.acceptance || '',
    status: input.status || 'backlog',
    phase: input.phase || 'foundation',
    complexity: input.complexity || 'M',
    priority: input.priority ?? 0,
    assignedAgent: input.assignedAgent,
    assignedRole: input.assignedRole,
    sessionKey: input.sessionKey,
    notes: input.notes || [],
    result: input.result,
    confidence: input.confidence,
    createdAt: now,
    updatedAt: now,
  };
  const ok = await writeWorkspaceJson(`tasks/${id}.json`, task);
  return ok ? task : null;
}

export async function updateTask(id: string, patch: Partial<Task>): Promise<Task | null> {
  const existing = await readWorkspaceJson<Task>(`tasks/${id}.json`);
  if (!existing) return null;
  const updated: Task = {
    ...existing,
    ...patch,
    id: existing.id || id,
    title: patch.title?.trim() || existing.title,
    updatedAt: new Date().toISOString(),
  };
  const ok = await writeWorkspaceJson(`tasks/${id}.json`, updated);
  return ok ? updated : null;
}

export async function deleteTask(id: string): Promise<boolean> {
  const removed = await deleteWorkspaceFile(`tasks/${id}.json`);
  if (removed) return true;
  const existing = await readWorkspaceJson<Task>(`tasks/${id}.json`);
  if (!existing) return false;
  const archived: Task = {
    ...existing,
    archivedAt: new Date().toISOString(),
    status: existing.status === 'done' || existing.status === 'completed' ? existing.status : 'done',
  };
  return writeWorkspaceJson(`tasks/${id}.json`, archived);
}

export async function listPhases(project?: ProjectConfig | null, signal?: AbortSignal): Promise<PhaseDefinition[]> {
  const path = project?.phasesPath || 'phases/phases.json';
  const data = await readWorkspaceJson<unknown>(path, signal);
  const phases = normalizeListPayload<PhaseDefinition>(data);
  return phases.length ? phases : DEFAULT_PHASES;
}

export async function writePhases(project: ProjectConfig, phases: PhaseDefinition[]): Promise<boolean> {
  const path = project.phasesPath || 'phases/phases.json';
  return writeWorkspaceJson(path, phases);
}

export async function listRoles(project?: ProjectConfig | null, signal?: AbortSignal): Promise<RoleDefinition[]> {
  const path = project?.rolesPath || 'roles/roles.json';
  const data = await readWorkspaceJson<unknown>(path, signal);
  const roles = normalizeListPayload<RoleDefinition>(data);
  return roles.length ? roles : DEFAULT_ROLES;
}

export async function writeRoles(project: ProjectConfig, roles: RoleDefinition[]): Promise<boolean> {
  const path = project.rolesPath || 'roles/roles.json';
  return writeWorkspaceJson(path, roles);
}

export async function readPrompts(project?: ProjectConfig | null, signal?: AbortSignal): Promise<SpecialistPrompt[]> {
  const path = project?.specialistPromptsPath || 'prompts/specialists.json';
  const data = await readWorkspaceJson<unknown>(path, signal);
  return normalizeListPayload<SpecialistPrompt>(data);
}

export async function writePrompts(project: ProjectConfig, prompts: SpecialistPrompt[]): Promise<boolean> {
  const path = project.specialistPromptsPath || 'prompts/specialists.json';
  return writeWorkspaceJson(path, prompts);
}

export async function updatePhase(projectId: string, phase: string): Promise<ProjectConfig | null> {
  return updateProject(projectId, { currentPhase: phase });
}

export async function updateRole(projectId: string, role: string): Promise<ProjectConfig | null> {
  return updateProject(projectId, { currentRole: role });
}

export async function spawnAgent(
  task: Task,
  options: {
    role?: string;
    model?: string;
    project?: ProjectConfig;
    sessionTarget?: 'isolated' | 'main';
    message?: string;
    prompt?: string;
    agentId?: string;
  } = {}
): Promise<{ ok: boolean; sessionKey?: string; error?: string }> {
  const role = options.role || task.assignedRole || options.project?.currentRole || 'implementer';
  const promptBlock = options.prompt ? `${options.prompt.trim()}\n\n---\n\n` : '';
  const message = options.message || [
    promptBlock,
    `You are assigned task "${task.title}" (${task.id}).`,
    `Project: ${task.projectId || options.project?.name || 'unknown'}`,
    `Phase: ${task.phase || options.project?.currentPhase || 'foundation'}`,
    `Role: ${role}`,
    task.description ? `Description: ${task.description}` : null,
    task.acceptance ? `Acceptance: ${task.acceptance}` : null,
    task.notes && task.notes.length ? `Notes:\n${task.notes.map(note => `- ${note.text}`).join('\n')}` : null,
  ].filter(Boolean).join('\n');

  try {
    const payload: Record<string, unknown> = {
      task: message,
      model: options.model,
      label: `${task.id}`,
    };
    if (options.agentId) {
      payload.agentId = options.agentId;
    }

    try {
      const result = await invokeTool<Record<string, unknown>>('sessions_spawn', payload, { retries: 0 });
      const sessionKey = typeof result.sessionKey === 'string' ? result.sessionKey : undefined;
      return { ok: true, sessionKey };
    } catch (error) {
      if (options.agentId) {
        const fallbackPayload = { ...payload };
        delete fallbackPayload.agentId;
        const result = await invokeTool<Record<string, unknown>>('sessions_spawn', fallbackPayload, { retries: 0 });
        const sessionKey = typeof result.sessionKey === 'string' ? result.sessionKey : undefined;
        return { ok: true, sessionKey };
      }
      throw error;
    }
  } catch (error) {
    const messageText = error instanceof Error ? error.message : 'Failed to spawn session';
    return { ok: false, error: messageText };
  }
}

/**
 * Fetch state from workspace (local API)
 */
async function fetchProdState(): Promise<{
  state: BuildState | null;
  tasks: Task[];
  progress: ProgressEntry[];
  blockers: Blocker[];
  turnLog: TurnLogEntry[];
}> {
  const [stateText, progressText, blockersText, turnLogText] = await Promise.all([
    readWorkspaceFile('STATE.md'),
    readWorkspaceFile('PROGRESS.md'),
    readWorkspaceFile('BLOCKERS.md'),
    readWorkspaceFile('meta/turn-log.jsonl'),
  ]);

  const parsed = {
    state: stateText ? parseState(stateText) : null,
    tasks: [],
    progress: progressText ? parseProgress(progressText) : [],
    blockers: blockersText ? parseBlockers(blockersText) : [],
    turnLog: turnLogText
      ? turnLogText.trim().split('\n').filter(Boolean).map(line => JSON.parse(line))
      : [],
  };

  return parsed;
}

/**
 * Fetch state from workspace (local)
 */
export async function fetchState(): Promise<{
  state: BuildState | null;
  tasks: Task[];
  progress: ProgressEntry[];
  blockers: Blocker[];
  turnLog: TurnLogEntry[];
}> {
  return fetchProdState();
}

// ============================================================
// Cron Operations
// ============================================================

/**
 * Fetch cron jobs from Gateway
 */
export async function fetchCronJobs(): Promise<CronJob[]> {
  try {
    const result = await invokeTool<{ jobs: CronJob[] }>('cron', { action: 'list' }, {
      cacheTtlMs: 5000,
      dedupeKey: 'cron:list',
    });
    return result.jobs || [];
  } catch (error) {
    console.error('Failed to fetch cron jobs from Gateway:', error);
    return [];
  }
}

/**
 * Get runs for a specific cron job
 */
export async function getCronRuns(jobId: string): Promise<CronRun[]> {
  try {
    const result = await invokeTool<{ runs: CronRun[] }>('cron', { action: 'runs', jobId }, { cacheTtlMs: 2000 });
    return result.runs || [];
  } catch (error) {
    console.error('Failed to fetch cron runs:', error);
    return [];
  }
}

// ============================================================
// Autonomy Workspace Operations
// ============================================================

export async function readCheckpoint(taskId: string, signal?: AbortSignal): Promise<Checkpoint | null> {
  return readWorkspaceJson<Checkpoint>(`checkpoints/${taskId}.json`, signal);
}

export async function listCheckpoints(signal?: AbortSignal): Promise<Checkpoint[]> {
  const files = await listWorkspaceFiles('checkpoints', { jsonOnly: true, fallbackIndex: true, signal });
  const entries = await Promise.all(files.map(file => readWorkspaceJson<Checkpoint>(file, signal)));
  return entries.filter((entry): entry is Checkpoint => Boolean(entry));
}

export async function writeCheckpoint(checkpoint: Checkpoint): Promise<boolean> {
  return writeWorkspaceJson(`checkpoints/${checkpoint.taskId}.json`, checkpoint);
}

export async function listBlockers(signal?: AbortSignal): Promise<AutonomyBlocker[]> {
  const files = await listWorkspaceFiles('blockers', { jsonOnly: true, fallbackIndex: true, signal });
  const entries = await Promise.all(files.map(file => readWorkspaceJson<AutonomyBlocker>(file, signal)));
  return entries.filter((entry): entry is AutonomyBlocker => Boolean(entry));
}

export async function createBlocker(input: {
  title: string;
  description: string;
  severity?: BlockerSeverity;
  taskId?: string;
}): Promise<AutonomyBlocker | null> {
  const now = new Date().toISOString();
  const blockerId = createId('blocker');
  const blocker: AutonomyBlocker = {
    blockerId,
    taskId: input.taskId || 'manual',
    sessionKey: 'human',
    status: 'active',
    blockerType: 'requirements',
    severity: input.severity || 'medium',
    detectedAt: now,
    context: {
      currentStep: input.title,
      error: input.description,
      attempts: 0,
      timeSpent: 0,
      confidence: 50,
    },
  };
  const ok = await writeWorkspaceJson(`blockers/${blockerId}.json`, blocker);
  return ok ? blocker : null;
}

export async function listOverrides(signal?: AbortSignal): Promise<OverrideDirective[]> {
  const files = await listWorkspaceFiles('overrides', { jsonOnly: true, fallbackIndex: false, signal });
  const entries = await Promise.all(files.map(file => readWorkspaceJson<OverrideDirective>(file, signal)));
  return entries.filter((entry): entry is OverrideDirective => Boolean(entry));
}

export async function listPatterns(signal?: AbortSignal): Promise<PatternDocument[]> {
  const files = await listWorkspaceFiles('patterns', { jsonOnly: true, fallbackIndex: true, signal });
  const entries = await Promise.all(files.map(file => readWorkspaceJson<PatternDocument>(file, signal)));
  return entries.filter((entry): entry is PatternDocument => Boolean(entry));
}

export async function listEscalations(signal?: AbortSignal): Promise<EscalationEvent[]> {
  const files = await listWorkspaceFiles('escalations', { jsonOnly: true, fallbackIndex: true, signal });
  const entries = await Promise.all(files.map(file => readWorkspaceJson<EscalationEvent>(file, signal)));
  return entries.filter((entry): entry is EscalationEvent => Boolean(entry));
}

export async function createEscalation(input: {
  taskId?: string;
  severity?: EscalationSeverity;
  reason: string;
  summary?: string;
  context?: Record<string, unknown>;
}): Promise<EscalationEvent | null> {
  const escalation: EscalationEvent = {
    escalationId: createId('escalation'),
    taskId: input.taskId,
    severity: input.severity || 'medium',
    status: 'queued',
    detectedAt: new Date().toISOString(),
    reason: input.reason,
    summary: input.summary,
    context: input.context,
  };
  const ok = await writeWorkspaceJson(`escalations/${escalation.escalationId}.json`, escalation);
  return ok ? escalation : null;
}

export async function readRecoveryStrategies(signal?: AbortSignal): Promise<RecoveryStrategy[] | null> {
  const data = await readWorkspaceJson<RecoveryStrategy[] | { strategies?: RecoveryStrategy[] }>('recovery-strategies.json', signal);
  if (!data) return null;
  if (Array.isArray(data)) return data;
  return Array.isArray(data.strategies) ? data.strategies : null;
}

export async function readEscalationRules(project?: ProjectConfig | null, signal?: AbortSignal): Promise<EscalationRules | null> {
  const path = project?.autonomy?.escalationRulesPath || 'escalation-rules.json';
  return readWorkspaceJson<EscalationRules>(path, signal);
}

export async function listAuditEvents(signal?: AbortSignal): Promise<AuditEvent[]> {
  const files = await listWorkspaceFiles('audit', { jsonOnly: true, fallbackIndex: true, signal });
  const entries = await Promise.all(files.map(file => readWorkspaceJson<AuditEvent>(file, signal)));
  return entries.filter((entry): entry is AuditEvent => Boolean(entry));
}

export async function writeAuditEvent(
  event: AuditEvent
): Promise<{ ok: boolean; mode: 'file_write' | 'session'; error?: string }> {
  const content = JSON.stringify(event, null, 2);

  try {
    const filename = `audit/${event.id}.json`;
    const wrote = await writeWorkspaceFile(filename, content);
    if (wrote) {
      return { ok: true, mode: 'file_write' };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return { ok: false, mode: 'file_write', error: message };
  }

  // Session fallback removed — never write to main session from the dashboard.
  // Local workspace API is the only write path.
  return { ok: false, mode: 'file_write', error: 'Local workspace write failed and no fallback available' };
}

export async function writeOverrideDirective(
  directive: OverrideDirective
): Promise<{ ok: boolean; mode: 'file_write' | 'session'; error?: string }> {
  const content = JSON.stringify(directive, null, 2);

  try {
    const wrote = await writeWorkspaceFile(`overrides/${directive.taskId}.json`, content);
    if (wrote) {
      return { ok: true, mode: 'file_write' };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return { ok: false, mode: 'file_write', error: message };
  }

  // Session fallback removed — never write to main session from the dashboard.
  // Local workspace API is the only write path.
  return { ok: false, mode: 'file_write', error: 'Local workspace write failed and no fallback available' };
}

// ============================================================
// Offline Queue Processing
// ============================================================

/**
 * Process offline queue and sync pending operations
 */
export async function syncOfflineQueue(): Promise<{ success: number; failed: number }> {
  let successCount = 0;
  let failedCount = 0;

  const processed = await processQueue(async (operation: QueuedOperation) => {
    try {
      switch (operation.type) {
        case 'create':
        case 'update': {
          if (operation.data && typeof operation.data === 'object' && 'content' in operation.data) {
            const { content } = operation.data as { content: string };
            const success = await writeWorkspaceFile(operation.path, content);
            if (success) {
              successCount++;
              return true;
            }
          }
          failedCount++;
          return false;
        }
        
        case 'delete': {
          const success = await deleteWorkspaceFile(operation.path);
          if (success) {
            successCount++;
            return true;
          }
          failedCount++;
          return false;
        }
        
        default:
          failedCount++;
          return false;
      }
    } catch (error) {
      console.error('Failed to process queued operation:', error);
      failedCount++;
      return false;
    }
  });

  console.log(`[Offline Queue] Processed ${processed} operations: ${successCount} succeeded, ${failedCount} failed`);
  
  return { success: successCount, failed: failedCount };
}

/**
 * Auto-sync when coming online
 */
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    console.log('[Offline] Connection restored, syncing queue...');
    syncOfflineQueue().catch(console.error);
  });
}

// ============================================================
// Connection Testing
// ============================================================

/**
 * Test Gateway connection
 */
export async function testConnection(): Promise<{ ok: boolean; error?: string }> {
  try {
    const sessions = await listSessions(1, { throwOnError: true, cacheTtlMs: 0 });
    return { ok: true, error: sessions.length === 0 ? 'Connected but no sessions found' : undefined };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}
