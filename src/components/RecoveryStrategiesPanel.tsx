import { useState } from 'react';
import type { RecoveryStrategy } from '../types/autonomy';

interface RecoveryStrategiesPanelProps {
  strategies: RecoveryStrategy[];
}

export function RecoveryStrategiesPanel({ strategies }: RecoveryStrategiesPanelProps) {
  const [showAll, setShowAll] = useState(false);
  if (strategies.length === 0) {
    return (
      <div className="bg-gray-800 rounded-lg border border-gray-700 p-4">
        <h3 className="text-lg font-semibold text-white mb-2">Recovery Strategies</h3>
        <p className="text-sm text-gray-400">No recovery strategy file found.</p>
      </div>
    );
  }

  const maxItems = 4;

  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 p-4 space-y-3">
      <h3 className="text-lg font-semibold text-white">Recovery Strategies</h3>
      <div className="space-y-3">
        {strategies.slice(0, showAll ? strategies.length : maxItems).map((strategy) => (
          <div key={strategy.id} className="bg-gray-900 border border-gray-700 rounded-lg p-3">
            <div className="text-white font-medium">{strategy.id}</div>
            <div className="text-xs text-gray-400">Category: {strategy.category}</div>
            <div className="mt-2 text-xs text-gray-300">
              Triggers: {strategy.triggers.join(', ') || '—'}
            </div>
            <ul className="mt-2 list-disc list-inside text-sm text-gray-200 space-y-1">
              {strategy.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
            {strategy.fallback && strategy.fallback.length > 0 && (
              <div className="mt-2 text-xs text-gray-300">
                Fallback: {strategy.fallback.join(' → ')}
              </div>
            )}
          </div>
        ))}
      </div>

      {strategies.length > maxItems && (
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
