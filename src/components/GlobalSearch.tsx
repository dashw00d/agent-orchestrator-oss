import { useState, useEffect, useMemo, useRef } from 'react';
import type { Task, ProgressEntry, TurnLogEntry, Blocker } from '../types/state';

interface SearchResult {
  type: 'task' | 'progress' | 'turnLog' | 'blocker';
  item: Task | ProgressEntry | TurnLogEntry | Blocker;
  matches: string[];
  score: number;
}

interface GlobalSearchProps {
  tasks: Task[];
  progress: ProgressEntry[];
  turnLog: TurnLogEntry[];
  blockers: Blocker[];
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Fuzzy match score - higher is better
 */
function fuzzyMatch(text: string, query: string): { matched: boolean; score: number } {
  const normalizedText = text.toLowerCase();
  const normalizedQuery = query.toLowerCase();
  
  // Exact match - highest score
  if (normalizedText.includes(normalizedQuery)) {
    return { matched: true, score: 100 };
  }
  
  // Fuzzy match - check if all query chars appear in order
  let textIdx = 0;
  let queryIdx = 0;
  let matchedChars = 0;
  
  while (textIdx < normalizedText.length && queryIdx < normalizedQuery.length) {
    if (normalizedText[textIdx] === normalizedQuery[queryIdx]) {
      matchedChars++;
      queryIdx++;
    }
    textIdx++;
  }
  
  if (queryIdx === normalizedQuery.length) {
    // All query chars found - score based on density
    const density = matchedChars / text.length;
    return { matched: true, score: Math.floor(density * 80) };
  }
  
  return { matched: false, score: 0 };
}

/**
 * Search task for query
 */
function searchTask(task: Task, query: string): SearchResult | null {
  const matches: string[] = [];
  let totalScore = 0;
  
  // Search title
  const titleMatch = fuzzyMatch(task.title, query);
  if (titleMatch.matched) {
    matches.push(`Title: ${task.title}`);
    totalScore += titleMatch.score * 2; // Title is important
  }
  
  // Search description
  if (task.description) {
    const descMatch = fuzzyMatch(task.description, query);
    if (descMatch.matched) {
      matches.push(`Description: ${task.description.substring(0, 100)}...`);
      totalScore += descMatch.score;
    }
  }
  
  // Search acceptance
  if (task.acceptance) {
    const accMatch = fuzzyMatch(task.acceptance, query);
    if (accMatch.matched) {
      matches.push(`Acceptance: ${task.acceptance.substring(0, 100)}...`);
      totalScore += accMatch.score * 0.8;
    }
  }
  
  // Search phase
  const phaseMatch = fuzzyMatch(task.phase, query);
  if (phaseMatch.matched) {
    matches.push(`Phase: ${task.phase}`);
    totalScore += phaseMatch.score * 0.5;
  }
  
  if (matches.length === 0) return null;
  
  return { type: 'task', item: task, matches, score: totalScore };
}

/**
 * Search progress entry for query
 */
function searchProgress(entry: ProgressEntry, query: string): SearchResult | null {
  const matches: string[] = [];
  let totalScore = 0;
  
  // Search action
  if (entry.action) {
    const actionMatch = fuzzyMatch(entry.action, query);
    if (actionMatch.matched) {
      matches.push(`Action: ${entry.action}`);
      totalScore += actionMatch.score * 1.5;
    }
  }
  
  // Search outcome
  if (entry.outcome) {
    const outcomeMatch = fuzzyMatch(entry.outcome, query);
    if (outcomeMatch.matched) {
      matches.push(`Outcome: ${entry.outcome.substring(0, 100)}...`);
      totalScore += outcomeMatch.score;
    }
  }
  
  // Search deliverables
  if (entry.deliverables) {
    for (const deliverable of entry.deliverables) {
      const delMatch = fuzzyMatch(deliverable, query);
      if (delMatch.matched) {
        matches.push(`Deliverable: ${deliverable}`);
        totalScore += delMatch.score * 0.8;
      }
    }
  }
  
  // Search next
  if (entry.next) {
    const nextMatch = fuzzyMatch(entry.next, query);
    if (nextMatch.matched) {
      matches.push(`Next: ${entry.next}`);
      totalScore += nextMatch.score * 0.7;
    }
  }
  
  if (matches.length === 0) return null;
  
  return { type: 'progress', item: entry, matches, score: totalScore };
}

/**
 * Search turn log entry for query
 */
function searchTurnLog(entry: TurnLogEntry, query: string): SearchResult | null {
  const matches: string[] = [];
  let totalScore = 0;
  
  // Search task
  if (entry.task) {
    const taskMatch = fuzzyMatch(entry.task, query);
    if (taskMatch.matched) {
      matches.push(`Task: ${entry.task}`);
      totalScore += taskMatch.score * 1.5;
    }
  }
  
  // Search outcome
  if (entry.outcome) {
    const outcomeMatch = fuzzyMatch(entry.outcome, query);
    if (outcomeMatch.matched) {
      matches.push(`Outcome: ${entry.outcome.substring(0, 100)}...`);
      totalScore += outcomeMatch.score;
    }
  }
  
  // Search role
  const roleMatch = fuzzyMatch(entry.role, query);
  if (roleMatch.matched) {
    matches.push(`Role: ${entry.role}`);
    totalScore += roleMatch.score * 0.6;
  }
  
  // Search phase
  if (entry.phase) {
    const phaseMatch = fuzzyMatch(entry.phase, query);
    if (phaseMatch.matched) {
      matches.push(`Phase: ${entry.phase}`);
      totalScore += phaseMatch.score * 0.6;
    }
  }
  
  // Search deliverables
  if (entry.deliverables) {
    for (const deliverable of entry.deliverables) {
      const delMatch = fuzzyMatch(deliverable, query);
      if (delMatch.matched) {
        matches.push(`Deliverable: ${deliverable}`);
        totalScore += delMatch.score * 0.8;
      }
    }
  }
  
  if (matches.length === 0) return null;
  
  return { type: 'turnLog', item: entry, matches, score: totalScore };
}

/**
 * Search blocker for query
 */
function searchBlocker(blocker: Blocker, query: string): SearchResult | null {
  const matches: string[] = [];
  let totalScore = 0;
  
  // Search title
  const titleMatch = fuzzyMatch(blocker.title, query);
  if (titleMatch.matched) {
    matches.push(`Title: ${blocker.title}`);
    totalScore += titleMatch.score * 2;
  }
  
  // Search description
  const descMatch = fuzzyMatch(blocker.description, query);
  if (descMatch.matched) {
    matches.push(`Description: ${blocker.description.substring(0, 100)}...`);
    totalScore += descMatch.score;
  }
  
  if (matches.length === 0) return null;
  
  return { type: 'blocker', item: blocker, matches, score: totalScore };
}

/**
 * Format item for display
 */
function formatItem(result: SearchResult): { title: string; subtitle: string } {
  switch (result.type) {
    case 'task': {
      const task = result.item as Task;
      return {
        title: task.title,
        subtitle: `${task.phase} • ${task.complexity} • ${task.status}`,
      };
    }
    case 'progress': {
      const entry = result.item as ProgressEntry;
      return {
        title: `Turn ${entry.turnNumber}: ${entry.action || 'Progress Entry'}`,
        subtitle: entry.role || 'unknown role',
      };
    }
    case 'turnLog': {
      const entry = result.item as TurnLogEntry;
      return {
        title: `Turn ${entry.turn}: ${entry.task || 'Turn Log Entry'}`,
        subtitle: `${entry.role} • ${entry.phase || 'no phase'}`,
      };
    }
    case 'blocker': {
      const blocker = result.item as Blocker;
      return {
        title: blocker.title,
        subtitle: `Blocker • Created ${blocker.createdAt}`,
      };
    }
  }
}

export default function GlobalSearch({
  tasks,
  progress,
  turnLog,
  blockers,
  isOpen,
  onClose,
}: GlobalSearchProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  
  // Search all data sources
  const results = useMemo(() => {
    if (query.trim().length === 0) return [];
    
    const allResults: SearchResult[] = [];
    
    // Search tasks
    for (const task of tasks) {
      const result = searchTask(task, query);
      if (result) allResults.push(result);
    }
    
    // Search progress
    for (const entry of progress) {
      const result = searchProgress(entry, query);
      if (result) allResults.push(result);
    }
    
    // Search turn log
    for (const entry of turnLog) {
      const result = searchTurnLog(entry, query);
      if (result) allResults.push(result);
    }
    
    // Search blockers
    for (const blocker of blockers) {
      const result = searchBlocker(blocker, query);
      if (result) allResults.push(result);
    }
    
    // Sort by score descending
    allResults.sort((a, b) => b.score - a.score);
    
    // Limit to top 50 results
    return allResults.slice(0, 50);
  }, [query, tasks, progress, turnLog, blockers]);
  
  // Group results by type
  const groupedResults = useMemo(() => {
    const groups: Record<string, SearchResult[]> = {
      task: [],
      progress: [],
      turnLog: [],
      blocker: [],
    };
    
    for (const result of results) {
      groups[result.type].push(result);
    }
    
    return groups;
  }, [results]);
  
  // Focus input when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);
  
  // Reset selection when query changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);
  
  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, results.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter' && results.length > 0) {
        // Could navigate to result here
        e.preventDefault();
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, results.length, onClose]);
  
  if (!isOpen) return null;
  
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/80">
      <div className="w-full max-w-3xl bg-gray-900 border border-gray-700 rounded-lg shadow-2xl">
        {/* Search input */}
        <div className="p-4 border-b border-gray-700">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks, progress, turn log, blockers..."
            className="w-full px-4 py-3 bg-gray-800 text-white border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>
        
        {/* Results */}
        <div className="max-h-96 overflow-y-auto">
          {results.length === 0 && query.trim().length > 0 && (
            <div className="p-8 text-center text-gray-500">
              No results found for "{query}"
            </div>
          )}
          
          {results.length === 0 && query.trim().length === 0 && (
            <div className="p-8 text-center text-gray-500">
              Start typing to search across all data...
            </div>
          )}
          
          {/* Tasks */}
          {groupedResults.task.length > 0 && (
            <div>
              <div className="px-4 py-2 text-sm font-semibold text-gray-400 bg-gray-800/50">
                Tasks ({groupedResults.task.length})
              </div>
              {groupedResults.task.map((result, idx) => {
                const { title, subtitle } = formatItem(result);
                const globalIdx = results.indexOf(result);
                const isSelected = globalIdx === selectedIndex;
                
                return (
                  <div
                    key={`task-${idx}`}
                    className={`px-4 py-3 border-b border-gray-800 cursor-pointer transition-colors ${
                      isSelected ? 'bg-cyan-900/30' : 'hover:bg-gray-800/50'
                    }`}
                  >
                    <div className="font-semibold text-white">{title}</div>
                    <div className="text-sm text-gray-400">{subtitle}</div>
                    <div className="mt-1 text-xs text-gray-500">
                      {result.matches.slice(0, 2).join(' • ')}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          
          {/* Progress */}
          {groupedResults.progress.length > 0 && (
            <div>
              <div className="px-4 py-2 text-sm font-semibold text-gray-400 bg-gray-800/50">
                Progress ({groupedResults.progress.length})
              </div>
              {groupedResults.progress.map((result, idx) => {
                const { title, subtitle } = formatItem(result);
                const globalIdx = results.indexOf(result);
                const isSelected = globalIdx === selectedIndex;
                
                return (
                  <div
                    key={`progress-${idx}`}
                    className={`px-4 py-3 border-b border-gray-800 cursor-pointer transition-colors ${
                      isSelected ? 'bg-cyan-900/30' : 'hover:bg-gray-800/50'
                    }`}
                  >
                    <div className="font-semibold text-white">{title}</div>
                    <div className="text-sm text-gray-400">{subtitle}</div>
                    <div className="mt-1 text-xs text-gray-500">
                      {result.matches.slice(0, 2).join(' • ')}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          
          {/* Turn Log */}
          {groupedResults.turnLog.length > 0 && (
            <div>
              <div className="px-4 py-2 text-sm font-semibold text-gray-400 bg-gray-800/50">
                Turn Log ({groupedResults.turnLog.length})
              </div>
              {groupedResults.turnLog.map((result, idx) => {
                const { title, subtitle } = formatItem(result);
                const globalIdx = results.indexOf(result);
                const isSelected = globalIdx === selectedIndex;
                
                return (
                  <div
                    key={`turnLog-${idx}`}
                    className={`px-4 py-3 border-b border-gray-800 cursor-pointer transition-colors ${
                      isSelected ? 'bg-cyan-900/30' : 'hover:bg-gray-800/50'
                    }`}
                  >
                    <div className="font-semibold text-white">{title}</div>
                    <div className="text-sm text-gray-400">{subtitle}</div>
                    <div className="mt-1 text-xs text-gray-500">
                      {result.matches.slice(0, 2).join(' • ')}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          
          {/* Blockers */}
          {groupedResults.blocker.length > 0 && (
            <div>
              <div className="px-4 py-2 text-sm font-semibold text-gray-400 bg-gray-800/50">
                Blockers ({groupedResults.blocker.length})
              </div>
              {groupedResults.blocker.map((result, idx) => {
                const { title, subtitle } = formatItem(result);
                const globalIdx = results.indexOf(result);
                const isSelected = globalIdx === selectedIndex;
                
                return (
                  <div
                    key={`blocker-${idx}`}
                    className={`px-4 py-3 border-b border-gray-800 cursor-pointer transition-colors ${
                      isSelected ? 'bg-cyan-900/30' : 'hover:bg-gray-800/50'
                    }`}
                  >
                    <div className="font-semibold text-white">{title}</div>
                    <div className="text-sm text-gray-400">{subtitle}</div>
                    <div className="mt-1 text-xs text-gray-500">
                      {result.matches.slice(0, 2).join(' • ')}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        
        {/* Footer */}
        <div className="px-4 py-3 border-t border-gray-700 text-xs text-gray-500 flex justify-between">
          <span>↑↓ Navigate • Enter to select • Esc to close</span>
          <span>{results.length} results</span>
        </div>
      </div>
    </div>
  );
}
