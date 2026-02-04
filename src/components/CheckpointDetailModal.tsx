import { useState } from 'react';
import type { Checkpoint, OverrideDirective } from '../types/autonomy';

interface CheckpointDetailModalProps {
  checkpoint: Checkpoint | null;
  isOpen: boolean;
  onClose: () => void;
  onWriteOverride: (directive: OverrideDirective) => void;
}

export function CheckpointDetailModal({
  checkpoint,
  isOpen,
  onClose,
  onWriteOverride,
}: CheckpointDetailModalProps) {
  const [action, setAction] = useState<'redirect' | 'provide_hint' | 'adjust_confidence' | null>(null);
  const [text, setText] = useState('');
  const [confidenceDelta, setConfidenceDelta] = useState(0);

  if (!isOpen || !checkpoint) return null;

  const handleSubmit = () => {
    if (!action) return;
    const base: OverrideDirective = {
      taskId: checkpoint.taskId,
      action,
      createdBy: 'human',
      createdAt: new Date().toISOString(),
    };

    if (action === 'redirect') {
      onWriteOverride({ ...base, newApproach: text });
    } else if (action === 'provide_hint') {
      onWriteOverride({ ...base, hint: text });
    } else if (action === 'adjust_confidence') {
      onWriteOverride({ ...base, confidenceAdjustment: confidenceDelta });
    }

    setAction(null);
    setText('');
    setConfidenceDelta(0);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-gray-800 rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto border border-gray-700"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between p-6 border-b border-gray-700">
          <div>
            <h2 className="text-2xl font-bold text-white">{checkpoint.taskId}</h2>
            <div className="text-xs text-gray-400 mt-1">
              Status: {checkpoint.status} · Confidence: {checkpoint.confidence}%
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
            <span className="text-2xl">×</span>
          </button>
        </div>

        <div className="p-6 space-y-6">
          <section>
            <h3 className="text-lg font-semibold text-white mb-2">Current Step</h3>
            <div className="bg-gray-900 rounded-lg border border-gray-700 p-4 text-sm text-gray-200">
              <div className="font-medium">{checkpoint.currentStep.description}</div>
              <div className="text-xs text-gray-400 mt-1">
                Started: {checkpoint.currentStep.startedAt || 'unknown'}
              </div>
              {checkpoint.currentStep.riskFlags && checkpoint.currentStep.riskFlags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {checkpoint.currentStep.riskFlags.map(flag => (
                    <span key={flag} className="px-2 py-0.5 bg-yellow-900/30 text-yellow-300 text-xs rounded">
                      {flag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section>
            <h3 className="text-lg font-semibold text-white mb-2">Completed Steps</h3>
            <div className="space-y-2">
              {checkpoint.stepsCompleted.length === 0 && (
                <div className="text-sm text-gray-400">No steps completed yet.</div>
              )}
              {checkpoint.stepsCompleted.map(step => (
                <div key={`${checkpoint.taskId}-${step.step}`} className="bg-gray-900 border border-gray-700 rounded-lg p-3 text-sm">
                  <div className="text-gray-200 font-medium">Step {step.step}: {step.description}</div>
                  <div className="text-xs text-gray-400">
                    Completed: {step.completedAt || 'unknown'} · Confidence: {step.confidence ?? checkpoint.confidence}%
                  </div>
                  {step.artifacts && step.artifacts.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {step.artifacts.map(artifact => (
                        <span key={artifact} className="px-2 py-0.5 bg-gray-800 text-gray-300 text-xs rounded">
                          {artifact}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {checkpoint.recoveryHints && checkpoint.recoveryHints.length > 0 && (
            <section>
              <h3 className="text-lg font-semibold text-white mb-2">Recovery Hints</h3>
              <ul className="list-disc list-inside text-sm text-gray-300 space-y-1">
                {checkpoint.recoveryHints.map((hint, index) => (
                  <li key={`${checkpoint.taskId}-hint-${index}`}>{hint}</li>
                ))}
              </ul>
            </section>
          )}

          <section className="border-t border-gray-700 pt-4 space-y-3">
            <h3 className="text-lg font-semibold text-white">Human Override</h3>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => onWriteOverride({
                  taskId: checkpoint.taskId,
                  action: 'approve',
                  createdBy: 'human',
                  createdAt: new Date().toISOString(),
                })}
                className="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded"
              >
                Approve & Continue
              </button>
              <button
                onClick={() => setAction('redirect')}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded"
              >
                Redirect
              </button>
              <button
                onClick={() => setAction('provide_hint')}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded"
              >
                Provide Hint
              </button>
              <button
                onClick={() => setAction('adjust_confidence')}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded"
              >
                Adjust Confidence
              </button>
              <button
                onClick={() => onWriteOverride({
                  taskId: checkpoint.taskId,
                  action: 'abort',
                  reason: 'Human abort',
                  createdBy: 'human',
                  createdAt: new Date().toISOString(),
                })}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded"
              >
                Abort Task
              </button>
            </div>

            {action && (
              <div className="space-y-2">
                {action === 'adjust_confidence' ? (
                  <div className="flex items-center gap-3 text-sm text-gray-300">
                    <label htmlFor="confidence-delta">Adjust by</label>
                    <input
                      id="confidence-delta"
                      type="number"
                      value={confidenceDelta}
                      onChange={(event) => setConfidenceDelta(Number(event.target.value))}
                      className="w-24 px-2 py-1 bg-gray-900 border border-gray-700 rounded text-white"
                    />
                  </div>
                ) : (
                  <textarea
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    rows={4}
                    className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white text-sm"
                    placeholder={action === 'redirect' ? 'Describe the new approach...' : 'Provide a hint...'}
                  />
                )}
                <div className="flex gap-2">
                  <button onClick={handleSubmit} className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded">
                    Submit Override
                  </button>
                  <button
                    onClick={() => {
                      setAction(null);
                      setText('');
                      setConfidenceDelta(0);
                    }}
                    className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
