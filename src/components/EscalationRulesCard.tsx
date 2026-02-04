import type { EscalationRules } from '../types/autonomy';

interface EscalationRulesCardProps {
  rules: EscalationRules | null;
}

export function EscalationRulesCard({ rules }: EscalationRulesCardProps) {
  if (!rules) {
    return (
      <div className="bg-gray-800 rounded-lg border border-gray-700 p-4">
        <h3 className="text-lg font-semibold text-white mb-2">Escalation Rules</h3>
        <p className="text-sm text-gray-400">No escalation rules file found.</p>
      </div>
    );
  }

  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 p-4 space-y-2">
      <h3 className="text-lg font-semibold text-white">Escalation Rules</h3>
      <div className="text-xs text-gray-400">Updated: {formatTime(rules.updatedAt)}</div>
      <div className="text-sm text-gray-200 space-y-1">
        <div>Confidence Below: {rules.thresholds?.confidenceBelow ?? '—'}</div>
        <div>Attempts: {rules.thresholds?.attempts ?? '—'}</div>
        <div>Time Spent (sec): {rules.thresholds?.timeSpentSec ?? '—'}</div>
        <div>Channels: {rules.channels?.join(', ') || '—'}</div>
      </div>
      {rules.notes && <div className="text-xs text-gray-300">{rules.notes}</div>}
    </div>
  );
}

function formatTime(value?: string): string {
  if (!value) return 'unknown';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}
