import { useState } from 'react';
import type { Checkpoint } from '../types/autonomy';

interface RoutingPanelProps {
  checkpoints: Checkpoint[];
}

export function RoutingPanel({ checkpoints }: RoutingPanelProps) {
  const [showAll, setShowAll] = useState(false);
  const handoffs = checkpoints
    .filter(cp => cp.nextStep?.assignedTo)
    .map(cp => ({
      taskId: cp.taskId,
      assignedTo: cp.nextStep?.assignedTo,
      description: cp.nextStep?.description,
      status: cp.status,
    }));

  if (handoffs.length === 0) {
    return (
      <div className="bg-gray-800 rounded-lg border border-gray-700 p-4">
        <h3 className="text-lg font-semibold text-white mb-2">Routing</h3>
        <p className="text-sm text-gray-400">No specialist handoffs queued.</p>
      </div>
    );
  }

  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 p-4 space-y-3">
      <h3 className="text-lg font-semibold text-white">Routing</h3>
      <div className="space-y-2">
        {handoffs.slice(0, showAll ? handoffs.length : 6).map(item => (
          <div key={item.taskId} className="bg-gray-900 border border-gray-700 rounded-lg p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-white font-medium">{item.taskId}</div>
                <div className="text-xs text-gray-400">{item.description}</div>
              </div>
              <span className="text-xs text-cyan-300">{item.assignedTo}</span>
            </div>
            <div className="mt-2 text-xs text-gray-400">Status: {item.status}</div>
          </div>
        ))}
      </div>

      {handoffs.length > 6 && (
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
