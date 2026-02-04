import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Checkpoint } from '../types/autonomy';

interface CheckpointsPanelProps {
  checkpoints: Checkpoint[];
  onSelect: (checkpoint: Checkpoint) => void;
}

export function CheckpointsPanel({ checkpoints, onSelect }: CheckpointsPanelProps) {
  const [showAll, setShowAll] = useState(false);
  const inProgress = checkpoints.filter(cp => cp.status === 'in_progress');
  const blocked = checkpoints.filter(cp => cp.status === 'blocked');
  const completed = checkpoints.filter(cp => cp.status === 'completed');
  const maxItems = 6;

  if (checkpoints.length === 0) {
    return (
      <div className="bg-gray-800 rounded-lg border border-gray-700 p-4">
        <h3 className="text-lg font-semibold text-white mb-2">Checkpoints</h3>
        <p className="text-sm text-gray-400">No checkpoint files detected yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Section title={`In Progress (${inProgress.length})`}>
        {inProgress.length === 0 ? (
          <EmptyRow label="No active checkpoints." />
        ) : (
          inProgress.slice(0, showAll ? inProgress.length : maxItems)
            .map(cp => <CheckpointCard key={cp.taskId} checkpoint={cp} onClick={() => onSelect(cp)} />)
        )}
      </Section>

      <Section title={`Blocked (${blocked.length})`}>
        {blocked.length === 0 ? (
          <EmptyRow label="No blocked checkpoints." />
        ) : (
          blocked.slice(0, showAll ? blocked.length : maxItems)
            .map(cp => <CheckpointCard key={cp.taskId} checkpoint={cp} onClick={() => onSelect(cp)} />)
        )}
      </Section>

      <Section title={`Completed (${completed.length})`}>
        {completed.length === 0 ? (
          <EmptyRow label="No completed checkpoints yet." />
        ) : (
          completed.slice(0, showAll ? completed.length : maxItems)
            .map(cp => <CheckpointCard key={cp.taskId} checkpoint={cp} onClick={() => onSelect(cp)} compact />)
        )}
      </Section>

      {checkpoints.length > maxItems && (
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

function CheckpointCard({
  checkpoint,
  compact,
  onClick,
}: {
  checkpoint: Checkpoint;
  compact?: boolean;
  onClick: () => void;
}) {
  const total = checkpoint.metadata.totalSteps || 1;
  const completed = checkpoint.stepsCompleted.length;
  const progress = Math.min(100, Math.round((completed / total) * 100));
  const confidence = checkpoint.confidence ?? 0;

  return (
    <button
      onClick={onClick}
      className="w-full text-left bg-gray-900 rounded-lg border border-gray-700 p-3 hover:bg-gray-850 transition-colors"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-white font-medium">{checkpoint.taskId}</div>
          <div className="text-xs text-gray-400">
            Updated {formatTimeAgo(checkpoint.metadata.lastUpdated)}
          </div>
        </div>
        <span className={`text-xs font-semibold ${confidenceColor(confidence)}`}>
          {confidence}% confidence
        </span>
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
          <span>Step {Math.min(completed + 1, total)} of {total}</span>
          <span>{completed} done</span>
        </div>
        <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
          <div className="h-full bg-cyan-500" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {!compact && checkpoint.currentStep?.description && (
        <div className="mt-3 text-sm text-gray-300">
          Current: {checkpoint.currentStep.description}
        </div>
      )}
    </button>
  );
}

function confidenceColor(value: number) {
  if (value >= 90) return 'text-green-400';
  if (value >= 70) return 'text-yellow-400';
  if (value >= 50) return 'text-orange-400';
  return 'text-red-400';
}

function formatTimeAgo(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'unknown';
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString();
}
