/**
 * TypeScript type definitions for Agent Orchestrator state files
 */

// ============================================================
// Task JSON Types
// ============================================================

export type TaskComplexity = 'S' | 'M' | 'L';
export type TaskPhase = string;

export type TaskStatus =
  | 'backlog'
  | 'ready'
  | 'in-progress'
  | 'review'
  | 'done'
  | 'pending'
  | 'completed'
  | 'archived';

export interface TaskNote {
  id: string;
  text: string;
  createdAt: string;
  createdBy: 'human' | 'agent';
}

export interface TaskResult {
  summary?: string;
  artifacts?: string[];
  completedAt?: string;
  sessionKey?: string;
}

export interface Task {
  id: string;
  title: string;
  complexity: TaskComplexity;
  phase: TaskPhase;
  status: TaskStatus;
  description: string;
  acceptance: string;
  completedAt?: string; // ISO timestamp or turn number
  projectId?: string;
  priority?: number;
  assignedAgent?: string;
  assignedRole?: string;
  sessionKey?: string;
  notes?: TaskNote[];
  result?: TaskResult;
  confidence?: number;
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string;
}

// ============================================================
// Progress Log Types (markdown)
// ============================================================

export type BuildRole = 'planner' | 'task_creator' | 'implementer' | 'reviewer';

export interface ProgressEntry {
  turnNumber: number;
  timestamp: string; // ISO or "YYYY-MM-DD HH:mm TZ" format
  role: BuildRole;
  task?: string; // Task title if role was implementer
  action: string; // What was done
  outcome: string; // Result summary
  deliverables?: string[]; // Created files or features
  next?: string; // What should happen next
}

// ============================================================
// State Types (markdown)
// ============================================================

export interface LastTurn {
  time: string;
  role: BuildRole;
  outcome: string;
}

export interface BuildStats {
  turnsCompleted: number;
  tasksCompleted: number;
  linesOfCode: number;
  lastHumanInput: string;
}

export interface BuildState {
  currentPhase: TaskPhase;
  currentRole: BuildRole;
  lastTurn: LastTurn;
  buildStats: BuildStats;
}

// ============================================================
// Legacy Markdown Blockers (optional)
// ============================================================

export interface Blocker {
  id: string; // Generated or assigned
  title: string;
  description: string;
  createdAt: string; // ISO timestamp
  resolvedAt?: string; // ISO timestamp if resolved
  resolution?: string; // How it was resolved
}

// ============================================================
// DECISIONS.md Types (if needed for display)
// ============================================================

export interface Decision {
  category: string; // e.g., "Tech Stack", "Architecture"
  question: string;
  decision: string;
  rationale: string;
  timestamp?: string;
}

// ============================================================
// PLAN.md Types (if needed for display)
// ============================================================

export interface PhaseInfo {
  name: TaskPhase;
  description: string;
  deliverables: string[];
  estimatedTasks: number;
}

export interface ProjectPlan {
  projectName: string;
  phases: PhaseInfo[];
  successCriteria: string[];
}

// ============================================================
// Agent Integration Types (for future phases)
// ============================================================

export interface AgentSession {
  sessionKey: string;
  label?: string;
  agentId: string;
  kind: string;
  lastActive: string; // ISO timestamp
  messageCount: number;
}

export interface CronJob {
  id: string;
  jobId?: string; // Alias for id (for compatibility)
  name: string;
  schedule: {
    kind: 'at' | 'every' | 'cron';
    expr?: string; // For cron
    everyMs?: number; // For every
    atMs?: number; // For at
    tz?: string; // Timezone for cron
  };
  enabled: boolean;
  lastRun?: string; // ISO timestamp
  nextRun?: string; // ISO timestamp
  sessionTarget: 'main' | 'isolated';
  payload: {
    kind: 'systemEvent' | 'agentTurn';
    text?: string;
    message?: string;
  };
}

// ============================================================
// Turn Log Types (meta/turn-log.jsonl)
// ============================================================

export interface TurnLogEntry {
  turn: number;
  timestamp: string;
  role: BuildRole;
  phase: TaskPhase;
  task?: string;
  complexity?: TaskComplexity;
  action?: string;
  outcome: string;
  
  // Artifacts and changes
  artifacts?: string[];
  deliverables?: string[];
  files_created?: string[];
  filesModified?: string[];
  linesAdded?: number;
  linesChanged?: number;
  lines_of_code?: number;
  
  // Quality metrics
  buildPassed?: boolean;
  typeCheckPassed?: boolean;
  bugsFixes?: number;
  
  // Task metadata
  tasksCreated?: number;
  next_task?: string;
  next?: string;
  next_role?: string;
  next_phase?: string;
  
  // Model and cost (if available)
  model?: string;
  tokens?: number;
  cost?: number;
  
  // Verification data
  verification?: Record<string, unknown>;
  
  // Additional notes
  notes?: string;
  phase_complete?: string;
  total_tasks_completed?: number;
}

// (intentionally left blank for future live update types)
