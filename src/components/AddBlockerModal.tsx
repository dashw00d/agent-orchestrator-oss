import { useState } from 'react';
import type { BlockerSeverity } from '../types/autonomy';

/**
 * Props for the AddBlockerModal component
 */
interface AddBlockerModalProps {
  /** Whether the modal is visible */
  isOpen: boolean;
  /** Callback to close the modal */
  onClose: () => void;
  /** Callback with blocker data when user clicks Save */
  onCreate: (values: { title: string; description: string; severity: BlockerSeverity; taskId?: string }) => void;
}

/**
 * AddBlockerModal Component
 * 
 * Modal dialog for creating blockers that pause autonomous agent work.
 * 
 * Features:
 * - Form fields: title (required), description (required)
 * - Auto-generates ISO timestamp for blocker creation time
 * - Warning banner explaining blockers pause autonomous work
 * - Writes JSON blocker files via workspace API
 * - Validation (both title and description required)
 * - Auto-reset form after generation
 * - Responsive design with max height and scroll
 * 
 * Important: Blockers pause all autonomous work until resolved by human.
 * 
 * @param isOpen - Controls modal visibility
 * @param onClose - Called when user clicks close or backdrop
 * @param onCreate - Called with blocker data when Save clicked
 * @returns A modal dialog for blocker creation or null when closed
 * 
 * @example
 * ```tsx
 * <AddBlockerModal
 *   isOpen={showModal}
 *   onClose={() => setShowModal(false)}
 *   onGenerate={(md) => handleMarkdownOutput(md)}
 * />
 * ```
 */
export function AddBlockerModal({ isOpen, onClose, onCreate }: AddBlockerModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<BlockerSeverity>('medium');
  const [taskId, setTaskId] = useState('');

  const handleCreate = () => {
    if (!title.trim() || !description.trim()) {
      alert('Blocker title and description are required');
      return;
    }

    onCreate({
      title: title.trim(),
      description: description.trim(),
      severity,
      taskId: taskId.trim() ? taskId.trim() : undefined,
    });
    
    // Reset form
    setTitle('');
    setDescription('');
    setSeverity('medium');
    setTaskId('');
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-gray-800 rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-gray-700"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-700">
          <div>
            <h2 className="text-2xl font-bold text-white">Add Blocker</h2>
            <p className="text-sm text-gray-400 mt-1">Requires human input before continuing.</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors"
            title="Close"
          >
            <span className="text-2xl">×</span>
          </button>
        </div>

        {/* Form */}
        <div className="p-6 space-y-4">
          {/* Title */}
          <div>
            <label htmlFor="blocker-title" className="block text-sm font-medium text-gray-300 mb-2">
              Blocker Title *
            </label>
            <input
              id="blocker-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Need clarification on API endpoint"
              className="w-full px-4 py-2 bg-gray-900 border border-gray-700 rounded text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-500"
            />
          </div>

          {/* Description */}
          <div>
            <label htmlFor="blocker-description" className="block text-sm font-medium text-gray-300 mb-2">
              Description *
            </label>
            <textarea
              id="blocker-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What decision or input is needed? Be specific."
              rows={5}
              className="w-full px-4 py-2 bg-gray-900 border border-gray-700 rounded text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-500"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="blocker-severity" className="block text-sm font-medium text-gray-300 mb-2">
                Severity
              </label>
              <select
                id="blocker-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as BlockerSeverity)}
                className="w-full px-4 py-2 bg-gray-900 border border-gray-700 rounded text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div>
              <label htmlFor="blocker-task" className="block text-sm font-medium text-gray-300 mb-2">
                Task ID (optional)
              </label>
              <input
                id="blocker-task"
                type="text"
                value={taskId}
                onChange={(e) => setTaskId(e.target.value)}
                placeholder="task-123"
                className="w-full px-4 py-2 bg-gray-900 border border-gray-700 rounded text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-500"
              />
            </div>
          </div>

          <div className="text-xs text-gray-400">* Both fields are required</div>

          {/* Warning */}
          <div className="flex items-start gap-2 p-3 bg-yellow-900 border border-yellow-700 rounded">
            <span className="text-yellow-400 text-lg">⚠️</span>
            <div className="text-sm text-yellow-200">
              Only add blockers when you need human input/decision. Blockers pause autonomous work until a human resolves it.
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 p-6 border-t border-gray-700">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-700 text-white rounded hover:bg-gray-600 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={!title.trim() || !description.trim()}
            className="px-4 py-2 bg-yellow-600 text-white rounded hover:bg-yellow-700 transition-colors disabled:bg-gray-600 disabled:cursor-not-allowed"
          >
            Create Blocker
          </button>
        </div>
      </div>
    </div>
  );
}
