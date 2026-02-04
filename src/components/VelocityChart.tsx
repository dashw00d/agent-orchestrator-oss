/**
 * VelocityChart - Task completion velocity visualization
 * 
 * Displays build momentum metrics:
 * - Tasks completed per day (bar chart)
 * - Cumulative task trend line
 * - Phase duration breakdown
 * - Average completion rate
 * 
 * Uses Canvas API for custom chart rendering (no chart library dependencies).
 * 
 * @example
 * ```tsx
 * <VelocityChart turnLog={turnLogEntries} />
 * ```
 */

import { useEffect, useRef, useState } from 'react';
import { TurnLogEntry } from '../types/state';

interface VelocityChartProps {
  /** Turn log entries to analyze */
  turnLog: TurnLogEntry[];
}

interface DayBucket {
  date: string;        // YYYY-MM-DD format
  tasksCompleted: number;
  cumulativeTasks: number;
  turns: number;
}

interface PhaseStats {
  phase: string;
  duration: number;    // Days spent in this phase
  tasksCompleted: number;
  turns: number;
}

/**
 * Group turn log entries into daily buckets for velocity calculation
 */
function calculateVelocity(turnLog: TurnLogEntry[]): DayBucket[] {
  const buckets = new Map<string, DayBucket>();
  let cumulativeTasks = 0;

  // Sort by timestamp (oldest first)
  const sorted = [...turnLog].sort((a, b) => 
    new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  sorted.forEach(entry => {
    const date = entry.timestamp.split('T')[0]; // Extract YYYY-MM-DD
    
    if (!buckets.has(date)) {
      buckets.set(date, {
        date,
        tasksCompleted: 0,
        cumulativeTasks,
        turns: 0
      });
    }

    const bucket = buckets.get(date)!;
    bucket.turns++;
    
    // Count tasks completed (check if entry has task field and outcome suggests completion)
    if (entry.task && (entry.outcome.toLowerCase().includes('complete') || 
                       entry.outcome.toLowerCase().includes('✅'))) {
      bucket.tasksCompleted++;
      cumulativeTasks++;
    }

    bucket.cumulativeTasks = cumulativeTasks;
  });

  return Array.from(buckets.values());
}

/**
 * Calculate time spent in each phase
 */
function calculatePhaseStats(turnLog: TurnLogEntry[]): PhaseStats[] {
  const phaseMap = new Map<string, { firstSeen: Date; lastSeen: Date; tasks: number; turns: number }>();

  turnLog.forEach(entry => {
    const timestamp = new Date(entry.timestamp);
    const phase = entry.phase || 'unknown';

    if (!phaseMap.has(phase)) {
      phaseMap.set(phase, {
        firstSeen: timestamp,
        lastSeen: timestamp,
        tasks: 0,
        turns: 0
      });
    }

    const stats = phaseMap.get(phase)!;
    if (timestamp < stats.firstSeen) stats.firstSeen = timestamp;
    if (timestamp > stats.lastSeen) stats.lastSeen = timestamp;
    stats.turns++;

    if (entry.task && (entry.outcome.toLowerCase().includes('complete') || 
                       entry.outcome.toLowerCase().includes('✅'))) {
      stats.tasks++;
    }
  });

  return Array.from(phaseMap.entries()).map(([phase, stats]) => ({
    phase,
    duration: (stats.lastSeen.getTime() - stats.firstSeen.getTime()) / (1000 * 60 * 60 * 24), // Days
    tasksCompleted: stats.tasks,
    turns: stats.turns
  })).sort((a, b) => b.turns - a.turns); // Sort by most active phase
}

/**
 * Render bar chart on canvas showing daily task velocity
 */
function renderChart(canvas: HTMLCanvasElement, buckets: DayBucket[]) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const width = canvas.width;
  const height = canvas.height;
  const padding = 40;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;

  // Clear canvas
  ctx.fillStyle = '#0f172a'; // gray-900
  ctx.fillRect(0, 0, width, height);

  if (buckets.length === 0) return;

  // Find max values for scaling
  const maxTasks = Math.max(...buckets.map(b => b.tasksCompleted), 1);
  const maxCumulative = Math.max(...buckets.map(b => b.cumulativeTasks), 1);

  // Draw grid lines
  ctx.strokeStyle = '#1e293b'; // gray-800
  ctx.lineWidth = 1;
  for (let i = 0; i <= 5; i++) {
    const y = padding + (chartHeight / 5) * i;
    ctx.beginPath();
    ctx.moveTo(padding, y);
    ctx.lineTo(width - padding, y);
    ctx.stroke();
  }

  // Draw bars (daily tasks)
  const barWidth = Math.max(chartWidth / buckets.length - 4, 2);
  buckets.forEach((bucket, i) => {
    const x = padding + (chartWidth / buckets.length) * i + 2;
    const barHeight = (bucket.tasksCompleted / maxTasks) * chartHeight;
    const y = padding + chartHeight - barHeight;

    // Bar
    ctx.fillStyle = '#06b6d4'; // cyan-500
    ctx.fillRect(x, y, barWidth, barHeight);

    // Label every 5th date
    if (i % 5 === 0 || i === buckets.length - 1) {
      ctx.fillStyle = '#64748b'; // gray-400
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      const dateLabel = new Date(bucket.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      ctx.fillText(dateLabel, x + barWidth / 2, height - 10);
    }
  });

  // Draw cumulative trend line
  ctx.strokeStyle = '#a855f7'; // purple-500
  ctx.lineWidth = 2;
  ctx.beginPath();
  buckets.forEach((bucket, i) => {
    const x = padding + (chartWidth / buckets.length) * i + barWidth / 2;
    const y = padding + chartHeight - (bucket.cumulativeTasks / maxCumulative) * chartHeight;
    
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });
  ctx.stroke();

  // Draw legend
  ctx.fillStyle = '#e2e8f0'; // gray-200
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  
  // Bars legend
  ctx.fillStyle = '#06b6d4';
  ctx.fillRect(padding, 10, 12, 12);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('Tasks/Day', padding + 18, 20);

  // Line legend
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padding + 100, 16);
  ctx.lineTo(padding + 112, 16);
  ctx.stroke();
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('Cumulative', padding + 118, 20);

  // Y-axis labels
  ctx.fillStyle = '#64748b';
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 5; i++) {
    const y = padding + (chartHeight / 5) * i;
    const value = Math.round(maxTasks * (1 - i / 5));
    ctx.fillText(value.toString(), padding - 8, y + 4);
  }

  // Right Y-axis labels (cumulative)
  ctx.textAlign = 'left';
  for (let i = 0; i <= 5; i++) {
    const y = padding + (chartHeight / 5) * i;
    const value = Math.round(maxCumulative * (1 - i / 5));
    ctx.fillText(value.toString(), width - padding + 8, y + 4);
  }
}

export function VelocityChart({ turnLog }: VelocityChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [buckets, setBuckets] = useState<DayBucket[]>([]);
  const [phaseStats, setPhaseStats] = useState<PhaseStats[]>([]);

  useEffect(() => {
    const velocityData = calculateVelocity(turnLog);
    const phases = calculatePhaseStats(turnLog);
    setBuckets(velocityData);
    setPhaseStats(phases);
  }, [turnLog]);

  useEffect(() => {
    if (canvasRef.current && buckets.length > 0) {
      renderChart(canvasRef.current, buckets);
    }
  }, [buckets]);

  // Calculate summary stats
  const totalDays = buckets.length;
  const totalTasks = buckets[buckets.length - 1]?.cumulativeTasks || 0;
  const avgTasksPerDay = totalDays > 0 ? (totalTasks / totalDays).toFixed(1) : '0.0';
  const totalTurns = turnLog.length;
  const tasksPerTurn = totalTurns > 0 ? (totalTasks / totalTurns).toFixed(2) : '0.00';

  return (
    <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
      <h2 className="text-lg font-semibold text-white mb-4">📊 Build Velocity</h2>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <div className="bg-gray-900 rounded p-3">
          <div className="text-xs text-gray-400">Total Days</div>
          <div className="text-xl font-bold text-white">{totalDays}</div>
        </div>
        <div className="bg-gray-900 rounded p-3">
          <div className="text-xs text-gray-400">Tasks Completed</div>
          <div className="text-xl font-bold text-cyan-400">{totalTasks}</div>
        </div>
        <div className="bg-gray-900 rounded p-3">
          <div className="text-xs text-gray-400">Avg Tasks/Day</div>
          <div className="text-xl font-bold text-purple-400">{avgTasksPerDay}</div>
        </div>
        <div className="bg-gray-900 rounded p-3">
          <div className="text-xs text-gray-400">Tasks/Turn</div>
          <div className="text-xl font-bold text-green-400">{tasksPerTurn}</div>
        </div>
      </div>

      {/* Chart */}
      <div className="mb-4">
        <canvas 
          ref={canvasRef} 
          width={600} 
          height={300}
          className="w-full h-auto rounded border border-gray-700"
        />
      </div>

      {/* Phase Stats */}
      <div>
        <h3 className="text-sm font-semibold text-gray-300 mb-2">Phase Duration</h3>
        <div className="space-y-2">
          {phaseStats.map(phase => (
            <div key={phase.phase} className="flex items-center gap-3">
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-gray-300 capitalize">{phase.phase}</span>
                  <span className="text-xs text-gray-400">
                    {phase.duration.toFixed(1)} days • {phase.turns} turns
                  </span>
                </div>
                <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-cyan-500"
                    style={{ width: `${(phase.tasksCompleted / totalTasks) * 100}%` }}
                  />
                </div>
              </div>
              <span className="text-sm font-semibold text-cyan-400 w-8 text-right">
                {phase.tasksCompleted}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
