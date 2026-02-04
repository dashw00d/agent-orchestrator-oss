import { useMemo, useState } from 'react'
import { memoryList, memorySearch, type MemorySearchResult, type SessionInfo } from '../utils/apiClient'

interface MemorySearchPanelProps {
  sessions: SessionInfo[]
  onViewHistory?: (session: SessionInfo) => void
}

type SearchMode = 'search' | 'facts' | 'learnings' | 'similarity'

export function MemorySearchPanel({ sessions, onViewHistory }: MemorySearchPanelProps) {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(10)
  const [mode, setMode] = useState<SearchMode>('search')
  const [sessionKey, setSessionKey] = useState<string>('')
  const [results, setResults] = useState<MemorySearchResult[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)

  const sessionOptions = useMemo(() => sessions.slice().sort((a, b) => {
    const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0
    const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0
    return bTime - aTime
  }), [sessions])

  const selectedSession = sessions.find(session => session.sessionKey === sessionKey)

  const handleSearch = async () => {
    setError(null)
    setWarning(null)
    setIsLoading(true)
    setResults([])

    try {
      if (mode === 'facts' || mode === 'learnings') {
        const memoryResults = await memoryList(mode === 'facts' ? 'facts' : 'learnings', limit)
        setResults(memoryResults)
        return
      }

      const searchQuery = mode === 'similarity'
        ? query || selectedSession?.lastMessage?.content || selectedSession?.sessionKey || ''
        : query

      if (!searchQuery.trim()) {
        setError('Enter a search query to continue')
        setResults([])
        return
      }

      const memoryResults = await memorySearch(searchQuery.trim(), limit, sessionKey || undefined)
      setResults(memoryResults)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Memory search failed'
      setWarning(`${message}. Falling back to local session preview search.`)
      setResults(localSessionSearch(query.trim(), sessions))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 p-4 space-y-4">
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as SearchMode)}
            className="px-3 py-2 bg-gray-900 text-sm text-white rounded-lg border border-gray-700 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          >
            <option value="search">Vector Search</option>
            <option value="facts">Memory Bank: Facts</option>
            <option value="learnings">Memory Bank: Learnings</option>
            <option value="similarity">Session Similarity</option>
          </select>

          <select
            value={sessionKey}
            onChange={(e) => setSessionKey(e.target.value)}
            className="flex-1 min-w-[160px] px-3 py-2 bg-gray-900 text-sm text-white rounded-lg border border-gray-700 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          >
            <option value="">All sessions</option>
            {sessionOptions.map(session => (
              <option key={session.sessionKey} value={session.sessionKey}>
                {session.sessionKey}
              </option>
            ))}
          </select>
        </div>

        {(mode === 'search' || mode === 'similarity') && (
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={mode === 'similarity' ? 'Optional: override similarity query' : 'Search memory...'}
            className="w-full px-3 py-2 bg-gray-900 text-sm text-white rounded-lg border border-gray-700 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          />
        )}

        <div className="flex items-center gap-2">
          <input
            type="number"
            min={1}
            max={50}
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            className="w-24 px-2 py-1 bg-gray-900 text-sm text-white rounded border border-gray-700 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          />
          <span className="text-xs text-gray-500">Results</span>
          <button
            onClick={handleSearch}
            disabled={isLoading}
            className="ml-auto px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 disabled:bg-gray-600 text-sm text-white rounded-lg transition-colors"
          >
            {isLoading ? 'Searching...' : 'Search'}
          </button>
        </div>
      </div>

      {error && (
        <div className="text-xs text-red-300 bg-red-900/30 border border-red-700 rounded p-2">
          {error}
        </div>
      )}

      {warning && (
        <div className="text-xs text-yellow-200 bg-yellow-900/30 border border-yellow-700 rounded p-2">
          {warning}
        </div>
      )}

      {results.length === 0 && !isLoading && !error && (
        <div className="text-xs text-gray-400">
          No memory results yet. Run a search to populate this panel.
        </div>
      )}

      {sessions.length === 0 && !isLoading && (
        <div className="text-xs text-gray-500">
          No Gateway sessions detected. Ensure the Gateway is running to enable memory search.
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
          {results.map((result, idx) => {
            const session = result.sessionKey
              ? sessions.find(s => s.sessionKey === result.sessionKey)
              : undefined

            return (
              <div key={`${result.id || idx}`} className="bg-gray-900/50 border border-gray-700 rounded-lg p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs text-gray-400">
                    {result.sessionKey || result.source || 'Memory'}
                  </div>
                  {typeof result.score === 'number' && (
                    <div className="text-xs text-cyan-300">Score {result.score.toFixed(3)}</div>
                  )}
                </div>
                <div className="text-sm text-gray-200 whitespace-pre-wrap">
                  {result.content}
                </div>
                {session && onViewHistory && (
                  <button
                    onClick={() => onViewHistory(session)}
                    className="text-xs text-cyan-300 hover:text-cyan-200"
                  >
                    View session history
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function localSessionSearch(query: string, sessions: SessionInfo[]): MemorySearchResult[] {
  if (!query) return []
  const normalized = query.toLowerCase()
  return sessions
    .filter(session => session.lastMessage?.content?.toLowerCase().includes(normalized))
    .map(session => ({
      content: session.lastMessage?.content || '',
      sessionKey: session.sessionKey,
      source: 'session_preview',
    }))
}
