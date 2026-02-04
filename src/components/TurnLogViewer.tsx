import { useState, useMemo, memo } from 'react';
import { TurnLogEntry, BuildRole } from '../types/state';
import { Markdown } from './Markdown';

/**
 * Props for the TurnLogViewer component
 */
interface TurnLogViewerProps {
  /** Array of turn log entries from meta/turn-log.jsonl */
  entries: TurnLogEntry[];
}

/**
 * TurnLogViewer Component
 * 
 * Displays structured turn log data with advanced filtering and search capabilities.
 * Shows comprehensive turn metadata including role, phase, task, outcome, tokens, cost, etc.
 * 
 * Features:
 * - Reverse chronological display (newest first)
 * - Dual filtering: role + phase dropdowns
 * - Text search across task, outcome, deliverables, artifacts
 * - Show More/Less pagination (10 entries initially)
 * - Expandable details sections for deliverables and artifacts
 * - Metrics display: model, tokens, cost, lines added/changed
 * - Latest entry highlighted with cyan border
 * - Markdown rendering for outcomes
 * - Empty state when no entries match filters
 * 
 * Uses memoization for efficient filtering with large turn logs.
 * 
 * @param entries - Array of TurnLogEntry objects from turn-log.jsonl
 * @returns A filterable, searchable turn log display with rich metadata
 * 
 * @example
 * ```tsx
 * <TurnLogViewer entries={turnLogEntries} />
 * ```
 */
export const TurnLogViewer = memo(function TurnLogViewer({ entries }: TurnLogViewerProps) {
  const [showAll, setShowAll] = useState(false);
  const [roleFilter, setRoleFilter] = useState<BuildRole | 'all'>('all');
  const [phaseFilter, setPhaseFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Get unique phases for filter dropdown
  const uniquePhases = useMemo(() => {
    const phases = new Set(entries.map(e => e.phase).filter(Boolean));
    return Array.from(phases).sort();
  }, [entries]);

  // Filter and sort entries
  const filteredEntries = useMemo(() => {
    let filtered = [...entries];
    
    if (roleFilter !== 'all') {
      filtered = filtered.filter(e => e.role === roleFilter);
    }
    
    if (phaseFilter !== 'all') {
      filtered = filtered.filter(e => e.phase === phaseFilter);
    }
    
    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(e => {
        const taskMatch = e.task?.toLowerCase().includes(query);
        const outcomeMatch = e.outcome?.toLowerCase().includes(query);
        const deliverableMatch = e.deliverables?.some(d => d.toLowerCase().includes(query));
        const artifactMatch = e.artifacts?.some(a => a.toLowerCase().includes(query));
        return taskMatch || outcomeMatch || deliverableMatch || artifactMatch;
      });
    }
    
    // Sort by turn number descending (newest first)
    return filtered.sort((a, b) => b.turn - a.turn);
  }, [entries, roleFilter, phaseFilter, searchQuery]);

  const displayedEntries = showAll ? filteredEntries : filteredEntries.slice(0, 10);
  const hasMore = filteredEntries.length > 10;

  if (entries.length === 0) {
    return <EmptyState />;
  }

  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 p-6" role="region" aria-label="Turn log">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-white">Turn Log</h2>
      </div>

      {/* Search and Filters */}
      <div className="mb-6 space-y-3">
        {/* Search Input */}
        <div className="relative">
          <label htmlFor="turnlog-search" className="sr-only">Search turn log</label>
          <input
            id="turnlog-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks, outcomes, deliverables..."
            className="w-full bg-gray-700 text-white text-sm rounded px-3 py-2 pl-9 border border-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500 placeholder-gray-400"
            aria-label="Search turn log"
          />
          <span className="absolute left-3 top-2.5 text-gray-400">🔍</span>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-2.5 text-gray-400 hover:text-white transition-colors focus:outline-none"
              aria-label="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        {/* Filters Row */}
        <div className="flex gap-2">
          {/* Role Filter */}
          <label htmlFor="turnlog-role-filter" className="sr-only">Filter by role</label>
          <select
            id="turnlog-role-filter"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as BuildRole | 'all')}
            className="bg-gray-700 text-white text-sm rounded px-3 py-1 border border-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            aria-label="Filter turn log by role"
          >
            <option value="all">All Roles</option>
            <option value="planner">Planner</option>
            <option value="task_creator">Task Creator</option>
            <option value="implementer">Implementer</option>
            <option value="reviewer">Reviewer</option>
            <option value="human">Human</option>
          </select>

          {/* Phase Filter */}
          <label htmlFor="turnlog-phase-filter" className="sr-only">Filter by phase</label>
          <select
            id="turnlog-phase-filter"
            value={phaseFilter}
            onChange={(e) => setPhaseFilter(e.target.value)}
            className="bg-gray-700 text-white text-sm rounded px-3 py-1 border border-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            aria-label="Filter turn log by phase"
          >
            <option value="all">All Phases</option>
            {uniquePhases.map(phase => (
              <option key={phase} value={phase}>{phase}</option>
            ))}
          </select>
        </div>
      </div>

      {filteredEntries.length === 0 ? (
        <div className="text-center py-8 text-gray-400">
          No turns match the selected filters
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {displayedEntries.map((entry: TurnLogEntry, idx: number) => (
              <TurnLogCard 
                key={entry.turn} 
                entry={entry} 
                isLatest={idx === 0 && roleFilter === 'all' && phaseFilter === 'all'}
              />
            ))}
          </div>

          {hasMore && (
            <button
              onClick={() => setShowAll(!showAll)}
              className="w-full mt-4 py-2 text-sm text-cyan-400 hover:text-cyan-300 border border-gray-700 hover:border-cyan-500 rounded transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:ring-offset-2 focus:ring-offset-gray-900"
              aria-label={showAll ? 'Show less turns' : `Show ${filteredEntries.length - 10} more turns`}
            >
              {showAll ? 'Show Less' : `Show ${filteredEntries.length - 10} More Turns`}
            </button>
          )}
        </>
      )}
    </div>
  );
});

interface TurnLogCardProps {
  entry: TurnLogEntry;
  isLatest: boolean;
}

const TurnLogCard = memo(function TurnLogCard({ entry, isLatest }: TurnLogCardProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div 
      className={`bg-gray-900 rounded-lg border p-4 transition-colors ${
        isLatest ? 'border-cyan-500' : 'border-gray-700'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <span className="text-sm font-mono text-gray-400">Turn {entry.turn}</span>
          <RoleBadge role={entry.role} />
          {entry.phase && (
            <span className="text-xs px-2 py-1 bg-blue-900/50 text-blue-300 rounded">
              {entry.phase}
            </span>
          )}
        </div>
        <span className="text-xs text-gray-500">{formatTimestamp(entry.timestamp)}</span>
      </div>

      {/* Task */}
      {entry.task && (
        <div className="mb-2 text-sm text-gray-300">
          <span className="text-gray-500">Task:</span> {entry.task}
        </div>
      )}

      {/* Outcome */}
      <div className="text-sm text-gray-300 mb-3">
        <Markdown content={entry.outcome} />
      </div>

      {/* Metrics Row */}
      <div className="flex items-center gap-4 text-xs text-gray-500 mb-2">
        {entry.model && (
          <span title="Model used">🤖 {entry.model}</span>
        )}
        {entry.tokens !== undefined && (
          <span title="Token count">🔢 {formatNumber(entry.tokens)} tokens</span>
        )}
        {entry.cost !== undefined && entry.cost !== null && (
          <span title="Cost" className="text-green-400">💵 ${entry.cost.toFixed(4)}</span>
        )}
        {entry.linesAdded !== undefined && entry.linesAdded > 0 && (
          <span title="Lines added" className="text-green-400">+{formatNumber(entry.linesAdded)}</span>
        )}
        {entry.linesChanged !== undefined && entry.linesChanged > 0 && (
          <span title="Lines modified" className="text-yellow-400">~{formatNumber(entry.linesChanged)}</span>
        )}
      </div>

      {/* Expandable Details */}
      {(entry.deliverables?.length || entry.artifacts?.length || entry.bugsFixes) && (
        <>
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:ring-offset-2 focus:ring-offset-gray-900 rounded"
            aria-expanded={expanded}
            aria-label={expanded ? 'Hide turn details' : 'Show turn details'}
          >
            {expanded ? '▼ Hide Details' : '▶ Show Details'}
          </button>

          {expanded && (
            <div className="mt-3 pt-3 border-t border-gray-700 space-y-2">
              {entry.deliverables && entry.deliverables.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-gray-400 mb-1">Deliverables:</div>
                  <div className="text-xs text-gray-300">
                    {entry.deliverables.map((d: string, i: number) => (
                      <div key={i} className="mb-1">
                        <Markdown content={`- ${d}`} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {entry.artifacts && entry.artifacts.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-gray-400 mb-1">Artifacts:</div>
                  <div className="flex flex-wrap gap-1">
                    {entry.artifacts.map((a: string, i: number) => (
                      <span key={i} className="text-xs px-2 py-0.5 bg-gray-700 text-gray-300 rounded font-mono">
                        {a}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {entry.bugsFixes !== undefined && entry.bugsFixes > 0 && (
                <div>
                  <div className="text-xs text-gray-300">
                    <span className="font-semibold text-gray-400">Bugs Fixed:</span> {entry.bugsFixes}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
});

const RoleBadge = memo(function RoleBadge({ role }: { role: BuildRole | 'human' }) {
  const colors = {
    planner: 'bg-purple-900/50 text-purple-300',
    task_creator: 'bg-blue-900/50 text-blue-300',
    implementer: 'bg-green-900/50 text-green-300',
    reviewer: 'bg-yellow-900/50 text-yellow-300',
    human: 'bg-pink-900/50 text-pink-300',
  };

  const labels = {
    planner: 'Planner',
    task_creator: 'Task Creator',
    implementer: 'Implementer',
    reviewer: 'Reviewer',
    human: 'Human',
  };

  return (
    <span className={`text-xs px-2 py-1 rounded font-medium ${colors[role]}`}>
      {labels[role]}
    </span>
  );
});

const EmptyState = memo(function EmptyState() {
  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 p-12 text-center">
      <div className="text-4xl mb-4">📋</div>
      <div className="text-gray-400 mb-2">No Turn Log Available</div>
      <div className="text-sm text-gray-500">
        Turn log data will appear here once turns are completed
      </div>
    </div>
  );
});

function formatTimestamp(timestamp: string): string {
  try {
    const date = new Date(timestamp);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return timestamp;
  }
}

function formatNumber(num: number): string {
  return num.toLocaleString();
}
