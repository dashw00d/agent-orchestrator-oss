import { memo, useMemo, useState } from 'react';
import type { SessionInfo } from '../utils/apiClient';
import { exportSessionsAsJSON } from '../utils/export';

interface SessionsSidebarProps {
    sessions: SessionInfo[];
    onSendMessage: (sessionKey: string) => void;
    onViewHistory?: (session: SessionInfo) => void;
    compactionHistory?: Record<string, { count: number; lastCompactionAt?: string }>;
    isLoading?: boolean;
    selectedSessionKey?: string | null;
    onSelectSession?: (sessionKey: string) => void;
}

/**
 * Sidebar showing active OpenClaw sessions
 * Displays session key, token usage, and last activity
 */
export const SessionsSidebar = memo<SessionsSidebarProps>(({
    sessions,
    onSendMessage,
    onViewHistory,
    compactionHistory = {},
    isLoading = false,
    selectedSessionKey,
    onSelectSession,
}) => {
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [agentFilter, setAgentFilter] = useState('all');

    const agentOptions = useMemo(() => {
        const unique = new Set<string>();
        sessions.forEach((session) => {
            unique.add(parseSessionKey(session.sessionKey).agentId);
        });
        return Array.from(unique).sort();
    }, [sessions]);

    const filteredSessions = useMemo(() => {
        if (agentFilter === 'all') return sessions;
        return sessions.filter(session => parseSessionKey(session.sessionKey).agentId === agentFilter);
    }, [agentFilter, sessions]);

    if (isCollapsed) {
        return (
            <div className="w-12 bg-gray-800 border-r border-gray-700 p-2">
                <button
                    onClick={() => setIsCollapsed(false)}
                    className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-white hover:bg-gray-700 rounded"
                    title="Expand sessions"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                </button>
            </div>
        );
    }

    return (
        <div className="w-72 bg-gray-800 border-r border-gray-700 flex flex-col">
            {/* Header */}
            <div className="p-3 border-b border-gray-700 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                    <svg className="w-4 h-4 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    Sessions
                    <span className="text-xs text-gray-400">({filteredSessions.length})</span>
                </h2>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => exportSessionsAsJSON(filteredSessions)}
                        className="p-1 text-gray-400 hover:text-white hover:bg-gray-700 rounded"
                        title="Export sessions"
                    >
                        ⬇
                    </button>
                    <button
                        onClick={() => setIsCollapsed(true)}
                        className="p-1 text-gray-400 hover:text-white hover:bg-gray-700 rounded"
                        title="Collapse sidebar"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                    </button>
                </div>
            </div>

            {/* Agent filter */}
            <div className="p-2 border-b border-gray-700">
                <select
                    value={agentFilter}
                    onChange={(e) => setAgentFilter(e.target.value)}
                    className="w-full px-2 py-1.5 bg-gray-900 text-xs text-white rounded border border-gray-700 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                >
                    <option value="all">All agents</option>
                    {agentOptions.map((agent) => (
                        <option key={agent} value={agent}>{agent}</option>
                    ))}
                </select>
            </div>

            {/* Sessions List */}
            <div className="flex-1 overflow-y-auto p-2 space-y-2">
                {isLoading ? (
                    <div className="flex items-center justify-center py-8">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-cyan-400" />
                    </div>
                ) : filteredSessions.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 text-sm">
                        No active sessions
                    </div>
                ) : (
                    filteredSessions.map((session) => (
                        <SessionCard
                            key={session.sessionKey}
                            session={session}
                            onSendMessage={onSendMessage}
                            onViewHistory={onViewHistory}
                            onSelectSession={onSelectSession}
                            isSelected={selectedSessionKey === session.sessionKey}
                            compactionInfo={compactionHistory[session.sessionKey]}
                        />
                    ))
                )}
            </div>
        </div>
    );
});

SessionsSidebar.displayName = 'SessionsSidebar';

// ============================================================
// Session Card Component
// ============================================================

interface SessionCardProps {
    session: SessionInfo;
    onSendMessage: (sessionKey: string) => void;
    onViewHistory?: (session: SessionInfo) => void;
    onSelectSession?: (sessionKey: string) => void;
    isSelected?: boolean;
    compactionInfo?: { count: number; lastCompactionAt?: string };
}

const SessionCard = memo<SessionCardProps>(({ session, onSendMessage, onViewHistory, onSelectSession, isSelected, compactionInfo }) => {
    const [isExpanded, setIsExpanded] = useState(false);

    const { agentId, sessionType } = parseSessionKey(session.sessionKey);

    // Format last active time
    const lastActive = session.updatedAt ? new Date(session.updatedAt) : null;
    const timeAgo = lastActive ? formatTimeAgo(lastActive) : 'Unknown';

    // Get status color based on recency
    const isRecent = lastActive && (Date.now() - lastActive.getTime()) < 5 * 60 * 1000; // 5 minutes
    const statusColor = isRecent ? 'bg-green-500' : 'bg-gray-500';

    return (
        <div className={`bg-gray-700/50 rounded-lg border overflow-hidden ${isSelected ? 'border-cyan-500' : 'border-gray-600'}`}>
            {/* Header - Always visible */}
            <button
                onClick={() => {
                    onSelectSession?.(session.sessionKey);
                    setIsExpanded(!isExpanded);
                }}
                className="w-full p-2.5 flex items-start gap-3 hover:bg-gray-700/50 transition-colors text-left"
            >
                {/* Status dot */}
                <div className={`w-2 h-2 rounded-full mt-1.5 ${statusColor}`} />

                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                        <span className="font-medium text-white capitalize truncate">
                            {agentId}
                        </span>
                        {session.chatType && (
                            <span className="text-xs px-1.5 py-0.5 bg-gray-600 text-gray-300 rounded">
                                {session.chatType}
                            </span>
                        )}
                    </div>
                    <div className="text-xs text-gray-400 truncate">
                        {sessionType}
                    </div>
                </div>

                {/* Chevron */}
                <svg
                    className={`w-4 h-4 text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
            </button>

            {/* Expanded details */}
            {isExpanded && (
                <div className="px-2.5 pb-2.5 space-y-2 border-t border-gray-600/50">
                    {/* Stats */}
                    <div className="pt-2 grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-gray-800/50 rounded p-1.5">
                            <div className="text-gray-500">Tokens</div>
                            <div className="text-white font-mono">
                                {formatNumber(session.totalTokens || 0)}
                            </div>
                        </div>
                        <div className="bg-gray-800/50 rounded p-1.5">
                            <div className="text-gray-500">Last Active</div>
                            <div className="text-white">{timeAgo}</div>
                        </div>
                    </div>

                    {typeof session.compactionCount === 'number' && (
                        <div className="text-xs bg-gray-800/40 rounded p-2">
                            <div className="text-gray-500">Compactions</div>
                            <div className="text-white font-mono">{session.compactionCount}</div>
                            {compactionInfo?.lastCompactionAt && (
                                <div className="text-gray-500">
                                    Last: {formatTimeAgo(new Date(compactionInfo.lastCompactionAt))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Last message preview */}
                    {session.lastMessage && (
                        <div className="text-xs bg-gray-800/30 rounded p-2">
                            <div className="text-gray-500 mb-1">
                                Last {session.lastMessage.role === 'user' ? 'input' : 'response'}:
                            </div>
                            <div className="text-gray-300 line-clamp-2">
                                {session.lastMessage.content}
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onSendMessage(session.sessionKey);
                            }}
                            className="py-1.5 px-3 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium rounded transition-colors flex items-center justify-center gap-1.5"
                        >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                            </svg>
                            Send
                        </button>
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onViewHistory?.(session);
                            }}
                            className="py-1.5 px-3 bg-gray-700 hover:bg-gray-600 text-white text-xs font-medium rounded transition-colors"
                        >
                            History
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
});

SessionCard.displayName = 'SessionCard';

// ============================================================
// Utility Functions
// ============================================================

function formatTimeAgo(date: Date): string {
    const now = Date.now();
    const diffMs = now - date.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffSec < 60) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHour < 24) return `${diffHour}h ago`;
    if (diffDay < 7) return `${diffDay}d ago`;
    return date.toLocaleDateString();
}

function formatNumber(num: number): string {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
}

function parseSessionKey(sessionKey: string): { agentId: string; sessionType: string } {
    if (sessionKey.startsWith('agent:')) {
        const parts = sessionKey.split(':');
        return {
            agentId: parts[1] || 'unknown',
            sessionType: parts.slice(2).join(':') || 'main',
        };
    }
    if (sessionKey.startsWith('cron:')) {
        const parts = sessionKey.split(':');
        return {
            agentId: 'cron',
            sessionType: parts.slice(1).join(':') || 'job',
        };
    }
    const parts = sessionKey.split(':');
    return {
        agentId: parts[0] || 'session',
        sessionType: parts.slice(1).join(':') || 'main',
    };
}
