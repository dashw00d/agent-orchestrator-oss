/**
 * Keyboard shortcuts help modal
 * Displays available keyboard shortcuts in an overlay with organized sections
 */

import { shortcuts } from '../hooks/useKeyboardShortcuts';

interface KeyboardShortcutsHelpProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ShortcutSection {
  title: string;
  shortcuts: typeof shortcuts;
}

export const KeyboardShortcutsHelp = ({ isOpen, onClose }: KeyboardShortcutsHelpProps) => {
  if (!isOpen) return null;

  // Handle click outside to close
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  // Handle Escape key
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    }
  };

  const formatShortcut = (shortcut: typeof shortcuts[0]) => {
    const parts: string[] = [];
    if (shortcut.ctrl) parts.push('Ctrl');
    if (shortcut.shift) parts.push('Shift');
    if (shortcut.alt) parts.push('Alt');
    parts.push(shortcut.key === ' ' ? 'Space' : shortcut.key.toUpperCase());
    return parts.join(' + ');
  };

  // Group shortcuts by category
  const sections: ShortcutSection[] = [
    {
      title: 'Navigation',
      shortcuts: shortcuts.filter(s =>
        s.action.startsWith('switchTo') || s.action === 'focusSearch'
      ),
    },
    {
      title: 'Actions',
      shortcuts: shortcuts.filter(s =>
        s.action === 'refresh' || s.action === 'toggleHelp'
      ),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
      onClick={handleBackdropClick}
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
    >
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg border border-gray-700 bg-gray-900 shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 bg-gray-900 border-b border-gray-700 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 id="shortcuts-title" className="text-xl font-bold text-white">
              ⌨️ Keyboard Shortcuts
            </h2>
            <p className="text-sm text-gray-400 mt-1">
              Master the dashboard with these shortcuts
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors p-2 hover:bg-gray-800 rounded focus:outline-none focus:ring-2 focus:ring-cyan-400"
            aria-label="Close modal"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {sections.map((section, idx) => (
            <div key={idx}>
              <h3 className="text-lg font-semibold text-cyan-400 mb-3">{section.title}</h3>
              <div className="space-y-2">
                {section.shortcuts.map((shortcut, sIdx) => (
                  <div
                    key={sIdx}
                    className="flex items-center justify-between py-2 px-3 rounded bg-gray-800/50 hover:bg-gray-800 transition-colors"
                  >
                    <span className="text-gray-300">{shortcut.description}</span>
                    <kbd className="px-3 py-1 text-sm font-semibold text-gray-100 bg-gray-700 border border-gray-600 rounded shadow font-mono">
                      {formatShortcut(shortcut)}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Additional shortcuts note */}
          <div className="border-t border-gray-700 pt-4">
            <h3 className="text-lg font-semibold text-cyan-400 mb-3">Other Features</h3>
            <div className="space-y-2 text-sm text-gray-300">
              <div className="py-2 px-3 rounded bg-gray-800/50">
                <span className="block mb-1">Global features available from header buttons:</span>
                <ul className="list-disc list-inside space-y-1 text-gray-400 ml-2">
                  <li>Command Palette (⌘ icon) - Quick actions</li>
                  <li>Global Search (🔍 icon) - Search across all data</li>
                  <li>Settings (⚙️ icon) - Customize dashboard</li>
                  <li>Export (📥 icon) - Download data in various formats</li>
                  <li>Theme Toggle - Switch between dark/light themes</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Tips Section */}
          <div className="p-4 bg-blue-900/20 border border-blue-700/50 rounded">
            <h4 className="text-sm font-semibold text-blue-400 mb-2">💡 Pro Tips</h4>
            <ul className="text-sm text-gray-300 space-y-1">
              <li>• Use <kbd className="px-1 py-0.5 text-xs bg-gray-700 rounded font-mono">Tab</kbd> to navigate without a mouse</li>
              <li>• Press <kbd className="px-1 py-0.5 text-xs bg-gray-700 rounded font-mono">Shift</kbd> + <kbd className="px-1 py-0.5 text-xs bg-gray-700 rounded font-mono">?</kbd> anytime to see this help</li>
              <li>• Number keys (1-5) switch between main tabs instantly</li>
              <li>• Most header buttons have keyboard shortcuts too</li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-gray-900 border-t border-gray-700 px-6 py-4 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500"
          >
            Got it!
          </button>
        </div>
      </div>
    </div>
  );
};
