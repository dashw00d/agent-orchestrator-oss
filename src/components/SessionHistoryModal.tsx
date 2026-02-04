import { useEffect, useMemo, useState } from 'react'
import { getSessionHistory, memorySearch, normalizeMessageContent, type MemorySearchResult, type SessionInfo } from '../utils/apiClient'
import { exportSessionHistoryAsJSON } from '../utils/export'

interface SessionHistoryModalProps {
  isOpen: boolean
  session: SessionInfo | null
  onClose: () => void
}

export function SessionHistoryModal({ isOpen, session, onClose }: SessionHistoryModalProps) {
  const [messages, setMessages] = useState<{ role: string; content: string; timestamp?: string }[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [semanticQuery, setSemanticQuery] = useState('')
  const [semanticResults, setSemanticResults] = useState<MemorySearchResult[]>([])
  const [semanticLoading, setSemanticLoading] = useState(false)

  useEffect(() => {
    if (!isOpen || !session) return
    setLoading(true)
    setError(null)
    setMessages([])
    setSemanticResults([])
    setSemanticQuery('')
    getSessionHistory(session.sessionKey, 200, { throwOnError: true })
      .then((history) => {
        setMessages(history)
      })
      .catch((err) => {
        const message = err instanceof Error ? err.message : 'Failed to load session history'
        setError(message)
      })
      .finally(() => setLoading(false))
  }, [isOpen, session])

  const filteredMessages = useMemo(() => {
    if (!search.trim()) return messages
    const query = search.toLowerCase()
    return messages.filter(message => message.content.toLowerCase().includes(query))
  }, [messages, search])

  const handleSemanticSearch = async () => {
    if (!session || !semanticQuery.trim()) return
    setSemanticLoading(true)
    setError(null)
    setSemanticResults([])
    try {
      const results = await memorySearch(semanticQuery.trim(), 10, session.sessionKey)
      setSemanticResults(results)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Semantic search failed'
      setError(message)
    } finally {
      setSemanticLoading(false)
    }
  }

  if (!isOpen || !session) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      <div
        className="relative w-full max-w-4xl max-h-[90vh] bg-gray-800 rounded-xl border border-gray-700 shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-700">
          <div>
            <h2 className="text-lg font-semibold text-white">Session History</h2>
            <p className="text-xs text-gray-400">{session.sessionKey}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => exportSessionHistoryAsJSON(session.sessionKey, messages)}
              className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-xs text-white rounded-lg"
            >
              Export JSON
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto">
          <div className="flex flex-wrap gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search messages..."
              className="flex-1 min-w-[180px] px-3 py-2 bg-gray-900 text-sm text-white rounded-lg border border-gray-700 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
            <div className="flex gap-2">
              <input
                value={semanticQuery}
                onChange={(e) => setSemanticQuery(e.target.value)}
                placeholder="Semantic search..."
                className="w-48 px-3 py-2 bg-gray-900 text-sm text-white rounded-lg border border-gray-700 focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
              <button
                onClick={handleSemanticSearch}
                className="px-3 py-2 bg-cyan-600 hover:bg-cyan-500 text-sm text-white rounded-lg"
                disabled={semanticLoading}
              >
                {semanticLoading ? 'Searching...' : 'Search'}
              </button>
            </div>
          </div>

          {error && (
            <div className="text-xs text-red-300 bg-red-900/30 border border-red-700 rounded p-2">
              {error}
            </div>
          )}

          {semanticResults.length > 0 && (
            <div className="bg-gray-900/50 border border-gray-700 rounded-lg p-3 space-y-2">
              <div className="text-xs text-gray-400 uppercase">Semantic Results</div>
              {semanticResults.map((result, idx) => (
                <div key={`${result.id || idx}`} className="text-sm text-gray-200 border-t border-gray-700 pt-2">
                  {result.content}
                </div>
              ))}
            </div>
          )}

          {loading && (
            <div className="text-sm text-gray-400">Loading session history...</div>
          )}

          {!loading && filteredMessages.length === 0 && (
            <div className="text-sm text-gray-500">No messages found.</div>
          )}

          {!loading && filteredMessages.length > 0 && (
            <div className="space-y-3">
              {filteredMessages.map((message, idx) => (
                <div key={idx} className="border border-gray-700 rounded-lg p-3 bg-gray-900/40">
                  <div className="flex items-center justify-between text-xs text-gray-400 mb-2">
                    <span className={`px-2 py-0.5 rounded-full ${message.role === 'user' ? 'bg-cyan-500/20 text-cyan-200' : 'bg-purple-500/20 text-purple-200'}`}>
                      {message.role}
                    </span>
                    {message.timestamp && <span>{new Date(message.timestamp).toLocaleString()}</span>}
                  </div>
                  <div className="text-sm text-gray-200 whitespace-pre-wrap">{normalizeMessageContent(message.content)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
