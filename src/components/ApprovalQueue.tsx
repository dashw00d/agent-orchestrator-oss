import { useState } from 'react';
import type { Task } from '../types/state';

interface ApprovalQueueProps {
  tasks: Task[];
  onApprove: (taskId: string) => void;
  onRequestChanges: (taskId: string, note: string) => void;
}

export function ApprovalQueue({ tasks, onApprove, onRequestChanges }: ApprovalQueueProps) {
  const reviewTasks = tasks.filter((task) => task.status === 'review');
  const [notes, setNotes] = useState<Record<string, string>>({});

  if (reviewTasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <span className="text-3xl mb-3 opacity-40">✅</span>
        <div className="text-sm font-medium text-gray-400">Queue is clear</div>
        <div className="text-xs text-gray-500 mt-1">Tasks awaiting review will appear here</div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {reviewTasks.map((task) => (
        <div key={task.id} className="bg-gray-900/60 border border-gray-700 rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-white">{task.title}</div>
              <div className="text-xs text-gray-500">#{task.id}</div>
            </div>
            {typeof task.confidence === 'number' && (
              <span className="text-xs px-2 py-0.5 rounded bg-amber-700/70 text-white">
                Confidence {task.confidence.toFixed(2)}
              </span>
            )}
          </div>
          {task.result?.summary && (
            <div className="text-xs text-gray-200 bg-gray-800/60 rounded p-2">
              {task.result.summary}
            </div>
          )}
          <textarea
            value={notes[task.id] || ''}
            onChange={(event) => setNotes((prev) => ({ ...prev, [task.id]: event.target.value }))}
            placeholder="Add review feedback (optional)..."
            className="w-full min-h-[70px] bg-gray-800 border border-gray-700 rounded p-2 text-xs text-gray-100"
          />
          <div className="flex gap-2">
            <button
              onClick={() => onApprove(task.id)}
              className="px-3 py-1.5 rounded bg-emerald-600 text-white text-xs hover:bg-emerald-500"
            >
              Approve
            </button>
            <button
              onClick={() => onRequestChanges(task.id, notes[task.id] || '')}
              className="px-3 py-1.5 rounded bg-amber-600 text-white text-xs hover:bg-amber-500"
            >
              Request Changes
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
