export type CheckpointStatus = 'in_progress' | 'blocked' | 'completed' | 'aborted';
export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface CheckpointStep {
  step: number;
  description: string;
  completedAt?: string;
  startedAt?: string;
  confidence?: number;
  artifacts?: string[];
  riskFlags?: string[];
}

export interface CheckpointNextStep {
  step: number;
  description: string;
  prerequisites?: string[];
  estimatedConfidence?: number;
  assignedTo?: string;
  handoffContext?: Record<string, unknown>;
}

export interface CheckpointMetadata {
  createdAt: string;
  lastUpdated: string;
  totalSteps: number;
  phase: string;
  complexity: string;
  agentRole: string;
  model?: string;
}

export interface PatternMatchSummary {
  queryUsed?: string;
  topResults?: Array<{
    patternId: string;
    score?: number;
    successRate?: number;
    timeSaved?: number;
  }>;
  confidenceBoost?: number;
  strategyAdjustment?: string;
}

export interface Checkpoint {
  taskId: string;
  sessionKey: string;
  status: CheckpointStatus;
  stepsCompleted: CheckpointStep[];
  currentStep: CheckpointStep;
  nextStep?: CheckpointNextStep;
  metadata: CheckpointMetadata;
  confidence: number;
  riskLevel: RiskLevel;
  recoveryHints?: string[];
  patternMatch?: PatternMatchSummary;
}

export type BlockerStatus = 'active' | 'investigating' | 'resolved' | 'escalated';
export type BlockerType = 'technical' | 'requirements' | 'dependencies' | 'timeout';
export type BlockerSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface BlockerContext {
  currentStep: string;
  error: string;
  stackTrace?: string;
  lastSuccessfulStep?: string;
  attempts: number;
  timeSpent: number;
  confidence: number;
  filesInvolved?: string[];
}

export interface BlockerAnalysis {
  rootCause?: string;
  triedSolutions?: string[];
  proposedNext?: string[];
}

export interface BlockerEscalation {
  autoEscalated?: boolean;
  reason?: string;
  notifiedAt?: string;
  humanResponse?: string | null;
  resolvedAt?: string | null;
}

export interface Blocker {
  blockerId: string;
  taskId: string;
  sessionKey: string;
  status: BlockerStatus;
  blockerType: BlockerType;
  severity: BlockerSeverity;
  detectedAt: string;
  context: BlockerContext;
  analysis?: BlockerAnalysis;
  escalation?: BlockerEscalation;
  patternMatch?: PatternMatchSummary;
}

export type OverrideAction = 'approve' | 'redirect' | 'abort' | 'adjust_confidence' | 'provide_hint';

export interface OverrideDirective {
  taskId: string;
  action: OverrideAction;
  createdBy: 'human';
  createdAt: string;
  newApproach?: string;
  confidenceAdjustment?: number;
  hint?: string;
  reason?: string;
  expires?: string;
}

export interface AutonomyIndex {
  updatedAt: string;
  items: string[];
}

export interface PatternDocument {
  id: string;
  category: string;
  context?: Record<string, unknown>;
  problem: string;
  solution?: Record<string, unknown>;
  outcome?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

export type EscalationSeverity = 'low' | 'medium' | 'high' | 'critical';
export type EscalationStatus = 'queued' | 'notified' | 'acknowledged' | 'resolved';

export interface EscalationEvent {
  escalationId: string;
  taskId?: string;
  severity: EscalationSeverity;
  status?: EscalationStatus;
  detectedAt: string;
  reason: string;
  channel?: string;
  summary?: string;
  context?: Record<string, unknown>;
}

export interface RecoveryStrategy {
  id: string;
  category: string;
  triggers: string[];
  steps: string[];
  fallback?: string[];
  lastUpdated?: string;
}

export interface EscalationRules {
  updatedAt?: string;
  thresholds?: {
    confidenceBelow?: number;
    attempts?: number;
    timeSpentSec?: number;
  };
  channels?: string[];
  notes?: string;
}

export type AuditEventType = 'override' | 'escalation_ack' | 'escalation_dismissed' | 'system';

export interface AuditEvent {
  id: string;
  type: AuditEventType;
  createdAt: string;
  actor: 'human' | 'agent' | 'system';
  taskId?: string;
  escalationId?: string;
  message?: string;
  details?: Record<string, unknown>;
}
