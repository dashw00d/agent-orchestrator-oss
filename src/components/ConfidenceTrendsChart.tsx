import { useMemo } from 'react';
import type { Checkpoint } from '../types/autonomy';

const COLORS = ['#22d3ee', '#38bdf8', '#a78bfa', '#f472b6', '#f59e0b', '#34d399'];

interface ConfidenceTrendsChartProps {
  checkpoints: Checkpoint[];
}

export function ConfidenceTrendsChart({ checkpoints }: ConfidenceTrendsChartProps) {
  const series = useMemo(() => buildSeries(checkpoints), [checkpoints]);

  if (series.length === 0) {
    return (
      <div className="bg-gray-800 rounded-lg border border-gray-700 p-4">
        <h3 className="text-lg font-semibold text-white mb-2">Confidence Trends</h3>
        <p className="text-sm text-gray-400">No confidence data yet.</p>
      </div>
    );
  }

  const allPoints = series.flatMap(entry => entry.points);
  const minTime = Math.min(...allPoints.map(point => point.time));
  const maxTime = Math.max(...allPoints.map(point => point.time));
  const width = 600;
  const height = 220;
  const padding = 28;

  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-semibold text-white">Confidence Trends</h3>
        <span className="text-xs text-gray-400">Last {series.length} tasks</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-56">
        <line
          x1={padding}
          y1={height - padding}
          x2={width - padding}
          y2={height - padding}
          stroke="#374151"
          strokeWidth={1}
        />
        <line
          x1={padding}
          y1={padding}
          x2={padding}
          y2={height - padding}
          stroke="#374151"
          strokeWidth={1}
        />

        {[50, 70, 90].map(level => (
          <line
            key={level}
            x1={padding}
            y1={scaleY(level, height, padding)}
            x2={width - padding}
            y2={scaleY(level, height, padding)}
            stroke="#1f2937"
            strokeDasharray="4 4"
          />
        ))}

        {series.map((entry, index) => {
          const points = entry.points
            .map(point => `${scaleX(point.time, minTime, maxTime, width, padding)},${scaleY(point.confidence, height, padding)}`)
            .join(' ');
          return (
            <polyline
              key={entry.taskId}
              fill="none"
              stroke={COLORS[index % COLORS.length]}
              strokeWidth={2}
              points={points}
            />
          );
        })}
      </svg>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-gray-400">
        {series.map((entry, index) => (
          <div key={entry.taskId} className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
            <span className="truncate">{entry.taskId}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

type SeriesPoint = { time: number; confidence: number };
type SeriesEntry = { taskId: string; points: SeriesPoint[] };

function buildSeries(checkpoints: Checkpoint[]): SeriesEntry[] {
  return checkpoints
    .map((checkpoint) => {
      const points: SeriesPoint[] = [];
      checkpoint.stepsCompleted.forEach(step => {
        if (!step.completedAt || step.confidence === undefined) return;
        const time = new Date(step.completedAt).getTime();
        if (!Number.isNaN(time)) {
          points.push({ time, confidence: step.confidence });
        }
      });
      if (checkpoint.currentStep?.startedAt) {
        const time = new Date(checkpoint.currentStep.startedAt).getTime();
        if (!Number.isNaN(time)) {
          const confidence = checkpoint.currentStep.confidence ?? checkpoint.confidence;
          points.push({ time, confidence });
        }
      }
      if (points.length === 0) return null;
      points.sort((a, b) => a.time - b.time);
      return { taskId: checkpoint.taskId, points };
    })
    .filter((entry): entry is SeriesEntry => Boolean(entry));
}

function scaleX(time: number, min: number, max: number, width: number, padding: number): number {
  if (max === min) return padding;
  const ratio = (time - min) / (max - min);
  return padding + ratio * (width - padding * 2);
}

function scaleY(value: number, height: number, padding: number): number {
  const clamped = Math.max(0, Math.min(100, value));
  return height - padding - (clamped / 100) * (height - padding * 2);
}
