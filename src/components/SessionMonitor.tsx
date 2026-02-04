import { memo, useMemo } from 'react';
import { List } from 'react-window';
import type { SessionEvent } from '../types/sessions';
import type { SessionInfo } from '../utils/apiClient';

interface SessionMonitorProps {
  sessions: SessionInfo[];
  events: SessionEvent[];
  selectedSessionKey?: string | null;
  virtualScrolling?: boolean;
  onSelectSession?: (sessionKey: string) => void;
  onViewHistory?: (session: SessionInfo) => void;
  onStopSession?: (sessionKey: string) => void;
}

export const SessionMonitor = memo(function SessionMonitor({
  sessions,
  events,
  selectedSessionKey,
  virtualScrolling = false,
  onSelectSession,
  onViewHistory,
  onStopSession,
}: SessionMonitorProps) {
  const latestBySession = useMemo(() => {
    const map = new Map<string, SessionEvent>();
    events.forEach((event) => {
      const existing = map.get(event.sessionKey);
      if (!existing) {
        map.set(event.sessionKey, event);
        return;
      }
      const existingTime = existing.timestamp ? new Date(existing.timestamp).getTime() : 0;
      const eventTime = event.timestamp ? new Date(event.timestamp).getTime() : 0;
      if (eventTime >= existingTime) {
        map.set(event.sessionKey, event);
      }
    });
    return map;
  }, [events]);

  const sortedSessions = useMemo(() => {
    return [...sessions].sort((a, b) => {
      const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
      const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
      return bTime - aTime;
    });
  }, [sessions]);

  const focusSession = useMemo(() => {
    if (selectedSessionKey) {
      return sessions.find((session) => session.sessionKey === selectedSessionKey) || sortedSessions[0];
    }
    return sortedSessions[0];
  }, [selectedSessionKey, sessions, sortedSessions]);

  const secondarySessions = useMemo(() => {
    if (!focusSession) return [];
    return sortedSessions.filter((session) => session.sessionKey !== focusSession.sessionKey);
  }, [focusSession, sortedSessions]);

  const useVirtualization = virtualScrolling && secondarySessions.length >= 20;

  if (!sessions.length) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <span className="text-3xl mb-3 opacity-40">🖥️</span>
        <div className="text-sm font-medium text-gray-400">No active sessions</div>
        <div className="text-xs text-gray-500 mt-1">Sessions appear when agents are dispatched to work on tasks</div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {focusSession && (
        <div className="bg-gray-900/60 border border-gray-700 rounded-lg p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-semibold text-white">{focusSession.sessionKey}</div>
            <div className="text-xs text-gray-500">
              {focusSession.updatedAt ? new Date(focusSession.updatedAt).toLocaleTimeString() : '—'}
            </div>
          </div>
          <div className="text-xs text-gray-400 mt-1">
            Tokens: {focusSession.totalTokens} · Compactions: {focusSession.compactionCount ?? 0}
          </div>
          <div className="mt-2 text-sm text-gray-200 whitespace-pre-wrap line-clamp-4">
            {latestBySession.get(focusSession.sessionKey)?.content || focusSession.lastMessage?.content || 'No recent output.'}
          </div>
          <div className="mt-2 flex items-center gap-3">
            {onViewHistory && (
              <button
                onClick={() => onViewHistory(focusSession)}
                className="text-xs text-cyan-300 hover:text-cyan-200"
              >
                View session history
              </button>
            )}
            {onStopSession && (
              <button
                onClick={() => onStopSession(focusSession.sessionKey)}
                className="text-xs text-red-300 hover:text-red-200"
              >
                Stop session
              </button>
            )}
          </div>
        </div>
      )}

      {secondarySessions.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs uppercase tracking-wide text-gray-500">
            Recent sessions ({secondarySessions.length})
          </div>
          {useVirtualization ? (
            <List
              defaultHeight={400}
              rowComponent={({ index, style }) => (
                <div style={style}>
                  <button
                    onClick={() => onSelectSession?.(secondarySessions[index].sessionKey)}
                    className="w-full text-left bg-gray-900/40 border border-gray-700 rounded px-2.5 py-2 text-xs text-gray-300 hover:border-cyan-500"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate">{secondarySessions[index].sessionKey}</span>
                      <span className="text-[10px] text-gray-500">
                        {secondarySessions[index].updatedAt ? new Date(secondarySessions[index].updatedAt).toLocaleTimeString() : '—'}
                      </span>
                    </div>
                  </button>
                </div>
              )}
              rowCount={secondarySessions.length}
              rowHeight={50}
              rowProps={{}}
              overscanCount={5}
            />
          ) : (
            secondarySessions.slice(0, 10).map((session) => (
              <button
                key={session.sessionKey}
                onClick={() => onSelectSession?.(session.sessionKey)}
                className="w-full text-left bg-gray-900/40 border border-gray-700 rounded px-2.5 py-2 text-xs text-gray-300 hover:border-cyan-500"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate">{session.sessionKey}</span>
                  <span className="text-[10px] text-gray-500">
                    {session.updatedAt ? new Date(session.updatedAt).toLocaleTimeString() : '—'}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
});
