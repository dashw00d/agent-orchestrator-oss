import { memo } from 'react';
import { useFocusTrap } from '../hooks/useFocusTrap';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HelpModal = memo(function HelpModal({ isOpen, onClose }: HelpModalProps) {
  const dialogRef = useFocusTrap<HTMLDivElement>({ 
    isActive: isOpen, 
    onEscape: onClose 
  });

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="bg-gray-800 border border-gray-700 rounded-lg shadow-2xl max-w-3xl max-h-[90vh] overflow-y-auto p-6 m-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex justify-between items-start mb-6">
          <h2 id="help-modal-title" className="text-2xl font-bold text-white">
            📚 Dashboard Help
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-400 rounded p-1"
            aria-label="Close help modal"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="space-y-6 text-gray-300">
          {/* Overview */}
          <section>
            <h3 className="text-lg font-semibold text-cyan-400 mb-2">What is This?</h3>
            <p>
              This dashboard monitors an autonomous agent building itself. It reads markdown files
              that the agent updates during its work, giving you a real-time view of progress, tasks,
              and build history.
            </p>
          </section>

          {/* Dashboard Sections */}
          <section>
            <h3 className="text-lg font-semibold text-cyan-400 mb-3">Dashboard Sections</h3>
            <div className="space-y-3">
              <div>
                <h4 className="font-medium text-white">Task Board (Top Left)</h4>
                <p className="text-sm">
                  Shows all tasks in three columns: Queue (waiting to start), In Progress (currently
                  being worked on), and Completed. Each task has a complexity badge (S/M/L) and phase
                  tag. Click "Show Acceptance" to see what "done" means for each task.
                </p>
              </div>
              <div>
                <h4 className="font-medium text-white">Activity Feed / Turn Log (Bottom Left, Tabbed)</h4>
                <p className="text-sm">
                  <strong>Activity Feed:</strong> Shows what happened in each build turn (action,
                  outcome, deliverables, next steps). Use filters and search to find specific entries.
                  <br />
                  <strong>Turn Log:</strong> Structured metadata for each turn including model used,
                  token count, cost, lines changed, and artifacts created.
                </p>
              </div>
              <div>
                <h4 className="font-medium text-white">Autonomy (Tabbed)</h4>
                <p className="text-sm">
                  Shows workspace-sourced checkpoints, blockers, confidence trends, and learning
                  patterns. Use this to inspect autonomous progress and issue overrides.
                </p>
              </div>
              <div>
                <h4 className="font-medium text-white">Agent Status (Top Right)</h4>
                <p className="text-sm">
                  Displays current phase and role, phase progress timeline (✓ for complete, → for
                  current), build statistics (turns/tasks completed, lines of code, costs), and summary
                  of the last turn.
                </p>
              </div>
              <div>
                <h4 className="font-medium text-white">Cron Job Status (Bottom Right)</h4>
                <p className="text-sm">
                  Shows active scheduled jobs that trigger autonomous builds. Displays schedule,
                  last/next run times, and job configuration. Empty if no cron jobs configured.
                </p>
              </div>
            </div>
          </section>

          {/* Features */}
          <section>
            <h3 className="text-lg font-semibold text-cyan-400 mb-3">Key Features</h3>
            <ul className="space-y-2 list-disc list-inside">
              <li>
                <strong>Auto-Refresh:</strong> Dashboard updates every 10 seconds. See countdown in
                header, or click refresh button to update immediately.
              </li>
              <li>
                <strong>Blocker Alerts:</strong> Yellow warning banner appears when agent is stuck and
                needs human input. Click to expand details.
              </li>
              <li>
                <strong>Filtering:</strong> Activity Feed and Turn Log both support role filtering
                (planner/task_creator/implementer/reviewer/human). Turn Log also has phase filtering.
              </li>
              <li>
                <strong>Search:</strong> Activity Feed has text search with highlighting. Find specific
                keywords across all entry fields.
              </li>
              <li>
                <strong>Tabs:</strong> Switch between Activity Feed and Turn Log views in the left panel.
              </li>
              <li>
                <strong>Expandable Details:</strong> Many components have collapsible sections (task
                acceptance criteria, turn artifacts, cron job details). Click to expand/collapse.
              </li>
            </ul>
          </section>

          {/* Keyboard Shortcuts */}
          <section>
            <h3 className="text-lg font-semibold text-cyan-400 mb-3">⌨️ Keyboard Shortcuts</h3>
            <div className="bg-gray-900 rounded p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-400">Navigate UI:</span>
                <kbd className="px-2 py-1 bg-gray-700 rounded text-white">Tab</kbd>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Activate buttons/links:</span>
                <kbd className="px-2 py-1 bg-gray-700 rounded text-white">Enter</kbd>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Toggle expandable sections:</span>
                <kbd className="px-2 py-1 bg-gray-700 rounded text-white">Space</kbd>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Skip to main content:</span>
                <span className="text-cyan-400">Focus on page, then Tab</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Close this modal:</span>
                <kbd className="px-2 py-1 bg-gray-700 rounded text-white">Esc</kbd>
              </div>
            </div>
          </section>

          {/* Troubleshooting */}
          <section>
            <h3 className="text-lg font-semibold text-cyan-400 mb-3">💡 Troubleshooting</h3>
            <ul className="space-y-2 list-disc list-inside text-sm">
              <li>
                <strong>Dashboard won't load:</strong> Ensure state files exist in the workspace root
                (STATE.md, PROGRESS.md, BLOCKERS.md, meta/turn-log.jsonl, plus JSON tasks in workspace/tasks).
              </li>
              <li>
                <strong>Auto-refresh not working:</strong> Check browser console for errors. Manual
                refresh button can force an update.
              </li>
              <li>
                <strong>Empty components:</strong> Normal if no data exists yet (empty task queue,
                no cron jobs configured, etc.).
              </li>
              <li>
                <strong>Performance issues:</strong> If turn log has 100+ entries, consider archiving
                old entries to a separate file.
              </li>
            </ul>
          </section>

          {/* Footer */}
          <section className="border-t border-gray-700 pt-4">
            <p className="text-sm text-gray-400">
              Use the Workspace Browser to inspect state files and JSON task data if something looks off.
            </p>
          </section>
        </div>

        {/* Close Button */}
        <div className="mt-6 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-400"
            aria-label="Close help modal"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
});
