import { useMemo, useState } from 'react';
import type {
  Blocker,
  Checkpoint,
  OverrideDirective,
  PatternDocument,
  EscalationEvent,
  RecoveryStrategy,
  EscalationRules
} from '../types/autonomy';
import { CheckpointsPanel } from './CheckpointsPanel';
import { BlockersPanel } from './BlockersPanel';
import { ConfidenceTrendsChart } from './ConfidenceTrendsChart';
import { CheckpointDetailModal } from './CheckpointDetailModal';
import { BlockerDetailModal } from './BlockerDetailModal';
import { PatternsPanel } from './PatternsPanel';
import { PatternDetailModal } from './PatternDetailModal';
import { PatternUsageChart } from './PatternUsageChart';
import { PatternSearchPanel } from './PatternSearchPanel';
import { EscalationsPanel } from './EscalationsPanel';
import { RecoveryStrategiesPanel } from './RecoveryStrategiesPanel';
import { EscalationRulesCard } from './EscalationRulesCard';
import { RoutingPanel } from './RoutingPanel';
import type { AuditEvent } from '../types/autonomy';
import { AuditLogPanel } from './AuditLogPanel';
import { validateAutonomyData } from '../utils/autonomyValidation';

interface AutonomyDashboardProps {
  checkpoints: Checkpoint[];
  blockers: Blocker[];
  overrides: OverrideDirective[];
  patterns: PatternDocument[];
  escalations: EscalationEvent[];
  recoveryStrategies: RecoveryStrategy[];
  escalationRules: EscalationRules | null;
  auditEvents: AuditEvent[];
  virtualScrolling?: boolean;
  onWriteOverride: (directive: OverrideDirective) => void;
  lastSync?: Date | null;
  loading?: boolean;
}

export function AutonomyDashboard({
  checkpoints,
  blockers,
  overrides,
  patterns,
  escalations,
  recoveryStrategies,
  escalationRules,
  auditEvents,
  virtualScrolling = false,
  onWriteOverride,
  lastSync,
  loading,
}: AutonomyDashboardProps) {
  const [selectedCheckpoint, setSelectedCheckpoint] = useState<Checkpoint | null>(null);
  const [selectedBlocker, setSelectedBlocker] = useState<Blocker | null>(null);
  const [selectedPattern, setSelectedPattern] = useState<PatternDocument | null>(null);

  const safeCheckpoints = Array.isArray(checkpoints) ? checkpoints : [];
  const safeBlockers = Array.isArray(blockers) ? blockers : [];
  const safeOverrides = Array.isArray(overrides) ? overrides : [];
  const safePatterns = Array.isArray(patterns) ? patterns : [];
  const safeEscalations = Array.isArray(escalations) ? escalations : [];
  const safeRecoveryStrategies = Array.isArray(recoveryStrategies) ? recoveryStrategies : [];
  const safeAuditEvents = Array.isArray(auditEvents) ? auditEvents : [];

  const normalizedCheckpoints = useMemo(
    () => safeCheckpoints.map(normalizeCheckpoint),
    [safeCheckpoints]
  );

  const validationIssues = validateAutonomyData({
    checkpoints: safeCheckpoints,
    blockers: safeBlockers,
    overrides: safeOverrides,
    patterns: safePatterns,
    escalations: safeEscalations,
    recoveryStrategies: safeRecoveryStrategies,
    escalationRules,
    auditEvents: safeAuditEvents,
  }).slice(0, 5);

  const activeCheckpoints = normalizedCheckpoints.filter(cp => cp.status === 'in_progress').length;
  const blockedCheckpoints = normalizedCheckpoints.filter(cp => cp.status === 'blocked').length;
  const pendingHandoffs = normalizedCheckpoints.filter(cp => cp.nextStep?.assignedTo).length;
  const activeEscalations = safeEscalations.filter(e => e.status !== 'resolved').length;

  return (
    <div className="space-y-6">
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold text-white">Autonomy</h2>
          <p className="text-sm text-gray-400">
            Workspace-sourced checkpoints, blockers, and confidence signals.
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Read-only view; only overrides write back to workspace.
          </p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            <Badge label={`Active: ${activeCheckpoints}`} tone="cyan" />
            <Badge label={`Blocked: ${blockedCheckpoints}`} tone="red" />
            <Badge label={`Handoffs: ${pendingHandoffs}`} tone="purple" />
            <Badge label={`Escalations: ${activeEscalations}`} tone="yellow" />
          </div>
        </div>
        <div className="text-xs text-gray-400">
          {loading ? 'Syncing…' : `Last sync: ${formatSyncTime(lastSync)}`}
        </div>
      </header>

      {validationIssues.length > 0 && (
        <div className="bg-yellow-900/30 border border-yellow-700 rounded-lg p-4 text-sm text-yellow-200">
          <div className="font-semibold mb-2">Data Validation Warnings</div>
          <ul className="list-disc list-inside space-y-1">
            {validationIssues.map((issue, index) => (
              <li key={`${issue.entity}-${issue.id ?? index}`}>{issue.message}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <CheckpointsPanel checkpoints={normalizedCheckpoints} onSelect={setSelectedCheckpoint} />
        <BlockersPanel blockers={safeBlockers} onSelect={setSelectedBlocker} />
      </div>

      <ConfidenceTrendsChart checkpoints={normalizedCheckpoints} />

      <div className="grid lg:grid-cols-2 gap-6">
        <PatternsPanel patterns={safePatterns} onSelect={setSelectedPattern} />
        <PatternUsageChart patterns={safePatterns} />
      </div>

      <PatternSearchPanel />

      <div className="grid lg:grid-cols-2 gap-6">
        <EscalationsPanel escalations={safeEscalations} />
        <RoutingPanel checkpoints={normalizedCheckpoints} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <RecoveryStrategiesPanel strategies={safeRecoveryStrategies} />
        <EscalationRulesCard rules={escalationRules} />
      </div>

      <AuditLogPanel auditEvents={safeAuditEvents} virtualScrolling={virtualScrolling} />

      <div className="bg-gray-800 rounded-lg border border-gray-700 p-4">
        <h3 className="text-lg font-semibold text-white mb-2">Overrides</h3>
        {safeOverrides.length === 0 ? (
          <p className="text-sm text-gray-400">No overrides written yet.</p>
        ) : (
          <div className="space-y-2 text-sm text-gray-300">
            {safeOverrides.map((override) => (
              <div key={override.taskId} className="flex items-center justify-between">
                <span>{override.taskId}</span>
                <span className="text-xs text-gray-400">{override.action}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <CheckpointDetailModal
        checkpoint={selectedCheckpoint}
        isOpen={Boolean(selectedCheckpoint)}
        onClose={() => setSelectedCheckpoint(null)}
        onWriteOverride={onWriteOverride}
      />
      <BlockerDetailModal
        blocker={selectedBlocker}
        isOpen={Boolean(selectedBlocker)}
        onClose={() => setSelectedBlocker(null)}
      />
      <PatternDetailModal
        pattern={selectedPattern}
        isOpen={Boolean(selectedPattern)}
        onClose={() => setSelectedPattern(null)}
      />
    </div>
  );
}

function Badge({ label, tone }: { label: string; tone: 'cyan' | 'red' | 'purple' | 'yellow' }) {
  const styles = {
    cyan: 'bg-cyan-900/30 text-cyan-300 border-cyan-700',
    red: 'bg-red-900/30 text-red-300 border-red-700',
    purple: 'bg-purple-900/30 text-purple-300 border-purple-700',
    yellow: 'bg-yellow-900/30 text-yellow-300 border-yellow-700',
  };
  return (
    <span className={`px-2 py-0.5 rounded border ${styles[tone]}`}>
      {label}
    </span>
  );
}

function formatSyncTime(lastSync?: Date | null): string {
  if (!lastSync) return 'never';
  return lastSync.toLocaleTimeString();
}

function normalizeCheckpoint(checkpoint: Checkpoint): Checkpoint {
  const stepsCompleted = Array.isArray(checkpoint.stepsCompleted) ? checkpoint.stepsCompleted : [];
  const rawMetadata = checkpoint.metadata ?? {
    createdAt: '',
    lastUpdated: '',
    totalSteps: 0,
    phase: '',
    complexity: '',
    agentRole: '',
  };
  const inferredTotal = Math.max(
    stepsCompleted.length + (checkpoint.currentStep ? 1 : 0),
    typeof checkpoint.currentStep?.step === 'number' ? checkpoint.currentStep.step : 0
  );
  const totalSteps =
    typeof rawMetadata.totalSteps === 'number' && rawMetadata.totalSteps > 0
      ? rawMetadata.totalSteps
      : Math.max(1, inferredTotal);
  const normalizedMetadata = {
    createdAt: typeof rawMetadata.createdAt === 'string' ? rawMetadata.createdAt : '',
    lastUpdated: typeof rawMetadata.lastUpdated === 'string' ? rawMetadata.lastUpdated : '',
    totalSteps,
    phase: typeof rawMetadata.phase === 'string' ? rawMetadata.phase : '',
    complexity: typeof rawMetadata.complexity === 'string' ? rawMetadata.complexity : '',
    agentRole: typeof rawMetadata.agentRole === 'string' ? rawMetadata.agentRole : '',
    model: typeof rawMetadata.model === 'string' ? rawMetadata.model : undefined,
  };
  const currentStep = checkpoint.currentStep ?? {
    step: Math.max(1, stepsCompleted.length + 1),
    description: 'No current step recorded',
  };

  return {
    ...checkpoint,
    stepsCompleted,
    currentStep,
    metadata: normalizedMetadata,
  };
}
