import React, { useMemo } from 'react';
import type { TurnLogEntry } from '../types/state';

interface MetricsChartProps {
  entries: TurnLogEntry[];
}

interface DailyMetrics {
  date: string;
  turns: number;
  tokens: number;
  cost: number;
  linesAdded: number;
}

/**
 * Visualizes build metrics over time using simple bar/line charts
 * Shows daily aggregates: turns completed, tokens used, cost, lines added
 */
const MetricsChart: React.FC<MetricsChartProps> = ({ entries }) => {
  // Aggregate metrics by day
  const dailyMetrics = useMemo(() => {
    const metricsByDate = new Map<string, DailyMetrics>();

    entries.forEach((entry) => {
      // Extract date from timestamp (YYYY-MM-DD)
      const date = entry.timestamp.split(' ')[0]; // "2026-02-01 12:30 CST" -> "2026-02-01"

      if (!metricsByDate.has(date)) {
        metricsByDate.set(date, {
          date,
          turns: 0,
          tokens: 0,
          cost: 0,
          linesAdded: 0,
        });
      }

      const metrics = metricsByDate.get(date)!;
      metrics.turns += 1;
      metrics.tokens += entry.tokens || 0;
      metrics.cost += entry.cost || 0;
      metrics.linesAdded += entry.linesAdded || 0;
    });

    // Sort by date ascending
    return Array.from(metricsByDate.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );
  }, [entries]);

  const maxTurns = Math.max(...dailyMetrics.map((m) => m.turns), 1);
  const maxTokens = Math.max(...dailyMetrics.map((m) => m.tokens), 1);
  const maxCost = Math.max(...dailyMetrics.map((m) => m.cost), 0.01);
  const maxLines = Math.max(...dailyMetrics.map((m) => m.linesAdded), 1);

  if (dailyMetrics.length === 0) {
    return (
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-6">
        <h2 className="text-lg font-semibold text-white mb-4">
          Build Metrics
        </h2>
        <p className="text-gray-400 text-sm">
          No metrics data available yet. Complete more turns to see trends.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-gray-800 border border-gray-700 rounded-lg p-6">
      <h2 className="text-lg font-semibold text-white mb-4">Build Metrics</h2>

      {/* Turns per day */}
      <div className="mb-6">
        <h3 className="text-sm font-medium text-gray-300 mb-2">
          Turns per Day
        </h3>
        <div className="flex items-end gap-2 h-24">
          {dailyMetrics.map((metric) => (
            <div key={metric.date} className="flex-1 flex flex-col items-center">
              <div
                className="w-full bg-cyan-500 rounded-t transition-all hover:bg-cyan-400"
                style={{ height: `${(metric.turns / maxTurns) * 100}%` }}
                title={`${metric.date}: ${metric.turns} turns`}
              />
              <span className="text-xs text-gray-400 mt-1 rotate-45 origin-left">
                {metric.date.slice(5)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Token usage per day */}
      <div className="mb-6">
        <h3 className="text-sm font-medium text-gray-300 mb-2">
          Token Usage per Day
        </h3>
        <div className="flex items-end gap-2 h-24">
          {dailyMetrics.map((metric) => (
            <div key={metric.date} className="flex-1 flex flex-col items-center">
              <div
                className="w-full bg-blue-500 rounded-t transition-all hover:bg-blue-400"
                style={{ height: `${(metric.tokens / maxTokens) * 100}%` }}
                title={`${metric.date}: ${metric.tokens.toLocaleString()} tokens`}
              />
              <span className="text-xs text-gray-400 mt-1">
                {(metric.tokens / 1000).toFixed(0)}k
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Cost per day */}
      <div className="mb-6">
        <h3 className="text-sm font-medium text-gray-300 mb-2">
          Cost per Day
        </h3>
        <div className="flex items-end gap-2 h-24">
          {dailyMetrics.map((metric) => (
            <div key={metric.date} className="flex-1 flex flex-col items-center">
              <div
                className="w-full bg-green-500 rounded-t transition-all hover:bg-green-400"
                style={{ height: `${(metric.cost / maxCost) * 100}%` }}
                title={`${metric.date}: $${metric.cost.toFixed(4)}`}
              />
              <span className="text-xs text-gray-400 mt-1">
                ${metric.cost.toFixed(2)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Lines added per day */}
      <div>
        <h3 className="text-sm font-medium text-gray-300 mb-2">
          Lines Added per Day
        </h3>
        <div className="flex items-end gap-2 h-24">
          {dailyMetrics.map((metric) => (
            <div key={metric.date} className="flex-1 flex flex-col items-center">
              <div
                className="w-full bg-purple-500 rounded-t transition-all hover:bg-purple-400"
                style={{ height: `${(metric.linesAdded / maxLines) * 100}%` }}
                title={`${metric.date}: ${metric.linesAdded} lines`}
              />
              <span className="text-xs text-gray-400 mt-1">
                {metric.linesAdded}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default MetricsChart;
