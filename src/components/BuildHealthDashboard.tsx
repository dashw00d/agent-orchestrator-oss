/**
 * BuildHealthDashboard Component
 * 
 * Comprehensive health metrics and insights for the autonomous build process.
 * Analyzes turn log data to surface patterns in code growth, cost efficiency,
 * model usage, and phase performance.
 * 
 * Features:
 * - Code growth trends (lines added/changed over time)
 * - Cost efficiency metrics (cost per line, cost per turn)
 * - Model usage analysis (token consumption patterns)
 * - Phase efficiency breakdown (duration, productivity)
 * - Quality indicators (bug fixes, test coverage)
 * 
 * @param props.turnLog - Array of turn log entries with metrics
 */

import { TurnLogEntry } from '../types/state';

interface BuildHealthDashboardProps {
  turnLog: TurnLogEntry[];
}

interface CodeGrowthMetrics {
  totalLinesAdded: number;
  totalLinesChanged: number;
  avgLinesPerTurn: number;
  peakTurn: { turn: number; lines: number } | null;
}

interface CostMetrics {
  totalCost: number;
  avgCostPerTurn: number;
  avgCostPerLine: number;
  costByPhase: Record<string, number>;
}

interface ModelMetrics {
  totalTokens: number;
  avgTokensPerTurn: number;
  tokensByModel: Record<string, number>;
  thinkingBudgetUsed: number;
}

interface PhaseMetrics {
  phaseDurations: Record<string, number>; // turn count per phase
  phaseProductivity: Record<string, number>; // lines per turn in phase
  phaseCosts: Record<string, number>; // total cost per phase
}

interface QualityMetrics {
  totalBugsFixes: number;
  testsAdded: number;
  reviewTurns: number;
  refactoringTurns: number;
}

/**
 * Calculate code growth metrics from turn log
 */
function calculateCodeGrowth(turnLog: TurnLogEntry[]): CodeGrowthMetrics {
  let totalAdded = 0;
  let totalChanged = 0;
  let peakTurn: { turn: number; lines: number } | null = null;

  turnLog.forEach(entry => {
    const added = entry.linesAdded || 0;
    const changed = entry.linesChanged || 0;
    
    totalAdded += added;
    totalChanged += changed;

    const totalLines = added + changed;
    if (!peakTurn || totalLines > peakTurn.lines) {
      peakTurn = { turn: entry.turn, lines: totalLines };
    }
  });

  return {
    totalLinesAdded: totalAdded,
    totalLinesChanged: totalChanged,
    avgLinesPerTurn: turnLog.length > 0 ? (totalAdded + totalChanged) / turnLog.length : 0,
    peakTurn,
  };
}

/**
 * Calculate cost efficiency metrics
 */
function calculateCostMetrics(turnLog: TurnLogEntry[]): CostMetrics {
  let totalCost = 0;
  const costByPhase: Record<string, number> = {};

  turnLog.forEach(entry => {
    const cost = entry.cost || 0;
    totalCost += cost;

    const phase = entry.phase || 'unknown';
    costByPhase[phase] = (costByPhase[phase] || 0) + cost;
  });

  const codeGrowth = calculateCodeGrowth(turnLog);
  const totalLines = codeGrowth.totalLinesAdded + codeGrowth.totalLinesChanged;

  return {
    totalCost,
    avgCostPerTurn: turnLog.length > 0 ? totalCost / turnLog.length : 0,
    avgCostPerLine: totalLines > 0 ? totalCost / totalLines : 0,
    costByPhase,
  };
}

/**
 * Calculate model usage metrics
 */
function calculateModelMetrics(turnLog: TurnLogEntry[]): ModelMetrics {
  let totalTokens = 0;
  const tokensByModel: Record<string, number> = {};
  let thinkingBudget = 0;

  turnLog.forEach(entry => {
    const tokens = entry.tokens || 0;
    totalTokens += tokens;

    const model = entry.model || 'unknown';
    tokensByModel[model] = (tokensByModel[model] || 0) + tokens;

    // Estimate thinking budget (rough heuristic: high token counts suggest extended thinking)
    if (tokens > 50000) {
      thinkingBudget += tokens;
    }
  });

  return {
    totalTokens,
    avgTokensPerTurn: turnLog.length > 0 ? totalTokens / turnLog.length : 0,
    tokensByModel,
    thinkingBudgetUsed: thinkingBudget,
  };
}

/**
 * Calculate phase efficiency metrics
 */
function calculatePhaseMetrics(turnLog: TurnLogEntry[]): PhaseMetrics {
  const phaseDurations: Record<string, number> = {};
  const phaseLinesAdded: Record<string, number> = {};
  const phaseCosts: Record<string, number> = {};

  turnLog.forEach(entry => {
    const phase = entry.phase || 'unknown';
    
    phaseDurations[phase] = (phaseDurations[phase] || 0) + 1;
    
    const lines = (entry.linesAdded || 0) + (entry.linesChanged || 0);
    phaseLinesAdded[phase] = (phaseLinesAdded[phase] || 0) + lines;

    const cost = entry.cost || 0;
    phaseCosts[phase] = (phaseCosts[phase] || 0) + cost;
  });

  // Calculate productivity (lines per turn)
  const phaseProductivity: Record<string, number> = {};
  Object.keys(phaseDurations).forEach(phase => {
    const turns = phaseDurations[phase];
    const lines = phaseLinesAdded[phase] || 0;
    phaseProductivity[phase] = turns > 0 ? lines / turns : 0;
  });

  return {
    phaseDurations,
    phaseProductivity,
    phaseCosts,
  };
}

/**
 * Calculate quality metrics
 */
function calculateQualityMetrics(turnLog: TurnLogEntry[]): QualityMetrics {
  let totalBugsFixes = 0;
  let testsAdded = 0;
  let reviewTurns = 0;
  let refactoringTurns = 0;

  turnLog.forEach(entry => {
    totalBugsFixes += entry.bugsFixes || 0;
    
    // Detect test-related turns
    const taskLower = (entry.task || '').toLowerCase();
    const outcomeLower = (entry.outcome || '').toLowerCase();
    
    if (taskLower.includes('test') || outcomeLower.includes('test')) {
      testsAdded++;
    }
    
    if (entry.role === 'reviewer') {
      reviewTurns++;
    }
    
    if (taskLower.includes('refactor') || outcomeLower.includes('refactor')) {
      refactoringTurns++;
    }
  });

  return {
    totalBugsFixes,
    testsAdded,
    reviewTurns,
    refactoringTurns,
  };
}

/**
 * Format large numbers with K/M suffixes
 */
function formatNumber(num: number): string {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toFixed(0);
}

/**
 * Format currency values
 */
function formatCurrency(value: number): string {
  if (value < 0.01) return `$${value.toFixed(4)}`;
  if (value < 1) return `$${value.toFixed(3)}`;
  return `$${value.toFixed(2)}`;
}

/**
 * MetricCard sub-component for displaying a single metric
 */
interface MetricCardProps {
  label: string;
  value: string;
  subtitle?: string;
  color?: 'cyan' | 'purple' | 'green' | 'yellow' | 'red';
}

function MetricCard({ label, value, subtitle, color = 'cyan' }: MetricCardProps) {
  const colorClasses = {
    cyan: 'text-cyan-400',
    purple: 'text-purple-400',
    green: 'text-green-400',
    yellow: 'text-yellow-400',
    red: 'text-red-400',
  };

  return (
    <div className="bg-gray-800 rounded-lg p-4">
      <div className="text-gray-400 text-sm mb-1">{label}</div>
      <div className={`text-2xl font-bold ${colorClasses[color]}`}>{value}</div>
      {subtitle && <div className="text-gray-500 text-xs mt-1">{subtitle}</div>}
    </div>
  );
}

/**
 * PhaseBreakdownBar sub-component for visualizing phase metrics
 */
interface PhaseBreakdownBarProps {
  phase: string;
  turns: number;
  productivity: number;
  cost: number;
  maxTurns: number;
}

function PhaseBreakdownBar({ phase, turns, productivity, cost, maxTurns }: PhaseBreakdownBarProps) {
  const widthPercent = maxTurns > 0 ? (turns / maxTurns) * 100 : 0;

  return (
    <div className="mb-3">
      <div className="flex justify-between text-xs mb-1">
        <span className="text-gray-300 font-medium">{phase}</span>
        <span className="text-gray-500">{turns} turns</span>
      </div>
      <div className="w-full bg-gray-700 rounded-full h-2 mb-1">
        <div
          className="bg-cyan-500 h-2 rounded-full"
          style={{ width: `${widthPercent}%` }}
        />
      </div>
      <div className="flex justify-between text-xs text-gray-500">
        <span>{productivity.toFixed(0)} lines/turn</span>
        <span>{formatCurrency(cost)}</span>
      </div>
    </div>
  );
}

/**
 * Main BuildHealthDashboard component
 */
export function BuildHealthDashboard({ turnLog }: BuildHealthDashboardProps) {
  if (turnLog.length === 0) {
    return (
      <div className="text-gray-400 text-center py-12">
        No turn log data available for health analysis.
      </div>
    );
  }

  const codeGrowth = calculateCodeGrowth(turnLog);
  const costMetrics = calculateCostMetrics(turnLog);
  const modelMetrics = calculateModelMetrics(turnLog);
  const phaseMetrics = calculatePhaseMetrics(turnLog);
  const qualityMetrics = calculateQualityMetrics(turnLog);

  // Sort phases by turn count (most active first)
  const sortedPhases = Object.entries(phaseMetrics.phaseDurations)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 8); // Top 8 phases

  const maxPhaseTurns = Math.max(...Object.values(phaseMetrics.phaseDurations));

  return (
    <div className="space-y-6">
      {/* Code Growth Section */}
      <section>
        <h3 className="text-lg font-semibold text-white mb-4">📈 Code Growth</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <MetricCard
            label="Lines Added"
            value={formatNumber(codeGrowth.totalLinesAdded)}
            color="cyan"
          />
          <MetricCard
            label="Lines Changed"
            value={formatNumber(codeGrowth.totalLinesChanged)}
            color="purple"
          />
          <MetricCard
            label="Avg Per Turn"
            value={formatNumber(codeGrowth.avgLinesPerTurn)}
            color="green"
          />
          <MetricCard
            label="Peak Turn"
            value={codeGrowth.peakTurn ? `#${codeGrowth.peakTurn.turn}` : 'N/A'}
            subtitle={codeGrowth.peakTurn ? `${codeGrowth.peakTurn.lines} lines` : undefined}
            color="yellow"
          />
        </div>
      </section>

      {/* Cost Efficiency Section */}
      <section>
        <h3 className="text-lg font-semibold text-white mb-4">💰 Cost Efficiency</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <MetricCard
            label="Total Cost"
            value={formatCurrency(costMetrics.totalCost)}
            color="cyan"
          />
          <MetricCard
            label="Cost Per Turn"
            value={formatCurrency(costMetrics.avgCostPerTurn)}
            color="purple"
          />
          <MetricCard
            label="Cost Per Line"
            value={formatCurrency(costMetrics.avgCostPerLine)}
            subtitle="Added + Changed"
            color="green"
          />
        </div>
      </section>

      {/* Model Usage Section */}
      <section>
        <h3 className="text-lg font-semibold text-white mb-4">🤖 Model Usage</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <MetricCard
            label="Total Tokens"
            value={formatNumber(modelMetrics.totalTokens)}
            color="cyan"
          />
          <MetricCard
            label="Avg Per Turn"
            value={formatNumber(modelMetrics.avgTokensPerTurn)}
            color="purple"
          />
          <MetricCard
            label="Thinking Budget"
            value={formatNumber(modelMetrics.thinkingBudgetUsed)}
            subtitle={`${((modelMetrics.thinkingBudgetUsed / modelMetrics.totalTokens) * 100).toFixed(0)}% of total`}
            color="yellow"
          />
        </div>
      </section>

      {/* Phase Efficiency Section */}
      <section>
        <h3 className="text-lg font-semibold text-white mb-4">⚡ Phase Efficiency</h3>
        <div className="bg-gray-800 rounded-lg p-4">
          {sortedPhases.map(([phase, turns]) => (
            <PhaseBreakdownBar
              key={phase}
              phase={phase}
              turns={turns}
              productivity={phaseMetrics.phaseProductivity[phase] || 0}
              cost={phaseMetrics.phaseCosts[phase] || 0}
              maxTurns={maxPhaseTurns}
            />
          ))}
        </div>
      </section>

      {/* Quality Indicators Section */}
      <section>
        <h3 className="text-lg font-semibold text-white mb-4">✅ Quality Indicators</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <MetricCard
            label="Bug Fixes"
            value={qualityMetrics.totalBugsFixes.toString()}
            color="red"
          />
          <MetricCard
            label="Test Turns"
            value={qualityMetrics.testsAdded.toString()}
            color="green"
          />
          <MetricCard
            label="Review Turns"
            value={qualityMetrics.reviewTurns.toString()}
            color="purple"
          />
          <MetricCard
            label="Refactorings"
            value={qualityMetrics.refactoringTurns.toString()}
            color="cyan"
          />
        </div>
      </section>

      {/* Model Distribution Section */}
      <section>
        <h3 className="text-lg font-semibold text-white mb-4">🎯 Model Distribution</h3>
        <div className="bg-gray-800 rounded-lg p-4">
          {Object.entries(modelMetrics.tokensByModel)
            .sort(([, a], [, b]) => b - a)
            .map(([model, tokens]) => {
              const percentage = (tokens / modelMetrics.totalTokens) * 100;
              return (
                <div key={model} className="mb-3 last:mb-0">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-300 font-medium">{model}</span>
                    <span className="text-gray-500">{formatNumber(tokens)} tokens</span>
                  </div>
                  <div className="w-full bg-gray-700 rounded-full h-2">
                    <div
                      className="bg-purple-500 h-2 rounded-full"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
        </div>
      </section>
    </div>
  );
}
