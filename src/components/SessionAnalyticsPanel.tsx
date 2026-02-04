import type { SessionInfo } from '../utils/apiClient'

interface CompactionInfo {
  count: number
  lastCompactionAt?: string
}

interface SessionAnalyticsPanelProps {
  sessions: SessionInfo[]
  compactionHistory: Record<string, CompactionInfo>
}

export function SessionAnalyticsPanel({ sessions, compactionHistory }: SessionAnalyticsPanelProps) {
  const totalTokens = sessions.reduce((sum, session) => sum + (session.totalTokens || 0), 0)
  const totalCompactions = sessions.reduce((sum, session) => sum + (session.compactionCount || 0), 0)
  const averageTokens = sessions.length > 0 ? Math.round(totalTokens / sessions.length) : 0
  const activeSessions = sessions.filter(session => {
    if (!session.updatedAt) return false
    return Date.now() - new Date(session.updatedAt).getTime() < 5 * 60 * 1000
  })

  const topSessions = sessions
    .slice()
    .sort((a, b) => (b.totalTokens || 0) - (a.totalTokens || 0))
    .slice(0, 3)

  const agents = sessions.reduce<Record<string, number>>((acc, session) => {
    const agentId = session.sessionKey.startsWith('agent:')
      ? session.sessionKey.split(':')[1] || 'unknown'
      : session.sessionKey.split(':')[0] || 'unknown'
    acc[agentId] = (acc[agentId] || 0) + 1
    return acc
  }, {})

  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 p-4 space-y-4">
      <div className="grid grid-cols-2 gap-3 text-sm">
        <Metric label="Sessions" value={sessions.length} />
        <Metric label="Active (5m)" value={activeSessions.length} />
        <Metric label="Total Tokens" value={formatNumber(totalTokens)} />
        <Metric label="Avg Tokens" value={formatNumber(averageTokens)} />
        <Metric label="Compactions" value={totalCompactions} />
      </div>

      {Object.keys(agents).length > 0 && (
        <div>
          <div className="text-xs text-gray-400 mb-2">Agents</div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(agents).map(([agentId, count]) => (
              <span key={agentId} className="text-xs bg-gray-900/50 border border-gray-700 rounded-full px-2 py-1 text-gray-300">
                {agentId} · {count}
              </span>
            ))}
          </div>
        </div>
      )}

      {topSessions.length > 0 && (
        <div>
          <div className="text-xs text-gray-400 mb-2">Top Sessions</div>
          <div className="space-y-2">
            {topSessions.map(session => (
              <div key={session.sessionKey} className="flex items-center justify-between text-xs text-gray-300 bg-gray-900/50 border border-gray-700 rounded px-2 py-1">
                <span className="truncate">{session.sessionKey}</span>
                <span>{formatNumber(session.totalTokens || 0)} tokens</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {sessions.length > 0 && (
        <div>
          <div className="text-xs text-gray-400 mb-2">Recent Compactions</div>
          <div className="space-y-1 text-xs text-gray-300">
            {sessions
              .filter(session => compactionHistory[session.sessionKey]?.lastCompactionAt)
              .sort((a, b) => {
                const aTime = compactionHistory[a.sessionKey]?.lastCompactionAt
                const bTime = compactionHistory[b.sessionKey]?.lastCompactionAt
                return new Date(bTime || 0).getTime() - new Date(aTime || 0).getTime()
              })
              .slice(0, 3)
              .map(session => (
                <div key={session.sessionKey} className="flex items-center justify-between">
                  <span className="truncate">{session.sessionKey}</span>
                  <span className="text-gray-500">
                    {formatTime(compactionHistory[session.sessionKey]?.lastCompactionAt)}
                  </span>
                </div>
              ))}
            {sessions.filter(session => compactionHistory[session.sessionKey]?.lastCompactionAt).length === 0 && (
              <div className="text-gray-500">No compactions recorded yet.</div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="bg-gray-900/50 border border-gray-700 rounded p-2">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="text-sm text-white font-semibold">{value}</div>
    </div>
  )
}

function formatNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`
  return value.toString()
}

function formatTime(timestamp?: string): string {
  if (!timestamp) return 'N/A'
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return 'N/A'
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
}
