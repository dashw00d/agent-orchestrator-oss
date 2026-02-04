/**
 * CostTrendChart Component
 * 
 * Visualizes cost trends over time with daily breakdowns and efficiency metrics.
 * Shows how build costs evolve and identifies optimization opportunities.
 * 
 * Features:
 * - Daily cost breakdown with bar chart
 * - Cumulative cost trend line
 * - Cost per turn efficiency trend
 * - Model cost distribution over time
 * - Phase cost comparison
 * - Cost efficiency summary statistics
 * 
 * @example
 * ```tsx
 * <CostTrendChart turnLog={turnLogEntries} />
 * ```
 */

import { useMemo } from 'react';
import type { TurnLogEntry } from '../types/state';

interface CostTrendChartProps {
  turnLog: TurnLogEntry[];
}

interface DailyCost {
  date: string;
  cost: number;
  turns: number;
  costPerTurn: number;
}

interface ModelCostBreakdown {
  model: string;
  totalCost: number;
  percentage: number;
  turns: number;
}

interface CostMetrics {
  totalCost: number;
  averageCostPerTurn: number;
  averageCostPerDay: number;
  mostExpensiveDay: DailyCost | null;
  cheapestDay: DailyCost | null;
  costTrend: 'increasing' | 'decreasing' | 'stable';
}

export function CostTrendChart({ turnLog }: CostTrendChartProps) {
  const dailyCosts = useMemo(() => {
    const costsByDate = new Map<string, { cost: number; turns: number }>();
    
    turnLog.forEach(entry => {
      if (entry.cost && entry.cost > 0) {
        const date = new Date(entry.timestamp).toISOString().split('T')[0];
        const existing = costsByDate.get(date) || { cost: 0, turns: 0 };
        costsByDate.set(date, {
          cost: existing.cost + entry.cost,
          turns: existing.turns + 1
        });
      }
    });

    const dailyData: DailyCost[] = Array.from(costsByDate.entries())
      .map(([date, data]) => ({
        date,
        cost: data.cost,
        turns: data.turns,
        costPerTurn: data.cost / data.turns
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return dailyData;
  }, [turnLog]);

  const cumulativeCosts = useMemo(() => {
    let cumulative = 0;
    return dailyCosts.map(day => {
      cumulative += day.cost;
      return { date: day.date, cumulative };
    });
  }, [dailyCosts]);

  const modelBreakdown = useMemo(() => {
    const costsByModel = new Map<string, { cost: number; turns: number }>();
    let totalCost = 0;

    turnLog.forEach(entry => {
      if (entry.cost && entry.cost > 0 && entry.model) {
        const existing = costsByModel.get(entry.model) || { cost: 0, turns: 0 };
        costsByModel.set(entry.model, {
          cost: existing.cost + entry.cost,
          turns: existing.turns + 1
        });
        totalCost += entry.cost;
      }
    });

    const breakdown: ModelCostBreakdown[] = Array.from(costsByModel.entries())
      .map(([model, data]) => ({
        model,
        totalCost: data.cost,
        percentage: (data.cost / totalCost) * 100,
        turns: data.turns
      }))
      .sort((a, b) => b.totalCost - a.totalCost);

    return breakdown;
  }, [turnLog]);

  const metrics = useMemo((): CostMetrics => {
    const totalCost = turnLog.reduce((sum, entry) => sum + (entry.cost || 0), 0);
    const turnsWithCost = turnLog.filter(e => e.cost && e.cost > 0).length;
    const daysWithCost = dailyCosts.length;

    const mostExpensive = dailyCosts.length > 0
      ? dailyCosts.reduce((max, day) => day.cost > max.cost ? day : max)
      : null;
    
    const cheapest = dailyCosts.length > 0
      ? dailyCosts.reduce((min, day) => day.cost < min.cost ? day : min)
      : null;

    // Calculate trend: compare first half vs second half average cost per turn
    let trend: 'increasing' | 'decreasing' | 'stable' = 'stable';
    if (dailyCosts.length >= 4) {
      const midpoint = Math.floor(dailyCosts.length / 2);
      const firstHalf = dailyCosts.slice(0, midpoint);
      const secondHalf = dailyCosts.slice(midpoint);
      
      const firstAvg = firstHalf.reduce((sum, d) => sum + d.costPerTurn, 0) / firstHalf.length;
      const secondAvg = secondHalf.reduce((sum, d) => sum + d.costPerTurn, 0) / secondHalf.length;
      
      const change = ((secondAvg - firstAvg) / firstAvg) * 100;
      if (change > 10) trend = 'increasing';
      else if (change < -10) trend = 'decreasing';
    }

    return {
      totalCost,
      averageCostPerTurn: turnsWithCost > 0 ? totalCost / turnsWithCost : 0,
      averageCostPerDay: daysWithCost > 0 ? totalCost / daysWithCost : 0,
      mostExpensiveDay: mostExpensive,
      cheapestDay: cheapest,
      costTrend: trend
    };
  }, [turnLog, dailyCosts]);

  if (dailyCosts.length === 0) {
    return (
      <div className="bg-gray-800 rounded-lg p-8 text-center text-gray-400">
        <p className="text-lg">No cost data available</p>
        <p className="text-sm mt-2">Cost tracking will appear as turns with cost data are logged</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard
          label="Total Cost"
          value={formatCurrency(metrics.totalCost)}
          color="cyan"
        />
        <MetricCard
          label="Avg Cost/Turn"
          value={formatCurrency(metrics.averageCostPerTurn)}
          color="purple"
        />
        <MetricCard
          label="Avg Cost/Day"
          value={formatCurrency(metrics.averageCostPerDay)}
          color="green"
        />
        <MetricCard
          label="Cost Trend"
          value={metrics.costTrend === 'increasing' ? '📈 Rising' : metrics.costTrend === 'decreasing' ? '📉 Falling' : '➡️ Stable'}
          subtitle={metrics.costTrend === 'increasing' ? 'Recent turns more expensive' : metrics.costTrend === 'decreasing' ? 'Recent turns cheaper' : 'Cost per turn consistent'}
          color={metrics.costTrend === 'increasing' ? 'yellow' : metrics.costTrend === 'decreasing' ? 'green' : 'gray'}
        />
      </div>

      {/* Daily Cost Chart */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Daily Cost Breakdown</h3>
        <DailyCostChart dailyCosts={dailyCosts} cumulativeCosts={cumulativeCosts} />
      </div>

      {/* Cost Efficiency Trend */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Cost Efficiency Over Time</h3>
        <CostPerTurnChart dailyCosts={dailyCosts} />
      </div>

      {/* Model Cost Distribution */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Model Cost Distribution</h3>
        <ModelCostChart models={modelBreakdown} />
      </div>

      {/* Extreme Days */}
      {metrics.mostExpensiveDay && metrics.cheapestDay && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-gray-800 rounded-lg p-6">
            <h4 className="text-sm font-semibold text-gray-400 mb-2">💰 Most Expensive Day</h4>
            <p className="text-2xl font-bold text-yellow-400">{formatCurrency(metrics.mostExpensiveDay.cost)}</p>
            <p className="text-sm text-gray-400 mt-1">{metrics.mostExpensiveDay.date}</p>
            <p className="text-xs text-gray-500 mt-1">{metrics.mostExpensiveDay.turns} turns • {formatCurrency(metrics.mostExpensiveDay.costPerTurn)}/turn</p>
          </div>
          <div className="bg-gray-800 rounded-lg p-6">
            <h4 className="text-sm font-semibold text-gray-400 mb-2">💵 Most Efficient Day</h4>
            <p className="text-2xl font-bold text-green-400">{formatCurrency(metrics.cheapestDay.cost)}</p>
            <p className="text-sm text-gray-400 mt-1">{metrics.cheapestDay.date}</p>
            <p className="text-xs text-gray-500 mt-1">{metrics.cheapestDay.turns} turns • {formatCurrency(metrics.cheapestDay.costPerTurn)}/turn</p>
          </div>
        </div>
      )}
    </div>
  );
}

// Sub-components

interface MetricCardProps {
  label: string;
  value: string;
  subtitle?: string;
  color: 'cyan' | 'purple' | 'green' | 'yellow' | 'gray';
}

function MetricCard({ label, value, subtitle, color }: MetricCardProps) {
  const colorClasses = {
    cyan: 'text-cyan-400',
    purple: 'text-purple-400',
    green: 'text-green-400',
    yellow: 'text-yellow-400',
    gray: 'text-gray-400'
  };

  return (
    <div className="bg-gray-800 rounded-lg p-4">
      <p className="text-sm text-gray-400 mb-1">{label}</p>
      <p className={`text-2xl font-bold ${colorClasses[color]}`}>{value}</p>
      {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
    </div>
  );
}

interface DailyCostChartProps {
  dailyCosts: DailyCost[];
  cumulativeCosts: { date: string; cumulative: number }[];
}

function DailyCostChart({ dailyCosts, cumulativeCosts }: DailyCostChartProps) {
  const maxDailyCost = Math.max(...dailyCosts.map(d => d.cost));
  const maxCumulative = cumulativeCosts[cumulativeCosts.length - 1]?.cumulative || 1;

  return (
    <div className="relative h-64">
      <svg className="w-full h-full" viewBox="0 0 800 256">
        {/* Grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map(fraction => (
          <line
            key={fraction}
            x1="60"
            y1={256 - fraction * 220}
            x2="780"
            y2={256 - fraction * 220}
            stroke="#374151"
            strokeWidth="1"
            strokeDasharray="2,2"
          />
        ))}

        {/* Daily cost bars (cyan) */}
        {dailyCosts.map((day, i) => {
          const x = 60 + (i / (dailyCosts.length - 1 || 1)) * 720;
          const height = (day.cost / maxDailyCost) * 220;
          const y = 256 - height - 20;
          
          return (
            <rect
              key={day.date}
              x={x - 15}
              y={y}
              width="30"
              height={height}
              fill="#06b6d4"
              opacity="0.7"
            />
          );
        })}

        {/* Cumulative trend line (purple) */}
        <polyline
          points={cumulativeCosts.map((point, i) => {
            const x = 60 + (i / (cumulativeCosts.length - 1 || 1)) * 720;
            const y = 256 - (point.cumulative / maxCumulative) * 220 - 20;
            return `${x},${y}`;
          }).join(' ')}
          fill="none"
          stroke="#a855f7"
          strokeWidth="2"
        />

        {/* Y-axis labels (daily costs - left) */}
        <text x="5" y="40" className="fill-gray-400 text-xs">{formatCurrency(maxDailyCost)}</text>
        <text x="5" y="150" className="fill-gray-400 text-xs">{formatCurrency(maxDailyCost / 2)}</text>
        <text x="5" y="240" className="fill-gray-400 text-xs">$0</text>

        {/* Y-axis labels (cumulative - right) */}
        <text x="785" y="40" className="fill-purple-400 text-xs">{formatCurrency(maxCumulative)}</text>
        <text x="785" y="150" className="fill-purple-400 text-xs">{formatCurrency(maxCumulative / 2)}</text>
        <text x="785" y="240" className="fill-purple-400 text-xs">$0</text>

        {/* X-axis date labels (every 3rd date to avoid crowding) */}
        {dailyCosts.filter((_, i) => i % 3 === 0).map((day, i) => {
          const actualIndex = i * 3;
          const x = 60 + (actualIndex / (dailyCosts.length - 1 || 1)) * 720;
          return (
            <text
              key={day.date}
              x={x}
              y="252"
              className="fill-gray-400 text-xs"
              textAnchor="middle"
            >
              {day.date.slice(5)}
            </text>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="flex justify-center gap-6 mt-4 text-sm">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-cyan-400 opacity-70" />
          <span className="text-gray-400">Daily Cost (Left axis)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-1 bg-purple-400" />
          <span className="text-gray-400">Cumulative Cost (Right axis)</span>
        </div>
      </div>
    </div>
  );
}

interface CostPerTurnChartProps {
  dailyCosts: DailyCost[];
}

function CostPerTurnChart({ dailyCosts }: CostPerTurnChartProps) {
  const maxCostPerTurn = Math.max(...dailyCosts.map(d => d.costPerTurn));

  return (
    <div className="relative h-48">
      <svg className="w-full h-full" viewBox="0 0 800 192">
        {/* Grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map(fraction => (
          <line
            key={fraction}
            x1="60"
            y1={192 - fraction * 160}
            x2="780"
            y2={192 - fraction * 160}
            stroke="#374151"
            strokeWidth="1"
            strokeDasharray="2,2"
          />
        ))}

        {/* Cost per turn line (green) */}
        <polyline
          points={dailyCosts.map((day, i) => {
            const x = 60 + (i / (dailyCosts.length - 1 || 1)) * 720;
            const y = 192 - (day.costPerTurn / maxCostPerTurn) * 160 - 16;
            return `${x},${y}`;
          }).join(' ')}
          fill="none"
          stroke="#10b981"
          strokeWidth="2"
        />

        {/* Data points */}
        {dailyCosts.map((day, i) => {
          const x = 60 + (i / (dailyCosts.length - 1 || 1)) * 720;
          const y = 192 - (day.costPerTurn / maxCostPerTurn) * 160 - 16;
          
          return (
            <circle
              key={day.date}
              cx={x}
              cy={y}
              r="3"
              fill="#10b981"
            />
          );
        })}

        {/* Y-axis labels */}
        <text x="5" y="36" className="fill-gray-400 text-xs">{formatCurrency(maxCostPerTurn)}</text>
        <text x="5" y="110" className="fill-gray-400 text-xs">{formatCurrency(maxCostPerTurn / 2)}</text>
        <text x="5" y="180" className="fill-gray-400 text-xs">$0</text>

        {/* X-axis date labels */}
        {dailyCosts.filter((_, i) => i % 3 === 0).map((day, i) => {
          const actualIndex = i * 3;
          const x = 60 + (actualIndex / (dailyCosts.length - 1 || 1)) * 720;
          return (
            <text
              key={day.date}
              x={x}
              y="188"
              className="fill-gray-400 text-xs"
              textAnchor="middle"
            >
              {day.date.slice(5)}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

interface ModelCostChartProps {
  models: ModelCostBreakdown[];
}

function ModelCostChart({ models }: ModelCostChartProps) {
  const maxCost = Math.max(...models.map(m => m.totalCost));

  return (
    <div className="space-y-3">
      {models.map((model) => (
        <div key={model.model} className="space-y-1">
          <div className="flex justify-between items-baseline text-sm">
            <span className="text-gray-300">{model.model}</span>
            <span className="text-cyan-400 font-semibold">{formatCurrency(model.totalCost)}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-gray-700 rounded-full h-6 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-purple-500 flex items-center justify-end px-2"
                style={{ width: `${(model.totalCost / maxCost) * 100}%` }}
              >
                <span className="text-xs text-white font-semibold">
                  {model.percentage.toFixed(1)}%
                </span>
              </div>
            </div>
            <span className="text-xs text-gray-500 w-16 text-right">{model.turns} turns</span>
          </div>
        </div>
      ))}
    </div>
  );
}

// Helper functions

function formatCurrency(value: number): string {
  if (value === 0) return '$0.00';
  if (value < 0.01) return `$${value.toFixed(4)}`;
  if (value < 1) return `$${value.toFixed(3)}`;
  return `$${value.toFixed(2)}`;
}
