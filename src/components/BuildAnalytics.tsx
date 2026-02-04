import { useMemo } from 'react';
import { TurnLogEntry, ProgressEntry, Task } from '../types/state';

interface BuildAnalyticsProps {
  turnLog: TurnLogEntry[];
  progress: ProgressEntry[];
  tasks: Task[];
}

interface PhaseInfo {
  phase: string;
  startTurn: number;
  endTurn: number | null;
  duration: number;
  startTime: string;
  endTime: string | null;
  turnsCount: number;
}

interface RoleStats {
  role: string;
  turnCount: number;
  percentage: number;
  avgTokens: number;
  totalCost: number;
}

interface VelocityMetrics {
  tasksPerTurn: number;
  currentVelocity: number; // Recent 10 turns
  historicalVelocity: number; // All turns
  completedTasks: number;
  totalTasks: number;
  estimatedTurnsRemaining: number | null;
}

export function BuildAnalytics({ turnLog, progress, tasks }: BuildAnalyticsProps) {
  // Calculate phase timeline
  const phaseTimeline = useMemo(() => {
    if (turnLog.length === 0) return [];

    const sorted = [...turnLog].sort((a, b) => a.turn - b.turn);
    const phases: Map<string, PhaseInfo> = new Map();

    sorted.forEach(entry => {
      if (!entry.phase) return;

      if (!phases.has(entry.phase)) {
        phases.set(entry.phase, {
          phase: entry.phase,
          startTurn: entry.turn,
          endTurn: null,
          duration: 0,
          startTime: entry.timestamp,
          endTime: null,
          turnsCount: 0
        });
      }

      const phaseInfo = phases.get(entry.phase)!;
      phaseInfo.endTurn = entry.turn;
      phaseInfo.endTime = entry.timestamp;
      phaseInfo.turnsCount++;
    });

    // Calculate durations in turns
    const timeline = Array.from(phases.values()).map(phase => ({
      ...phase,
      duration: (phase.endTurn || 0) - phase.startTurn + 1
    }));

    return timeline.sort((a, b) => a.startTurn - b.startTurn);
  }, [turnLog]);

  // Calculate role statistics
  const roleStats = useMemo(() => {
    if (turnLog.length === 0) return [];

    const roleMap: Map<string, { count: number; tokens: number[]; cost: number }> = new Map();

    turnLog.forEach(entry => {
      if (!entry.role) return;

      if (!roleMap.has(entry.role)) {
        roleMap.set(entry.role, { count: 0, tokens: [], cost: 0 });
      }

      const stats = roleMap.get(entry.role)!;
      stats.count++;
      if (entry.tokens) stats.tokens.push(entry.tokens);
      if (entry.cost) stats.cost += entry.cost;
    });

    const totalTurns = turnLog.length;
    const stats: RoleStats[] = Array.from(roleMap.entries()).map(([role, data]) => ({
      role,
      turnCount: data.count,
      percentage: (data.count / totalTurns) * 100,
      avgTokens: data.tokens.length > 0
        ? data.tokens.reduce((a, b) => a + b, 0) / data.tokens.length
        : 0,
      totalCost: data.cost
    }));

    return stats.sort((a, b) => b.turnCount - a.turnCount);
  }, [turnLog]);

  // Calculate task velocity
  const velocityMetrics = useMemo((): VelocityMetrics => {
    const completedTasks = tasks.filter(t => t.status === 'completed' || t.status === 'done').length;
    const totalTasks = tasks.length;
    const totalTurns = turnLog.length || 1; // Avoid division by zero

    // Overall velocity
    const historicalVelocity = completedTasks / totalTurns;

    // Recent velocity (last 10 turns)
    const recentTurns = turnLog.slice(-10);
    const recentTasks = progress
      .filter(p => p.task && p.task.includes('[x]'))
      .slice(-10);
    const currentVelocity = recentTasks.length / (recentTurns.length || 1);

    // Estimate remaining turns (if there are pending tasks and current velocity > 0)
    const remainingTasks = totalTasks - completedTasks;
    const estimatedTurnsRemaining = currentVelocity > 0
      ? Math.ceil(remainingTasks / currentVelocity)
      : null;

    return {
      tasksPerTurn: historicalVelocity,
      currentVelocity,
      historicalVelocity,
      completedTasks,
      totalTasks,
      estimatedTurnsRemaining
    };
  }, [turnLog, tasks, progress]);

  if (turnLog.length === 0) {
    return (
      <div className="text-center text-gray-400 py-8">
        No analytics data available
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-white">Build Analytics</h2>

      {/* Task Velocity */}
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <span>📈</span>
          Task Velocity
        </h3>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="bg-gray-750 rounded p-3">
            <div className="text-gray-400 text-sm">Completed</div>
            <div className="text-cyan-400 text-2xl font-bold">
              {velocityMetrics.completedTasks}/{velocityMetrics.totalTasks}
            </div>
            <div className="text-gray-500 text-xs mt-1">
              {((velocityMetrics.completedTasks / velocityMetrics.totalTasks) * 100).toFixed(1)}% done
            </div>
          </div>

          <div className="bg-gray-750 rounded p-3">
            <div className="text-gray-400 text-sm">Overall Rate</div>
            <div className="text-green-400 text-2xl font-bold">
              {velocityMetrics.historicalVelocity.toFixed(2)}
            </div>
            <div className="text-gray-500 text-xs mt-1">tasks/turn</div>
          </div>

          <div className="bg-gray-750 rounded p-3">
            <div className="text-gray-400 text-sm">Recent Rate</div>
            <div className="text-purple-400 text-2xl font-bold">
              {velocityMetrics.currentVelocity.toFixed(2)}
            </div>
            <div className="text-gray-500 text-xs mt-1">last 10 turns</div>
          </div>

          <div className="bg-gray-750 rounded p-3">
            <div className="text-gray-400 text-sm">Remaining</div>
            <div className="text-yellow-400 text-2xl font-bold">
              {velocityMetrics.totalTasks - velocityMetrics.completedTasks}
            </div>
            <div className="text-gray-500 text-xs mt-1">tasks</div>
          </div>

          {velocityMetrics.estimatedTurnsRemaining !== null && (
            <div className="bg-gray-750 rounded p-3">
              <div className="text-gray-400 text-sm">Est. Turns</div>
              <div className="text-blue-400 text-2xl font-bold">
                ~{velocityMetrics.estimatedTurnsRemaining}
              </div>
              <div className="text-gray-500 text-xs mt-1">to complete</div>
            </div>
          )}
        </div>

        {/* Velocity trend indicator */}
        {velocityMetrics.currentVelocity !== velocityMetrics.historicalVelocity && (
          <div className="mt-3 text-sm">
            {velocityMetrics.currentVelocity > velocityMetrics.historicalVelocity ? (
              <div className="text-green-400 flex items-center gap-1">
                <span>↗</span>
                Velocity increasing (+
                {((velocityMetrics.currentVelocity - velocityMetrics.historicalVelocity) / velocityMetrics.historicalVelocity * 100).toFixed(0)}%)
              </div>
            ) : (
              <div className="text-yellow-400 flex items-center gap-1">
                <span>↘</span>
                Velocity decreasing (-
                {((velocityMetrics.historicalVelocity - velocityMetrics.currentVelocity) / velocityMetrics.historicalVelocity * 100).toFixed(0)}%)
              </div>
            )}
          </div>
        )}
      </div>

      {/* Phase Timeline */}
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <span>⏱️</span>
          Phase Timeline
        </h3>

        <div className="space-y-3">
          {phaseTimeline.map((phase) => {
            const isActive = phase.endTurn === null;
            return (
              <div
                key={phase.phase}
                className={`border rounded p-3 ${
                  isActive ? 'border-cyan-500 bg-cyan-900/10' : 'border-gray-700 bg-gray-750'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{isActive ? '→' : '✓'}</span>
                    <span className={`font-semibold capitalize ${isActive ? 'text-cyan-400' : 'text-white'}`}>
                      {phase.phase}
                    </span>
                  </div>
                  <div className="text-gray-400 text-sm">
                    {phase.duration} turn{phase.duration !== 1 ? 's' : ''}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-gray-500">Started</div>
                    <div className="text-gray-300">
                      Turn {phase.startTurn}
                    </div>
                  </div>
                  <div>
                    <div className="text-gray-500">{isActive ? 'Current' : 'Ended'}</div>
                    <div className="text-gray-300">
                      {isActive ? `Turn ${phase.endTurn}` : `Turn ${phase.endTurn}`}
                    </div>
                  </div>
                </div>

                {/* Progress bar showing phase position in overall timeline */}
                <div className="mt-3 flex items-center gap-2">
                  <div className="flex-1 h-2 bg-gray-700 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${isActive ? 'bg-cyan-400' : 'bg-green-500'}`}
                      style={{
                        width: `${(phase.turnsCount / turnLog.length) * 100}%`
                      }}
                    />
                  </div>
                  <div className="text-xs text-gray-500">
                    {((phase.turnsCount / turnLog.length) * 100).toFixed(0)}%
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Role Distribution */}
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <span>👥</span>
          Role Distribution
        </h3>

        <div className="space-y-3">
          {roleStats.map(role => {
            const roleColors: Record<string, string> = {
              planner: 'purple',
              task_creator: 'blue',
              implementer: 'green',
              reviewer: 'yellow',
              evolver: 'cyan',
              human: 'pink'
            };

            const color = roleColors[role.role] || 'gray';

            return (
              <div key={role.role} className="bg-gray-750 rounded p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-1 rounded text-xs font-semibold bg-${color}-500/20 text-${color}-300`}
                    >
                      {role.role}
                    </span>
                    <span className="text-gray-400 text-sm">
                      {role.turnCount} turns
                    </span>
                  </div>
                  <div className="text-gray-400 text-sm">
                    {role.percentage.toFixed(1)}%
                  </div>
                </div>

                {/* Progress bar */}
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-gray-700 rounded-full overflow-hidden">
                    <div
                      className={`h-full bg-${color}-400`}
                      style={{ width: `${role.percentage}%` }}
                    />
                  </div>
                </div>

                {/* Stats row */}
                <div className="mt-2 grid grid-cols-2 gap-4 text-xs">
                  {role.avgTokens > 0 && (
                    <div>
                      <span className="text-gray-500">Avg tokens: </span>
                      <span className="text-gray-300">{Math.round(role.avgTokens).toLocaleString()}</span>
                    </div>
                  )}
                  {role.totalCost > 0 && (
                    <div>
                      <span className="text-gray-500">Total cost: </span>
                      <span className="text-gray-300">${role.totalCost.toFixed(4)}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
