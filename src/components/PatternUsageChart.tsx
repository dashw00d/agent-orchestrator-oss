import type { PatternDocument } from '../types/autonomy';

interface PatternUsageChartProps {
  patterns: PatternDocument[];
}

export function PatternUsageChart({ patterns }: PatternUsageChartProps) {
  const sorted = [...patterns].sort((a, b) => getOccurrences(b) - getOccurrences(a)).slice(0, 6);

  if (sorted.length === 0) {
    return (
      <div className="bg-gray-800 rounded-lg border border-gray-700 p-4">
        <h3 className="text-lg font-semibold text-white mb-2">Pattern Usage</h3>
        <p className="text-sm text-gray-400">No pattern usage data yet.</p>
      </div>
    );
  }

  const max = Math.max(1, ...sorted.map(getOccurrences));

  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 p-4">
      <h3 className="text-lg font-semibold text-white mb-4">Pattern Usage</h3>
      <div className="space-y-3">
        {sorted.map((pattern) => {
          const count = getOccurrences(pattern);
          const percent = Math.round((count / max) * 100);
          return (
            <div key={pattern.id} className="space-y-1">
              <div className="flex items-center justify-between text-xs text-gray-300">
                <span className="truncate">{pattern.id}</span>
                <span>{count}x</span>
              </div>
              <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                <div className="h-full bg-cyan-500" style={{ width: `${percent}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function getOccurrences(pattern: PatternDocument): number {
  const value = pattern.metadata?.occurrences;
  return typeof value === 'number' ? value : 0;
}
