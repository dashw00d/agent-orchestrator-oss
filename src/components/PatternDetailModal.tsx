import type { PatternDocument } from '../types/autonomy';

interface PatternDetailModalProps {
  pattern: PatternDocument | null;
  isOpen: boolean;
  onClose: () => void;
}

export function PatternDetailModal({ pattern, isOpen, onClose }: PatternDetailModalProps) {
  if (!isOpen || !pattern) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-gray-800 rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto border border-gray-700"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between p-6 border-b border-gray-700">
          <div>
            <h2 className="text-2xl font-bold text-white">{pattern.id}</h2>
            <div className="text-xs text-gray-400 mt-1">Category: {pattern.category}</div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
            <span className="text-2xl">×</span>
          </button>
        </div>

        <div className="p-6 space-y-5">
          <section>
            <h3 className="text-lg font-semibold text-white mb-2">Problem</h3>
            <p className="text-sm text-gray-200">{pattern.problem}</p>
          </section>

          {pattern.solution && (
            <section>
              <h3 className="text-lg font-semibold text-white mb-2">Solution</h3>
              <pre className="bg-gray-900 border border-gray-700 rounded-lg p-4 text-xs text-gray-200 whitespace-pre-wrap">
                {JSON.stringify(pattern.solution, null, 2)}
              </pre>
            </section>
          )}

          {pattern.outcome && (
            <section>
              <h3 className="text-lg font-semibold text-white mb-2">Outcome</h3>
              <pre className="bg-gray-900 border border-gray-700 rounded-lg p-4 text-xs text-gray-200 whitespace-pre-wrap">
                {JSON.stringify(pattern.outcome, null, 2)}
              </pre>
            </section>
          )}

          {pattern.metadata && (
            <section>
              <h3 className="text-lg font-semibold text-white mb-2">Metadata</h3>
              <pre className="bg-gray-900 border border-gray-700 rounded-lg p-4 text-xs text-gray-200 whitespace-pre-wrap">
                {JSON.stringify(pattern.metadata, null, 2)}
              </pre>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
