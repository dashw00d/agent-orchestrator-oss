import { useEffect, useState, useMemo, useRef } from 'react';
import type { Task, ProgressEntry, TurnLogEntry } from '../types/state';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  tasks: Task[];
  progress: ProgressEntry[];
  turnLog: TurnLogEntry[];
  onNavigate: (target: string) => void;
  onAction: (action: string) => void;
}

interface CommandItem {
  id: string;
  type: 'task' | 'activity' | 'turn' | 'action';
  label: string;
  description?: string;
  keywords?: string[];
}

export function CommandPalette({
  isOpen,
  onClose,
  tasks,
  progress,
  turnLog,
  onNavigate,
  onAction
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Build command items
  const commands = useMemo<CommandItem[]>(() => {
    const items: CommandItem[] = [];

    // Quick actions
    items.push(
      { id: 'action:refresh', type: 'action', label: 'Refresh Dashboard', description: 'Reload all state files', keywords: ['reload', 'update'] },
      { id: 'action:theme', type: 'action', label: 'Toggle Theme', description: 'Switch between light and dark mode', keywords: ['dark', 'light', 'mode'] }
    );

    // Tasks
    tasks.forEach(task => {
      items.push({
        id: `task:${task.title}`,
        type: 'task',
        label: task.title,
        description: `${task.complexity} · ${task.phase}`,
        keywords: [task.complexity, task.phase, task.status, task.description]
      });
    });

    // Activity entries
    progress.slice(0, 20).forEach(entry => {
      items.push({
        id: `activity:${entry.turnNumber}`,
        type: 'activity',
        label: `Turn ${entry.turnNumber}: ${entry.action}`,
        description: entry.role,
        keywords: [entry.role, entry.action, entry.outcome, ...(entry.task ? [entry.task] : [])]
      });
    });

    // Turn log entries
    turnLog.slice(0, 20).forEach(entry => {
      items.push({
        id: `turn:${entry.turn}`,
        type: 'turn',
        label: `Turn ${entry.turn}: ${entry.task || entry.outcome}`,
        description: `${entry.role} · ${entry.phase}`,
        keywords: [entry.role, entry.phase, entry.task || '', entry.outcome]
      });
    });

    return items;
  }, [tasks, progress, turnLog]);

  // Filter commands based on query
  const filteredCommands = useMemo(() => {
    if (!query.trim()) return commands;

    const lowerQuery = query.toLowerCase();
    return commands.filter(cmd => {
      const searchText = [
        cmd.label,
        cmd.description || '',
        ...(cmd.keywords || [])
      ].join(' ').toLowerCase();
      
      return searchText.includes(lowerQuery);
    });
  }, [commands, query]);

  // Reset selection when filtered results change
  useEffect(() => {
    setSelectedIndex(0);
  }, [filteredCommands]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => Math.min(prev + 1, filteredCommands.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleSelect(filteredCommands[selectedIndex]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedIndex, filteredCommands, onClose]);

  const handleSelect = (item: CommandItem) => {
    if (!item) return;

    if (item.type === 'action') {
      const action = item.id.replace('action:', '');
      onAction(action);
    } else {
      onNavigate(item.id);
    }

    onClose();
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Command Palette Modal */}
      <div 
        className="fixed top-[20%] left-1/2 -translate-x-1/2 w-full max-w-2xl z-50"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
      >
        <div className="bg-gray-900 border border-gray-700 rounded-lg shadow-2xl overflow-hidden">
          {/* Search Input */}
          <div className="border-b border-gray-700 p-4">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type to search tasks, activity, or actions..."
              className="w-full bg-transparent text-white placeholder-gray-400 outline-none text-lg"
              aria-label="Search commands"
            />
          </div>

          {/* Results */}
          <div className="max-h-96 overflow-y-auto">
            {filteredCommands.length === 0 ? (
              <div className="p-8 text-center text-gray-400">
                No results found for "{query}"
              </div>
            ) : (
              <div role="listbox" aria-label="Command results">
                {filteredCommands.map((item, idx) => (
                  <button
                    key={item.id}
                    onClick={() => handleSelect(item)}
                    className={`w-full text-left px-4 py-3 flex items-center gap-3 transition-colors ${
                      idx === selectedIndex 
                        ? 'bg-cyan-500/20 border-l-2 border-cyan-400' 
                        : 'border-l-2 border-transparent hover:bg-gray-800'
                    }`}
                    role="option"
                    aria-selected={idx === selectedIndex}
                  >
                    {/* Icon */}
                    <span className="text-2xl">
                      {item.type === 'action' && '⚡'}
                      {item.type === 'task' && '📋'}
                      {item.type === 'activity' && '📝'}
                      {item.type === 'turn' && '🔄'}
                    </span>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="text-white font-medium truncate">{item.label}</div>
                      {item.description && (
                        <div className="text-sm text-gray-400 truncate">{item.description}</div>
                      )}
                    </div>

                    {/* Type badge */}
                    <span className={`text-xs px-2 py-1 rounded ${
                      item.type === 'action' ? 'bg-purple-500/20 text-purple-300' :
                      item.type === 'task' ? 'bg-blue-500/20 text-blue-300' :
                      item.type === 'activity' ? 'bg-green-500/20 text-green-300' :
                      'bg-yellow-500/20 text-yellow-300'
                    }`}>
                      {item.type}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Footer hint */}
          <div className="border-t border-gray-700 px-4 py-2 bg-gray-800/50 text-xs text-gray-400 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <span><kbd className="bg-gray-700 px-1.5 py-0.5 rounded">↑↓</kbd> Navigate</span>
              <span><kbd className="bg-gray-700 px-1.5 py-0.5 rounded">Enter</kbd> Select</span>
              <span><kbd className="bg-gray-700 px-1.5 py-0.5 rounded">Esc</kbd> Close</span>
            </div>
            <div>{filteredCommands.length} results</div>
          </div>
        </div>
      </div>
    </>
  );
}
