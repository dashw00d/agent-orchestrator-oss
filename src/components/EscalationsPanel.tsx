import { useState } from 'react';
import type { EscalationEvent } from '../types/autonomy';

interface EscalationsPanelProps {
  escalations: EscalationEvent[];
}

export function EscalationsPanel({ escalations }: EscalationsPanelProps) {
  const [showAll, setShowAll] = useState(false);
  if (escalations.length === 0) {
    return (
      <div className="bg-gray-800 rounded-lg border border-gray-700 p-4">
        <h3 className="text-lg font-semibold text-white mb-2">Escalations</h3>
        <p className="text-sm text-gray-400">No escalation events recorded.</p>
      </div>
    );
  }

  const sorted = [...escalations].sort((a, b) => {
    const aTime = new Date(a.detectedAt).getTime();
    const bTime = new Date(b.detectedAt).getTime();
    return bTime - aTime;
  });
  const maxItems = 6;

  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 p-4 space-y-3">
      <h3 className="text-lg font-semibold text-white">Escalations</h3>
      <div className="space-y-2">
        {sorted.slice(0, showAll ? sorted.length : maxItems).map((event) => (
          <div key={event.escalationId} className={`rounded-lg border p-3 ${severityStyle(event.severity)}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-white font-medium">{event.taskId ?? 'Unknown task'}</div>
                <div className="text-xs text-gray-200">{event.reason}</div>
              </div>
              <span className="text-xs uppercase tracking-wide text-gray-200">{event.severity}</span>
            </div>
            <div className="mt-2 text-xs text-gray-200">
              {event.status ?? 'queued'} · {formatTime(event.detectedAt)}
            </div>
          </div>
        ))}
      </div>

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

function severityStyle(severity: EscalationEvent['severity']): string {
  switch (severity) {
    case 'critical':
      return 'bg-red-900/40 border-red-700';
    case 'high':
      return 'bg-orange-900/40 border-orange-700';
    case 'medium':
      return 'bg-yellow-900/30 border-yellow-700';
    default:
      return 'bg-gray-900 border-gray-700';
  }
}

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}
