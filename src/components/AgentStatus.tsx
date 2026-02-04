import { memo } from 'react';
import { BuildState, TurnLogEntry } from '../types/state';

/**
 * Props for the AgentStatus component
 */
interface AgentStatusProps {
  /** Current build state with phase, role, and stats */
  state: BuildState;
  /** Optional turn log entries for cost calculation */
  turnLog?: TurnLogEntry[];
}

/**
 * Cost metrics calculated from turn log data
 */
interface CostMetrics {
  /** Total cost across all turns with cost data */
  totalCost: number;
  /** Average cost per turn */
  averageCostPerTurn: number;
  /** Cost efficiency metric (cost per 1000 tokens) */
  costPer1kTokens: number;
  /** Whether any cost data was found in turn log */
  hasCostData: boolean;
}

/**
 * Calculates cost metrics from turn log entries
 * 
 * Filters entries that have cost data and computes:
 * - Total cost (sum of all costs)
 * - Average cost per turn
 * - Cost per 1k tokens (efficiency metric)
 * 
 * @param turnLog - Array of turn log entries
 * @returns CostMetrics object with calculated values or zeros if no cost data
 */
function calculateCostMetrics(turnLog: TurnLogEntry[]): CostMetrics {
  const entriesWithCost = turnLog.filter(entry => entry.cost !== undefined && entry.cost > 0);
  
  if (entriesWithCost.length === 0) {
    return {
      totalCost: 0,
      averageCostPerTurn: 0,
      costPer1kTokens: 0,
      hasCostData: false,
    };
  }

  const totalCost = entriesWithCost.reduce((sum, entry) => sum + (entry.cost || 0), 0);
  const averageCostPerTurn = totalCost / entriesWithCost.length;
  
  const totalTokens = entriesWithCost.reduce((sum, entry) => sum + (entry.tokens || 0), 0);
  const costPer1kTokens = totalTokens > 0 ? (totalCost / totalTokens) * 1000 : 0;

  return {
    totalCost,
    averageCostPerTurn,
    costPer1kTokens,
    hasCostData: true,
  };
}

/**
 * AgentStatus Component
 * 
 * Displays comprehensive agent build status including:
 * - Current phase and role badges
 * - Phase progress timeline (visual indicator of completed/current/pending phases)
 * - Build statistics (turns, tasks, lines of code)
 * - Cost metrics (optional, when turn log provided)
 * - Last turn summary
 * 
 * Supports optional cost tracking when turnLog prop is provided.
 * Uses memoization to prevent unnecessary re-renders.
 * 
 * @param state - Current build state object
 * @param turnLog - Optional array of turn log entries for cost calculation
 * @returns A comprehensive status panel showing all agent metrics
 * 
 * @example
 * ```tsx
 * // Basic usage
 * <AgentStatus state={buildState} />
 * 
 * // With cost tracking
 * <AgentStatus state={buildState} turnLog={turnLogEntries} />
 * ```
 */
export const AgentStatus = memo(function AgentStatus({ state, turnLog = [] }: AgentStatusProps) {
  const costMetrics = calculateCostMetrics(turnLog);
  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 overflow-hidden">
      {/* Header */}
      <div className="bg-gray-900 px-4 py-3 border-b border-gray-700">
        <h2 className="text-lg font-semibold text-white">Agent Status</h2>
      </div>

      <div className="p-4 space-y-4">
        {/* Current State */}
        <div>
          <h3 className="text-sm font-medium text-gray-400 mb-2">Current State</h3>
          <div className="flex gap-2">
            <PhaseBadge phase={state.currentPhase} />
            <RoleBadge role={state.currentRole} />
          </div>
        </div>

        {/* Phase Progress */}
        <div>
          <h3 className="text-sm font-medium text-gray-400 mb-2">Phase Progress</h3>
          <PhaseProgress currentPhase={state.currentPhase} />
        </div>

        {/* Build Stats */}
        <div>
          <h3 className="text-sm font-medium text-gray-400 mb-2">Build Stats</h3>
          <div className="grid grid-cols-2 gap-3">
            <StatCard label="Turns" value={state.buildStats.turnsCompleted} />
            <StatCard label="Tasks" value={state.buildStats.tasksCompleted} />
            <StatCard
              label="Lines of Code"
              value={state.buildStats.linesOfCode.toLocaleString()}
              className="col-span-2"
            />
            {costMetrics.hasCostData && (
              <>
                <StatCard
                  label="Total Cost"
                  value={`$${costMetrics.totalCost.toFixed(4)}`}
                />
                <StatCard
                  label="Avg/Turn"
                  value={`$${costMetrics.averageCostPerTurn.toFixed(4)}`}
                />
                <StatCard
                  label="Cost/1k Tokens"
                  value={`$${costMetrics.costPer1kTokens.toFixed(4)}`}
                  className="col-span-2"
                />
              </>
            )}
          </div>
        </div>

        {/* Last Turn */}
        {state.lastTurn && (
          <div>
            <h3 className="text-sm font-medium text-gray-400 mb-2">Last Turn</h3>
            <div className="bg-gray-900 rounded-md p-3 border border-gray-700">
              <div className="flex items-center justify-between mb-2">
                <RoleBadge role={state.lastTurn.role} />
                <span className="text-xs text-gray-500">{state.lastTurn.time}</span>
              </div>
              <p className="text-sm text-gray-300 line-clamp-2">
                {state.lastTurn.outcome}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

/**
 * PhaseBadge Component
 * 
 * Displays a colored badge indicating the current build phase.
 * Each phase has a unique color scheme for visual distinction.
 * 
 * Phase colors:
 * - planning: Purple
 * - foundation: Blue
 * - core-ui: Green
 * - agent-integration: Yellow
 * - live-features: Orange
 * - polish: Pink
 * 
 * @param phase - Phase identifier string
 * @returns A styled badge with phase name and color
 */
const PhaseBadge = memo(function PhaseBadge({ phase }: { phase: string }) {
  const phaseColors: Record<string, string> = {
    planning: 'bg-purple-900 text-purple-200 border-purple-700',
    foundation: 'bg-blue-900 text-blue-200 border-blue-700',
    'core-ui': 'bg-green-900 text-green-200 border-green-700',
    'agent-integration': 'bg-yellow-900 text-yellow-200 border-yellow-700',
    'live-features': 'bg-orange-900 text-orange-200 border-orange-700',
    polish: 'bg-pink-900 text-pink-200 border-pink-700',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium border ${
        phaseColors[phase] || 'bg-gray-900 text-gray-200 border-gray-700'
      }`}
    >
      Phase: {phase}
    </span>
  );
});

/**
 * RoleBadge Component
 * 
 * Displays a colored badge indicating the agent's current role.
 * Converts snake_case role identifiers to readable labels.
 * Each role has a distinct color for quick visual identification.
 * 
 * Role colors:
 * - planner: Purple
 * - task_creator: Blue
 * - implementer: Green
 * - reviewer: Yellow
 * - human: Pink
 * 
 * @param role - Role identifier string (e.g., "task_creator")
 * @returns A styled badge with formatted role name and color
 */
const RoleBadge = memo(function RoleBadge({ role }: { role: string }) {
  const roleColors: Record<string, string> = {
    planner: 'bg-purple-900 text-purple-200',
    task_creator: 'bg-blue-900 text-blue-200',
    implementer: 'bg-green-900 text-green-200',
    reviewer: 'bg-yellow-900 text-yellow-200',
    human: 'bg-pink-900 text-pink-200',
  };

  const roleLabels: Record<string, string> = {
    planner: 'Planner',
    task_creator: 'Task Creator',
    implementer: 'Implementer',
    reviewer: 'Reviewer',
    human: 'Human',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium ${
        roleColors[role] || 'bg-gray-900 text-gray-200'
      }`}
    >
      Role: {roleLabels[role] || role}
    </span>
  );
});

/**
 * PhaseProgress Component
 * 
 * Displays a visual timeline of all build phases with status indicators.
 * Shows completed phases with checkmarks, current phase with animation,
 * and pending phases in muted colors.
 * 
 * Status indicators:
 * - Completed: Green dot + strikethrough + ✓
 * - Current: Blue pulsing dot + bold text + →
 * - Pending: Gray dot + muted text
 * 
 * @param currentPhase - Current phase identifier
 * @returns A vertical timeline showing all six build phases
 */
const PhaseProgress = memo(function PhaseProgress({ currentPhase }: { currentPhase: string }) {
  const phases = [
    { id: 'planning', label: 'Planning' },
    { id: 'foundation', label: 'Foundation' },
    { id: 'core-ui', label: 'Core UI' },
    { id: 'agent-integration', label: 'Agent Integration' },
    { id: 'live-features', label: 'Live Features' },
    { id: 'polish', label: 'Polish' },
  ];

  const currentIndex = phases.findIndex((p) => p.id === currentPhase);

  return (
    <div className="space-y-2">
      {phases.map((phase, index) => {
        const isComplete = index < currentIndex;
        const isCurrent = phase.id === currentPhase;

        return (
          <div key={phase.id} className="flex items-center gap-2">
            <div
              className={`w-3 h-3 rounded-full ${
                isComplete
                  ? 'bg-green-500'
                  : isCurrent
                  ? 'bg-blue-500 animate-pulse'
                  : 'bg-gray-700'
              }`}
            />
            <span
              className={`text-sm ${
                isComplete
                  ? 'text-green-400 line-through'
                  : isCurrent
                  ? 'text-blue-400 font-medium'
                  : 'text-gray-500'
              }`}
            >
              {phase.label}
            </span>
            {isComplete && (
              <span className="text-xs text-green-600 ml-auto">✓</span>
            )}
            {isCurrent && (
              <span className="text-xs text-blue-600 ml-auto">→</span>
            )}
          </div>
        );
      })}
    </div>
  );
});

/**
 * StatCard Component
 * 
 * Displays a single metric in a styled card format.
 * Reusable component for showing build statistics and cost metrics.
 * Supports optional className for grid spanning or custom positioning.
 * 
 * @param label - Metric label (e.g., "Turns", "Total Cost")
 * @param value - Metric value (string or number)
 * @param className - Optional Tailwind classes for layout customization
 * @returns A styled card displaying a labeled metric value
 */
const StatCard = memo(function StatCard({
  label,
  value,
  className = '',
}: {
  label: string;
  value: string | number;
  className?: string;
}) {
  return (
    <div
      className={`bg-gray-900 rounded-md p-3 border border-gray-700 ${className}`}
    >
      <div className="text-xs text-gray-500 mb-1">{label}</div>
      <div className="text-lg font-semibold text-white">{value}</div>
    </div>
  );
});
