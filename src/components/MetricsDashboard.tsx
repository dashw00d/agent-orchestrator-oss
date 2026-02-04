import { useMemo } from 'react';
import { TurnLogEntry } from '../types/state';

interface MetricsDashboardProps {
  entries: TurnLogEntry[];
}

interface DataPoint {
  turn: number;
  value: number;
  timestamp: string;
}

interface MetricCard {
  title: string;
  data: DataPoint[];
  unit: string;
  color: string;
}

export default function MetricsDashboard({ entries }: MetricsDashboardProps) {
  const metrics = useMemo(() => {
    const sorted = [...entries].sort((a, b) => a.turn - b.turn);
    
    // Token usage over time
    const tokenData: DataPoint[] = sorted
      .filter(e => e.tokens !== undefined && e.tokens > 0)
      .map(e => ({
        turn: e.turn,
        value: e.tokens!,
        timestamp: e.timestamp
      }));
    
    // Cost accumulation over time
    let cumulativeCost = 0;
    const costData: DataPoint[] = sorted
      .filter(e => e.cost !== undefined && e.cost > 0)
      .map(e => {
        cumulativeCost += e.cost!;
        return {
          turn: e.turn,
          value: cumulativeCost,
          timestamp: e.timestamp
        };
      });
    
    // Lines of code growth
    let cumulativeLoC = 0;
    const locData: DataPoint[] = sorted
      .filter(e => e.lines_of_code !== undefined)
      .map(e => {
        cumulativeLoC = e.lines_of_code!; // LoC is already cumulative in turn log
        return {
          turn: e.turn,
          value: cumulativeLoC,
          timestamp: e.timestamp
        };
      });
    
    // Productivity: tasks completed per turn
    const productivityData: DataPoint[] = sorted
      .filter(e => e.role === 'implementer' || e.role === 'reviewer')
      .map(e => ({
        turn: e.turn,
        value: 1, // Each implementer/reviewer turn is one unit of work
        timestamp: e.timestamp
      }));
    
    return {
      tokens: {
        title: 'Token Usage',
        data: tokenData,
        unit: 'tokens',
        color: 'cyan'
      },
      cost: {
        title: 'Cumulative Cost',
        data: costData,
        unit: '$',
        color: 'green'
      },
      loc: {
        title: 'Lines of Code',
        data: locData,
        unit: 'LoC',
        color: 'purple'
      },
      productivity: {
        title: 'Active Turns',
        data: productivityData,
        unit: 'turns',
        color: 'blue'
      }
    };
  }, [entries]);

  if (entries.length === 0) {
    return (
      <div className="text-center text-gray-400 py-8">
        No metrics data available
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-white">Build Metrics</h2>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {Object.entries(metrics).map(([key, metric]) => (
          <MetricChart key={key} metric={metric} />
        ))}
      </div>
    </div>
  );
}

function MetricChart({ metric }: { metric: MetricCard }) {
  const { title, data, unit, color } = metric;
  
  if (data.length === 0) {
    return (
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
        <h3 className="text-lg font-semibold text-white mb-2">{title}</h3>
        <div className="text-gray-400 text-sm">No data available</div>
      </div>
    );
  }

  // Calculate scale and stats
  const values = data.map(d => d.value);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const avgValue = values.reduce((a, b) => a + b, 0) / values.length;
  const latestValue = values[values.length - 1];
  
  // Normalize data points for chart (0-100 scale)
  const range = maxValue - minValue || 1; // Prevent division by zero
  const normalizedData = data.map(d => ({
    ...d,
    normalized: ((d.value - minValue) / range) * 100
  }));

  // Create SVG path for line chart
  const chartWidth = 100;
  const chartHeight = 60;
  const pointSpacing = chartWidth / (normalizedData.length - 1 || 1);
  
  const pathData = normalizedData.map((d, i) => {
    const x = i * pointSpacing;
    const y = chartHeight - (d.normalized / 100) * chartHeight;
    return `${i === 0 ? 'M' : 'L'} ${x},${y}`;
  }).join(' ');

  // Color mappings
  const colorClasses = {
    cyan: 'text-cyan-400 fill-cyan-400/20 stroke-cyan-400',
    green: 'text-green-400 fill-green-400/20 stroke-green-400',
    purple: 'text-purple-400 fill-purple-400/20 stroke-purple-400',
    blue: 'text-blue-400 fill-blue-400/20 stroke-blue-400'
  };

  const colorClass = colorClasses[color as keyof typeof colorClasses] || colorClasses.cyan;

  return (
    <div className="bg-gray-800 border border-gray-700 rounded-lg p-4 hover:border-gray-600 transition-colors">
      <div className="flex items-start justify-between mb-3">
        <h3 className="text-lg font-semibold text-white">{title}</h3>
        <div className={`text-2xl font-bold ${colorClass.split(' ')[0]}`}>
          {unit === '$' ? `$${latestValue.toFixed(4)}` : latestValue.toLocaleString()}
        </div>
      </div>

      {/* SVG Chart */}
      <svg
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        className="w-full h-32 mb-3"
        preserveAspectRatio="none"
      >
        {/* Area fill */}
        <path
          d={`${pathData} L ${chartWidth},${chartHeight} L 0,${chartHeight} Z`}
          className={colorClass.split(' ')[1]}
        />
        {/* Line */}
        <path
          d={pathData}
          fill="none"
          className={colorClass.split(' ')[2]}
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
        {/* Data points */}
        {normalizedData.map((d, i) => {
          const x = i * pointSpacing;
          const y = chartHeight - (d.normalized / 100) * chartHeight;
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="1.5"
              className={colorClass.split(' ')[2]}
              vectorEffect="non-scaling-stroke"
            >
              <title>Turn {d.turn}: {d.value} {unit}</title>
            </circle>
          );
        })}
      </svg>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 text-sm">
        <div>
          <div className="text-gray-400">Min</div>
          <div className="text-white font-semibold">
            {unit === '$' ? `$${minValue.toFixed(4)}` : minValue.toLocaleString()}
          </div>
        </div>
        <div>
          <div className="text-gray-400">Avg</div>
          <div className="text-white font-semibold">
            {unit === '$' ? `$${avgValue.toFixed(4)}` : Math.round(avgValue).toLocaleString()}
          </div>
        </div>
        <div>
          <div className="text-gray-400">Max</div>
          <div className="text-white font-semibold">
            {unit === '$' ? `$${maxValue.toFixed(4)}` : maxValue.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Data points info */}
      <div className="mt-2 text-xs text-gray-500">
        {data.length} data points (Turn {data[0].turn} - {data[data.length - 1].turn})
      </div>
    </div>
  );
}
