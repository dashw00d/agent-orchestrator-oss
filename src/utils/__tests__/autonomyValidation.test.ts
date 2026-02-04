import { describe, it, expect } from 'vitest';
import { validateAutonomyData } from '../autonomyValidation';
import type {
  Checkpoint,
  Blocker,
  OverrideDirective,
  PatternDocument,
  EscalationEvent,
  RecoveryStrategy,
  AuditEvent,
} from '../../types/autonomy';

describe('validateAutonomyData', () => {
  it('returns warnings for missing optional fields', () => {
    const checkpoints: Checkpoint[] = [
      {
        taskId: 'task-1',
        sessionKey: 'agent:main:main',
        status: 'in_progress',
        stepsCompleted: [],
        currentStep: { step: 1, description: 'Do thing' },
        metadata: {
          createdAt: new Date().toISOString(),
          lastUpdated: '',
          totalSteps: 1,
          phase: 'core-ui',
          complexity: 'S',
          agentRole: 'implementer',
        },
        confidence: 80,
        riskLevel: 'low',
      },
    ];

    const blockers: Blocker[] = [];
    const overrides: OverrideDirective[] = [];
    const patterns: PatternDocument[] = [];
    const escalations: EscalationEvent[] = [];
    const recovery: RecoveryStrategy[] = [];
    const audits: AuditEvent[] = [];

    const issues = validateAutonomyData({
      checkpoints,
      blockers,
      overrides,
      patterns,
      escalations,
      recoveryStrategies: recovery,
      escalationRules: null,
      auditEvents: audits,
    });

    expect(issues.length).toBeGreaterThan(0);
  });

  it('flags missing blocker fields', () => {
    const blockers: Blocker[] = [
      {
        blockerId: 'b1',
        taskId: '',
        sessionKey: 'agent:main:main',
        status: 'active',
        blockerType: 'technical',
        severity: 'high',
        detectedAt: new Date().toISOString(),
        context: {
          currentStep: '',
          error: '',
          attempts: 1,
          timeSpent: 5,
          confidence: 40,
        },
      },
    ];

    const issues = validateAutonomyData({
      checkpoints: [],
      blockers,
      overrides: [],
      patterns: [],
      escalations: [],
      recoveryStrategies: [],
      escalationRules: null,
      auditEvents: [],
    });

    expect(issues.some(issue => issue.entity === 'blocker')).toBe(true);
  });
});
