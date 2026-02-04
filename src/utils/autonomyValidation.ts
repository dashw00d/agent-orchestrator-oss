import type {
  Checkpoint,
  Blocker,
  OverrideDirective,
  PatternDocument,
  EscalationEvent,
  RecoveryStrategy,
  EscalationRules,
  AuditEvent,
} from '../types/autonomy';

export interface ValidationIssue {
  level: 'warning' | 'error';
  entity: string;
  id?: string;
  message: string;
}

export function validateAutonomyData(payload: {
  checkpoints: Checkpoint[];
  blockers: Blocker[];
  overrides: OverrideDirective[];
  patterns: PatternDocument[];
  escalations: EscalationEvent[];
  recoveryStrategies: RecoveryStrategy[];
  escalationRules: EscalationRules | null;
  auditEvents: AuditEvent[];
}): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  payload.checkpoints.forEach((cp) => {
    if (!cp.taskId || !cp.sessionKey || !cp.currentStep) {
      issues.push({
        level: 'error',
        entity: 'checkpoint',
        id: cp.taskId,
        message: 'Checkpoint missing required fields (taskId/sessionKey/currentStep).',
      });
    }
    if (!cp.metadata?.lastUpdated) {
      issues.push({
        level: 'warning',
        entity: 'checkpoint',
        id: cp.taskId,
        message: 'Checkpoint missing metadata.lastUpdated.',
      });
    }
  });

  payload.blockers.forEach((blocker) => {
    if (!blocker.blockerId || !blocker.taskId || !blocker.context) {
      issues.push({
        level: 'error',
        entity: 'blocker',
        id: blocker.blockerId,
        message: 'Blocker missing required fields (blockerId/taskId/context).',
      });
    }
    if (!blocker.context.error) {
      issues.push({
        level: 'warning',
        entity: 'blocker',
        id: blocker.blockerId,
        message: 'Blocker missing context.error.',
      });
    }
  });

  payload.overrides.forEach((override) => {
    if (!override.taskId || !override.action) {
      issues.push({
        level: 'error',
        entity: 'override',
        id: override.taskId,
        message: 'Override missing required fields (taskId/action).',
      });
    }
  });

  payload.patterns.forEach((pattern) => {
    if (!pattern.id || !pattern.problem || !pattern.category) {
      issues.push({
        level: 'warning',
        entity: 'pattern',
        id: pattern.id,
        message: 'Pattern missing id/problem/category.',
      });
    }
  });

  payload.escalations.forEach((event) => {
    if (!event.escalationId || !event.detectedAt || !event.reason) {
      issues.push({
        level: 'warning',
        entity: 'escalation',
        id: event.escalationId,
        message: 'Escalation missing escalationId/detectedAt/reason.',
      });
    }
  });

  payload.recoveryStrategies.forEach((strategy) => {
    if (!strategy.id || !strategy.steps?.length) {
      issues.push({
        level: 'warning',
        entity: 'recovery',
        id: strategy.id,
        message: 'Recovery strategy missing id or steps.',
      });
    }
  });

  if (payload.escalationRules && !payload.escalationRules.thresholds) {
    issues.push({
      level: 'warning',
      entity: 'rules',
      message: 'Escalation rules missing thresholds.',
    });
  }

  payload.auditEvents.forEach((event) => {
    if (!event.id || !event.type || !event.createdAt) {
      issues.push({
        level: 'warning',
        entity: 'audit',
        id: event.id,
        message: 'Audit event missing id/type/createdAt.',
      });
    }
  });

  return issues;
}
