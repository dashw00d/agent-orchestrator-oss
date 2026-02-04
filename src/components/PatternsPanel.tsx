import { useMemo, useState } from 'react';
import type { PatternDocument } from '../types/autonomy';

interface PatternsPanelProps {
  patterns: PatternDocument[];
  onSelect: (pattern: PatternDocument) => void;
}

export function PatternsPanel({ patterns, onSelect }: PatternsPanelProps) {
  const [category, setCategory] = useState('all');
  const [showAll, setShowAll] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>();
    patterns.forEach(pattern => {
      if (pattern.category) set.add(pattern.category);
    });
    return ['all', ...Array.from(set).sort()];
  }, [patterns]);

  const filtered = useMemo(() => {
    if (category === 'all') return patterns;
    return patterns.filter(pattern => pattern.category === category);
  }, [patterns, category]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => getOccurrences(b) - getOccurrences(a));
  }, [filtered]);
  const maxItems = 6;

  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-white">Patterns</h3>
        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          className="px-2 py-1 bg-gray-900 border border-gray-700 rounded text-xs text-gray-200"
        >
          {categories.map((item) => (
            <option key={item} value={item}>
              {item === 'all' ? 'All Categories' : item}
            </option>
          ))}
        </select>
      </div>

      {sorted.length === 0 ? (
        <p className="text-sm text-gray-400">No patterns found in workspace/patterns.</p>
      ) : (
        <div className="space-y-2">
          {sorted.slice(0, showAll ? sorted.length : maxItems).map((pattern) => (
            <button
              key={pattern.id}
              onClick={() => onSelect(pattern)}
              className="w-full text-left bg-gray-900 border border-gray-700 rounded-lg p-3 hover:bg-gray-850 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-white font-medium">{pattern.id}</div>
                  <div className="text-xs text-gray-400">{pattern.problem}</div>
                </div>
                <span className={`text-xs font-semibold ${successRateColor(getSuccessRate(pattern))}`}>
                  {formatPercent(getSuccessRate(pattern))}
                </span>
              </div>
              <div className="mt-2 text-xs text-gray-400 flex flex-wrap gap-3">
                <span>Category: {pattern.category}</span>
                <span>Used: {getOccurrences(pattern)}×</span>
                <span>Last: {formatTime(pattern.metadata?.lastUsed as string | undefined)}</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {sorted.length > maxItems && (
        <button
          onClick={() => setShowAll((prev) => !prev)}
          className="text-xs text-cyan-300 hover:text-cyan-200"
        >
          {showAll ? 'Show Less' : 'Show All'}
        </button>
      )}
    </div>
  );
}

function getOccurrences(pattern: PatternDocument): number {
  const value = pattern.metadata?.occurrences;
  return typeof value === 'number' ? value : 0;
}

function getSuccessRate(pattern: PatternDocument): number {
  const value = pattern.metadata?.successRate;
  if (typeof value === 'number') return value;
  return 0;
}

function formatPercent(value: number): string {
  if (value <= 0) return '—';
  return `${Math.round(value * 100)}%`;
}

function successRateColor(rate: number): string {
  if (rate >= 0.8) return 'text-green-400';
  if (rate >= 0.6) return 'text-yellow-400';
  if (rate > 0) return 'text-orange-400';
  return 'text-gray-400';
}

function formatTime(value?: string): string {
  if (!value) return 'never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString();
}
