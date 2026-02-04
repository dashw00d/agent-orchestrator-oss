import type { EscalationEvent } from '../types/autonomy';

interface EscalationNotificationsProps {
  escalations: EscalationEvent[];
  dismissed: Set<string>;
  onDismiss: (id: string) => void;
  onOpenAutonomy: () => void;
}

export function EscalationNotifications({
  escalations,
  dismissed,
  onDismiss,
  onOpenAutonomy,
}: EscalationNotificationsProps) {
  const critical = escalations.filter((event) => {
    if (event.severity !== 'critical') return false;
    if (dismissed.has(event.escalationId)) return false;
    if (event.status === 'resolved') return false;
    return true;
  });

  if (critical.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-50 space-y-3 max-w-sm">
      {critical.map((event) => (
        <div
          key={event.escalationId}
          className="bg-red-900/90 border-2 border-red-500 rounded-lg p-4 shadow-lg animate-pulse"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-bold text-red-200">🚨 Critical Escalation</div>
              <div className="text-sm text-red-100 mt-1">{event.summary || event.reason}</div>
              <div className="text-xs text-red-200 mt-1">
                Task: {event.taskId || 'unknown'} · {formatTime(event.detectedAt)}
              </div>
            </div>
            <button
              onClick={() => onDismiss(event.escalationId)}
              className="text-red-200 hover:text-white"
              aria-label="Dismiss escalation notification"
            >
              ✕
            </button>
          </div>
          <div className="mt-3 flex gap-2">
            <button
              onClick={onOpenAutonomy}
              className="px-3 py-1 bg-red-700 hover:bg-red-600 rounded text-sm text-white"
            >
              Open Autonomy
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleTimeString();
}
