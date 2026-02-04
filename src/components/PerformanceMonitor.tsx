import { memo, useState, useEffect, useCallback, Profiler, ProfilerOnRenderCallback } from 'react';

interface RenderMetric {
  id: string;
  phase: 'mount' | 'update' | 'nested-update';
  actualDuration: number;
  baseDuration: number;
  startTime: number;
  commitTime: number;
  timestamp: number;
}

interface PerformanceStats {
  componentId: string;
  renderCount: number;
  averageDuration: number;
  maxDuration: number;
  lastRenderTime: number;
}

interface PerformanceMonitorProps {
  enabled: boolean;
  onReset?: () => void;
}

// Global store for performance metrics (persists across re-renders)
const metrics: Map<string, RenderMetric[]> = new Map();

export const PerformanceMonitor = memo(function PerformanceMonitor({
  enabled,
  onReset,
}: PerformanceMonitorProps) {
  const [stats, setStats] = useState<PerformanceStats[]>([]);
  const [expanded, setExpanded] = useState(false);

  // Update stats every 2 seconds
  useEffect(() => {
    if (!enabled) {
      setStats([]);
      return;
    }

    const updateStats = () => {
      const newStats: PerformanceStats[] = [];
      
      metrics.forEach((renders, componentId) => {
        if (renders.length === 0) return;
        
        const durations = renders.map(r => r.actualDuration);
        const avgDuration = durations.reduce((sum, d) => sum + d, 0) / durations.length;
        const maxDuration = Math.max(...durations);
        const lastRender = renders[renders.length - 1];
        
        newStats.push({
          componentId,
          renderCount: renders.length,
          averageDuration: avgDuration,
          maxDuration,
          lastRenderTime: lastRender.timestamp,
        });
      });

      // Sort by average duration (slowest first)
      newStats.sort((a, b) => b.averageDuration - a.averageDuration);
      setStats(newStats);
    };

    updateStats();
    const interval = setInterval(updateStats, 2000);
    
    return () => clearInterval(interval);
  }, [enabled]);

  const handleReset = useCallback(() => {
    metrics.clear();
    setStats([]);
    onReset?.();
  }, [onReset]);

  if (!enabled) return null;

  const totalRenders = stats.reduce((sum, s) => sum + s.renderCount, 0);
  const avgRenderTime = stats.length > 0 
    ? stats.reduce((sum, s) => sum + s.averageDuration, 0) / stats.length 
    : 0;

  return (
    <div className="fixed bottom-4 right-4 z-50 bg-gray-900 border border-cyan-500 rounded-lg shadow-2xl max-w-md">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-gray-700">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-cyan-400">⚡ Performance Monitor</span>
          <span className="text-xs text-gray-400">({totalRenders} renders)</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setExpanded(prev => !prev)}
            className="text-xs text-gray-400 hover:text-white"
            title={expanded ? 'Collapse' : 'Expand'}
          >
            {expanded ? '▼' : '▲'}
          </button>
          <button
            onClick={handleReset}
            className="text-xs text-gray-400 hover:text-white"
            title="Reset metrics"
          >
            🔄
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-3 max-h-96 overflow-y-auto">
          {/* Summary */}
          <div className="mb-3 p-2 bg-gray-800 rounded text-xs">
            <div className="flex justify-between">
              <span className="text-gray-400">Avg render time:</span>
              <span className="text-white font-mono">{avgRenderTime.toFixed(2)}ms</span>
            </div>
            <div className="flex justify-between mt-1">
              <span className="text-gray-400">Total components:</span>
              <span className="text-white">{stats.length}</span>
            </div>
          </div>

          {/* Component stats */}
          <div className="space-y-2">
            {stats.slice(0, 10).map((stat) => {
              const isSlowMount = stat.averageDuration > 16; // Over one frame (16.67ms)
              const isVerySlowMount = stat.averageDuration > 50;
              
              return (
                <div
                  key={stat.componentId}
                  className={`p-2 rounded text-xs ${
                    isVerySlowMount
                      ? 'bg-red-900/30 border border-red-700'
                      : isSlowMount
                      ? 'bg-yellow-900/30 border border-yellow-700'
                      : 'bg-gray-800 border border-gray-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium text-white truncate">{stat.componentId}</span>
                    <span className="text-gray-400 ml-2">×{stat.renderCount}</span>
                  </div>
                  <div className="flex justify-between text-[10px]">
                    <span className="text-gray-400">Avg:</span>
                    <span className="font-mono text-gray-300">{stat.averageDuration.toFixed(2)}ms</span>
                  </div>
                  <div className="flex justify-between text-[10px]">
                    <span className="text-gray-400">Max:</span>
                    <span className="font-mono text-gray-300">{stat.maxDuration.toFixed(2)}ms</span>
                  </div>
                </div>
              );
            })}
          </div>

          {stats.length > 10 && (
            <div className="text-xs text-gray-500 text-center mt-2">
              ... and {stats.length - 10} more components
            </div>
          )}
        </div>
      )}
    </div>
  );
});

/**
 * Profiler wrapper component that tracks render performance
 */
export function ProfiledComponent({
  id,
  children,
  enabled,
}: {
  id: string;
  children: React.ReactNode;
  enabled: boolean;
}) {
  const onRender: ProfilerOnRenderCallback = useCallback(
    (id, phase, actualDuration, baseDuration, startTime, commitTime) => {
      if (!enabled) return;

      const metric: RenderMetric = {
        id,
        phase,
        actualDuration,
        baseDuration,
        startTime,
        commitTime,
        timestamp: Date.now(),
      };

      const existing = metrics.get(id) || [];
      // Keep only last 100 renders per component
      existing.push(metric);
      if (existing.length > 100) {
        existing.shift();
      }
      metrics.set(id, existing);
    },
    [enabled]
  );

  if (!enabled) {
    return <>{children}</>;
  }

  return (
    <Profiler id={id} onRender={onRender}>
      {children}
    </Profiler>
  );
}
