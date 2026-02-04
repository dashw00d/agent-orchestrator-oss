import { memo, useState } from 'react';
import type { SessionInfo } from '../utils/apiClient';
import type { SessionEvent } from '../types/sessions';
import type { TurnLogEntry } from '../types/state';
import { SessionMonitor } from './SessionMonitor';
import { ActivityFeed } from './ActivityFeed';
import { TurnLogViewer } from './TurnLogViewer';
import { SessionAnalyticsPanel } from './SessionAnalyticsPanel';

type SessionSubTab = 'monitor' | 'activity' | 'turnLog' | 'analytics';

interface SessionsPageProps {
  sessions: SessionInfo[];
  sessionEvents: SessionEvent[];
  turnLog: TurnLogEntry[];
  selectedSessionKey: string | null;
  virtualScrolling?: boolean;
  onSelectSession: (key: string) => void;
  onSendMessage?: (key: string) => void;
  onViewHistory: (session: SessionInfo) => void;
  onStopSession: (key: string) => void;
  compactionHistory: Record<string, { count: number; lastCompactionAt?: string }>;
  isRefreshing?: boolean;
}

const SUB_TABS: Array<{ id: SessionSubTab; label: string }> = [
  { id: 'monitor', label: 'Live Sessions' },
  { id: 'activity', label: 'Activity Feed' },
  { id: 'turnLog', label: 'Turn Log' },
  { id: 'analytics', label: 'Analytics' },
];

export const SessionsPage = memo<SessionsPageProps>(({
  sessions,
  sessionEvents,
  turnLog,
  selectedSessionKey,
  virtualScrolling = false,
  onSelectSession,
  onViewHistory,
  onStopSession,
  compactionHistory,
}) => {
  const [subTab, setSubTab] = useState<SessionSubTab>('monitor');

  const activeSessions = sessions.filter(s => {
    if (!s.updatedAt) return false;
    return Date.now() - new Date(s.updatedAt).getTime() < 5 * 60 * 1000;
  });

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Sessions</h1>
        <p className="text-sm text-gray-400 mt-1">
          {activeSessions.length} active · {sessions.length} total
        </p>
      </div>

      {/* Sub-tabs */}
      <div className="inline-flex gap-1 bg-gray-800/50 rounded-lg p-1 border border-gray-700/30">
        {SUB_TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`
              px-4 py-2 text-sm font-medium rounded-md transition-all duration-150
              ${subTab === tab.id
                ? 'bg-gray-700 text-white shadow-sm'
                : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800/50'
              }
            `}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="min-h-[400px]">
        {subTab === 'monitor' && (
          <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-5">
            {sessions.length === 0 ? (
              <EmptyState
                icon="🖥️"
                title="No active sessions"
                description="Sessions will appear here when agents are dispatched to work on tasks. Dispatch a task to get started."
              />
            ) : (
              <SessionMonitor
                sessions={sessions}
                events={sessionEvents}
                selectedSessionKey={selectedSessionKey}
                virtualScrolling={virtualScrolling}
                onSelectSession={onSelectSession}
                onViewHistory={onViewHistory}
                onStopSession={onStopSession}
              />
            )}
          </div>
        )}

        {subTab === 'activity' && (
          <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-5">
            {sessionEvents.length === 0 ? (
              <EmptyState
                icon="📡"
                title="No recent activity"
                description="Activity from agent sessions will stream here in real-time."
              />
            ) : (
              <ActivityFeed entries={sessionEvents} />
            )}
          </div>
        )}

        {subTab === 'turnLog' && (
          <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-5">
            {turnLog.length === 0 ? (
              <EmptyState
                icon="📝"
                title="No turn log entries"
                description="Turn-by-turn execution details will appear here during agent runs."
              />
            ) : (
              <TurnLogViewer entries={turnLog} />
            )}
          </div>
        )}

        {subTab === 'analytics' && (
          <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-5">
            {sessions.length === 0 ? (
              <EmptyState
                icon="📊"
                title="No session data"
                description="Analytics will appear once sessions generate data."
              />
            ) : (
              <SessionAnalyticsPanel sessions={sessions} compactionHistory={compactionHistory} />
            )}
          </div>
        )}
      </div>
    </div>
  );
});

SessionsPage.displayName = 'SessionsPage';


function EmptyState({ icon, title, description }: { icon: string; title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <span className="text-4xl mb-4 opacity-40">{icon}</span>
      <div className="text-sm font-medium text-gray-400">{title}</div>
      <div className="text-xs text-gray-500 mt-1 max-w-sm">{description}</div>
    </div>
  );
}
