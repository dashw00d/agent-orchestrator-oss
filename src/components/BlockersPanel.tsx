import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Blocker } from '../types/autonomy';

interface BlockersPanelProps {
  blockers: Blocker[];
  onSelect: (blocker: Blocker) => void;
}

export function BlockersPanel({ blockers, onSelect }: BlockersPanelProps) {
  const [showAll, setShowAll] = useState(false);
  const active = blockers.filter(b => b.status === 'active' || b.status === 'escalated');
  const resolved = blockers.filter(b => b.status === 'resolved');
  const maxItems = 6;

  if (blockers.length === 0) {
    return (
      <div className="bg-gray-800 rounded-lg border border-gray-700 p-4">
        <h3 className="text-lg font-semibold text-white mb-2">Blockers</h3>
        <p className="text-sm text-gray-400">No autonomy blockers detected.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Section title={`Active (${active.length})`}>
        {active.length === 0 ? (
          <EmptyRow label="No active blockers." />
        ) : (
          active.slice(0, showAll ? active.length : maxItems).map(blocker => (
            <BlockerCard key={blocker.blockerId} blocker={blocker} onClick={() => onSelect(blocker)} />
          ))
        )}
      </Section>

      <Section title={`Resolved (${resolved.length})`}>
        {resolved.length === 0 ? (
          <EmptyRow label="No resolved blockers yet." />
        ) : (
          resolved.slice(0, showAll ? resolved.length : maxItems).map(blocker => (
            <BlockerCard key={blocker.blockerId} blocker={blocker} onClick={() => onSelect(blocker)} compact />
          ))
        )}
      </Section>

      {blockers.length > maxItems && (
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

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 p-4 space-y-3">
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      {children}
    </div>
  );
}

function EmptyRow({ label }: { label: string }) {
  return <div className="text-sm text-gray-400">{label}</div>;
}

function BlockerCard({
  blocker,
  compact,
  onClick,
}: {
  blocker: Blocker;
  compact?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left rounded-lg border p-3 transition-colors ${severityStyles(blocker.severity)}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-white font-medium">{blocker.taskId}</div>
          <div className="text-xs text-gray-300">{blocker.context.currentStep}</div>
        </div>
        <span className="text-xs uppercase tracking-wide text-gray-200">
          {blocker.severity}
        </span>
      </div>
      {!compact && (
        <div className="mt-3 text-xs text-gray-200 space-y-1">
          <div>Error: {truncate(blocker.context.error)}</div>
          <div>
            Attempts: {blocker.context.attempts} · Confidence: {blocker.context.confidence}%
          </div>
        </div>
      )}
    </button>
  );
}

function severityStyles(severity: Blocker['severity']): string {
  switch (severity) {
    case 'critical':
      return 'bg-red-900/40 border-red-700 hover:bg-red-900/60';
    case 'high':
      return 'bg-orange-900/40 border-orange-700 hover:bg-orange-900/60';
    case 'medium':
      return 'bg-yellow-900/30 border-yellow-700 hover:bg-yellow-900/50';
    default:
      return 'bg-gray-900 border-gray-700 hover:bg-gray-850';
  }
}

function truncate(value: string, max = 120): string {
  if (value.length <= max) return value;
  return `${value.slice(0, max)}…`;
}
