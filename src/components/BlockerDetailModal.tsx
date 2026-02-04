import type { Blocker } from '../types/autonomy';

interface BlockerDetailModalProps {
  blocker: Blocker | null;
  isOpen: boolean;
  onClose: () => void;
}

export function BlockerDetailModal({ blocker, isOpen, onClose }: BlockerDetailModalProps) {
  if (!isOpen || !blocker) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-gray-800 rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto border border-gray-700"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between p-6 border-b border-gray-700">
          <div>
            <h2 className="text-2xl font-bold text-white">{blocker.taskId}</h2>
            <div className="text-xs text-gray-400 mt-1">
              Status: {blocker.status} · Severity: {blocker.severity}
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
            <span className="text-2xl">×</span>
          </button>
        </div>

        <div className="p-6 space-y-6">
          <section>
            <h3 className="text-lg font-semibold text-white mb-2">Context</h3>
            <div className="bg-gray-900 border border-gray-700 rounded-lg p-4 text-sm text-gray-200 space-y-1">
              <div>Step: {blocker.context.currentStep}</div>
              <div>Error: {blocker.context.error}</div>
              <div>Attempts: {blocker.context.attempts}</div>
              <div>Time Spent: {Math.round(blocker.context.timeSpent / 60)}m</div>
              <div>Confidence: {blocker.context.confidence}%</div>
            </div>
          </section>

          {blocker.analysis && (
            <section>
              <h3 className="text-lg font-semibold text-white mb-2">Analysis</h3>
              <div className="bg-gray-900 border border-gray-700 rounded-lg p-4 text-sm text-gray-200 space-y-2">
                {blocker.analysis.rootCause && (
                  <div>Root Cause: {blocker.analysis.rootCause}</div>
                )}
                {blocker.analysis.triedSolutions && blocker.analysis.triedSolutions.length > 0 && (
                  <div>
                    <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Tried</div>
                    <ul className="list-disc list-inside space-y-1">
                      {blocker.analysis.triedSolutions.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {blocker.analysis.proposedNext && blocker.analysis.proposedNext.length > 0 && (
                  <div>
                    <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Proposed Next</div>
                    <ul className="list-disc list-inside space-y-1">
                      {blocker.analysis.proposedNext.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>
          )}

          {blocker.escalation && (
            <section>
              <h3 className="text-lg font-semibold text-white mb-2">Escalation</h3>
              <div className="bg-gray-900 border border-gray-700 rounded-lg p-4 text-sm text-gray-200 space-y-1">
                <div>Auto Escalated: {blocker.escalation.autoEscalated ? 'Yes' : 'No'}</div>
                {blocker.escalation.reason && <div>Reason: {blocker.escalation.reason}</div>}
                {blocker.escalation.notifiedAt && <div>Notified: {blocker.escalation.notifiedAt}</div>}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
