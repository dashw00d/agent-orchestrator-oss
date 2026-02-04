import { memo, useMemo, useState } from 'react';
import type { SessionEvent } from '../types/sessions';

interface ActivityFeedProps {
  entries: SessionEvent[];
}

const INITIAL_DISPLAY_COUNT = 15;

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const highlightText = (text: string, query: string) => {
  if (!query.trim()) return text;
  const escapedQuery = escapeRegExp(query.trim());
  const regex = new RegExp(`(${escapedQuery})`, 'ig');
  const parts = text.split(regex);
  const queryLower = query.trim().toLowerCase();

  return parts.map((part, index) => {
    if (part.toLowerCase() === queryLower) {
      return (
        <mark key={index} className="bg-yellow-500/30 text-yellow-200 rounded px-0.5">
          {part}
        </mark>
      );
    }
    return <span key={index}>{part}</span>;
  });
};

export const ActivityFeed = memo(function ActivityFeed({ entries }: ActivityFeedProps) {
  const [showAll, setShowAll] = useState(false);
  const [roleFilter, setRoleFilter] = useState('all');
  const [sessionFilter, setSessionFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const roles = useMemo(() => {
    const set = new Set(entries.map((entry) => entry.role));
    return Array.from(set).sort();
  }, [entries]);

  const sessions = useMemo(() => {
    const set = new Set(entries.map((entry) => entry.sessionKey));
    return Array.from(set).sort();
  }, [entries]);

  const filteredEntries = useMemo(() => {
    let filtered = [...entries];
    if (roleFilter !== 'all') {
      filtered = filtered.filter((entry) => entry.role === roleFilter);
    }
    if (sessionFilter !== 'all') {
      filtered = filtered.filter((entry) => entry.sessionKey === sessionFilter);
    }
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter((entry) =>
        `${entry.content} ${entry.sessionKey} ${entry.role}`.toLowerCase().includes(query)
      );
    }
    return filtered.sort((a, b) => {
      const aTime = a.timestamp ? new Date(a.timestamp).getTime() : 0;
      const bTime = b.timestamp ? new Date(b.timestamp).getTime() : 0;
      return bTime - aTime;
    });
  }, [entries, roleFilter, sessionFilter, searchQuery]);

  const displayedEntries = showAll
    ? filteredEntries
    : filteredEntries.slice(0, INITIAL_DISPLAY_COUNT);

  const hasMore = filteredEntries.length > INITIAL_DISPLAY_COUNT;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-4" role="region" aria-label="Activity feed">
        <h2 className="text-xl font-semibold text-white">Activity Feed</h2>
        <span className="text-sm text-gray-400">
          {filteredEntries.length} {filteredEntries.length === 1 ? 'event' : 'events'}
        </span>
      </div>

      <div className="space-y-2 mb-4">
        <div className="relative">
          <label htmlFor="activity-search" className="sr-only">Search activity entries</label>
          <input
            id="activity-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search sessions..."
            className="w-full bg-gray-700 text-white text-sm rounded px-3 py-1.5 pr-20 border border-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500 placeholder-gray-400"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-white bg-gray-600 hover:bg-gray-500 px-2 py-0.5 rounded transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-400"
              aria-label="Clear search"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <label htmlFor="activity-role-filter" className="sr-only">Filter by role</label>
          <select
            id="activity-role-filter"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="bg-gray-700 text-white text-sm rounded px-3 py-1.5 border border-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          >
            <option value="all">All Roles</option>
            {roles.map((role) => (
              <option key={role} value={role}>{role}</option>
            ))}
          </select>

          <label htmlFor="activity-session-filter" className="sr-only">Filter by session</label>
          <select
            id="activity-session-filter"
            value={sessionFilter}
            onChange={(e) => setSessionFilter(e.target.value)}
            className="bg-gray-700 text-white text-sm rounded px-3 py-1.5 border border-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          >
            <option value="all">All Sessions</option>
            {sessions.map((sessionKey) => (
              <option key={sessionKey} value={sessionKey}>{sessionKey}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-3">
        {filteredEntries.length === 0 ? (
          <EmptyState isFiltered={roleFilter !== 'all' || sessionFilter !== 'all' || searchQuery.trim() !== ''} />
        ) : (
          displayedEntries.map((entry, index) => (
            <ActivityCard
              key={`${entry.sessionKey}-${entry.timestamp || index}`}
              entry={entry}
              isLatest={index === 0 && roleFilter === 'all' && sessionFilter === 'all' && !searchQuery}
              searchQuery={searchQuery}
            />
          ))
        )}
      </div>

      {hasMore && !showAll && (
        <button
          onClick={() => setShowAll(true)}
          className="w-full py-2 text-sm text-blue-400 hover:text-blue-300 transition-colors border border-gray-700 rounded-lg hover:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2 focus:ring-offset-gray-900"
        >
          Show {filteredEntries.length - INITIAL_DISPLAY_COUNT} more
        </button>
      )}

      {showAll && hasMore && (
        <button
          onClick={() => setShowAll(false)}
          className="w-full py-2 text-sm text-gray-400 hover:text-gray-300 transition-colors border border-gray-700 rounded-lg hover:border-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2 focus:ring-offset-gray-900"
        >
          Show less
        </button>
      )}
    </div>
  );
});

interface ActivityCardProps {
  entry: SessionEvent;
  isLatest: boolean;
  searchQuery: string;
}

const ActivityCard = memo(function ActivityCard({ entry, isLatest, searchQuery }: ActivityCardProps) {
  return (
    <div className={`bg-gray-900 rounded-lg border p-4 ${isLatest ? 'border-cyan-500' : 'border-gray-700'}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2 py-0.5 rounded bg-gray-700 text-gray-200">{entry.role}</span>
          <span className="text-gray-400">{entry.sessionKey}</span>
        </div>
        {entry.timestamp && (
          <span className="text-xs text-gray-500">
            {new Date(entry.timestamp).toLocaleTimeString()}
          </span>
        )}
      </div>
      <div className="text-sm text-gray-200 whitespace-pre-wrap">
        {highlightText(entry.content, searchQuery)}
      </div>
    </div>
  );
});

function EmptyState({ isFiltered }: { isFiltered: boolean }) {
  return (
    <div className="text-center py-12">
      <div className="text-4xl mb-4">📡</div>
      <h3 className="text-lg font-semibold text-gray-300 mb-2">
        {isFiltered ? 'No matching events' : 'No session activity yet'}
      </h3>
      <p className="text-sm text-gray-500">
        {isFiltered
          ? 'Try adjusting your filters or search query.'
          : 'Once sessions generate output, events will appear here.'}
      </p>
    </div>
  );
}
