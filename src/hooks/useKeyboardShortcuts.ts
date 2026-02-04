/**
 * Custom hook for keyboard shortcuts
 * Provides convenient keyboard navigation and actions for the dashboard
 */

import { useEffect } from 'react';

export type KeyboardAction =
  | 'switchToTasks'
  | 'switchToOps'
  | 'switchToAutonomy'
  | 'refresh'
  | 'toggleHelp'
  | 'focusSearch';

interface KeyboardShortcut {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  action: KeyboardAction;
  description: string;
}

// Define keyboard shortcuts
export const shortcuts: KeyboardShortcut[] = [
  { key: '1', action: 'switchToTasks', description: 'Switch to Tasks' },
  { key: '2', action: 'switchToOps', description: 'Switch to Ops Stream' },
  { key: '3', action: 'switchToAutonomy', description: 'Switch to Autonomy' },
  { key: 'r', action: 'refresh', description: 'Refresh dashboard' },
  { key: '/', ctrl: true, action: 'focusSearch', description: 'Focus search (Ctrl+/)' },
  { key: '?', shift: true, action: 'toggleHelp', description: 'Show keyboard shortcuts (Shift+?)' },
];

interface UseKeyboardShortcutsProps {
  onAction: (action: KeyboardAction) => void;
  enabled?: boolean;
}

export const useKeyboardShortcuts = ({ onAction, enabled = true }: UseKeyboardShortcutsProps) => {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      // Don't trigger shortcuts when typing in input fields
      const target = event.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
        // Exception: Ctrl+/ should work even in input fields
        if (!(event.ctrlKey && event.key === '/')) {
          return;
        }
      }

      // Find matching shortcut
      const shortcut = shortcuts.find(s => {
        const keyMatches = s.key === event.key;
        const ctrlMatches = s.ctrl ? event.ctrlKey : !event.ctrlKey;
        const shiftMatches = s.shift ? event.shiftKey : !event.shiftKey;
        const altMatches = s.alt ? event.altKey : !event.altKey;
        return keyMatches && ctrlMatches && shiftMatches && altMatches;
      });

      if (shortcut) {
        event.preventDefault();
        onAction(shortcut.action);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onAction, enabled]);
};
