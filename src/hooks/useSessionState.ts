import { useState, useCallback, useEffect, useRef } from 'react'
import { listSessions, getSessionHistory, sendToSession, type SessionInfo } from '../utils/apiClient'
import type { SessionEvent } from '../types/sessions'
import { useToast } from './useToast'

export type CompactionInfo = { count: number; lastCompactionAt?: string }

const COMPACTION_STORAGE_KEY = 'agent-orchestrator-compaction-history'

export interface SessionState {
  sessions: SessionInfo[]
  selectedSessionKey: string | null
  isMessageComposerOpen: boolean
  targetSession: string | undefined
  compactionHistory: Record<string, CompactionInfo>
  historySession: SessionInfo | null
  isHistoryOpen: boolean
  sessionEvents: SessionEvent[]
  setSelectedSessionKey: (key: string | null) => void
  setIsMessageComposerOpen: (open: boolean) => void
  setTargetSession: (session: string | undefined) => void
  setHistorySession: (session: SessionInfo | null) => void
  setIsHistoryOpen: (open: boolean) => void
  refreshSessions: (limit?: number) => Promise<void>
  handleSendMessage: (sessionKey: string, message: string) => Promise<void>
  handleStopSession: (sessionKey: string) => Promise<void>
  updateCompactionHistory: (sessionKey: string, info: CompactionInfo) => void
  mergeSessionsWithPending: (nextSessions: SessionInfo[]) => SessionInfo[]
}

function loadCompactionHistory(): Record<string, CompactionInfo> {
  try {
    const saved = localStorage.getItem(COMPACTION_STORAGE_KEY)
    if (saved) {
      return JSON.parse(saved) as Record<string, CompactionInfo>
    }
  } catch (err) {
    console.error('Failed to load compaction history:', err)
  }
  return {}
}

/**
 * Custom hook for managing session state and operations
 * 
 * Responsibilities:
 * - Load and manage active sessions
 * - Track selected session
 * - Manage session history and events
 * - Handle message sending to sessions
 * - Track compaction history for sessions
 * - Poll for session updates
 * 
 * @param gatewayStatus - Current gateway connection status
 * @param refreshInterval - Polling interval in milliseconds
 * @returns {SessionState} Session state and management functions
 */
export function useSessionState(
  gatewayStatus: 'unknown' | 'healthy' | 'offline',
  refreshInterval: number
): SessionState {
  const [sessions, setSessions] = useState<SessionInfo[]>([])
  const [selectedSessionKey, setSelectedSessionKey] = useState<string | null>(null)
  const [isMessageComposerOpen, setIsMessageComposerOpen] = useState(false)
  const [targetSession, setTargetSession] = useState<string | undefined>()
  const [compactionHistory, setCompactionHistory] = useState<Record<string, CompactionInfo>>(
    loadCompactionHistory()
  )
  const [historySession, setHistorySession] = useState<SessionInfo | null>(null)
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)
  const [sessionEvents, setSessionEvents] = useState<SessionEvent[]>([])

  const pendingSessionUpdatesRef = useRef<Record<string, SessionInfo>>({})
  const sessionHistoryPollRef = useRef<number | null>(null)

  const toast = useToast()

  /**
   * Auto-select first session when sessions load
   */
  useEffect(() => {
    if (!sessions.length) {
      if (selectedSessionKey !== null) {
        setSelectedSessionKey(null)
      }
      return
    }
    if (selectedSessionKey && sessions.some((session) => session.sessionKey === selectedSessionKey)) {
      return
    }
    setSelectedSessionKey(sessions[0].sessionKey)
  }, [sessions, selectedSessionKey])

  /**
   * Merge pending optimistic updates with fetched sessions
   */
  const mergeSessionsWithPending = useCallback((nextSessions: SessionInfo[]) => {
    const pending = pendingSessionUpdatesRef.current
    const merged = nextSessions.map((session) => {
      const optimistic = pending[session.sessionKey]
      if (!optimistic) return session
      const optimisticTime = optimistic.updatedAt ? new Date(optimistic.updatedAt).getTime() : 0
      const sessionTime = session.updatedAt ? new Date(session.updatedAt).getTime() : 0
      if (optimisticTime > sessionTime) {
        return { ...session, ...optimistic }
      }
      delete pending[session.sessionKey]
      return session
    })

    Object.entries(pending).forEach(([sessionKey, optimistic]) => {
      const exists = merged.some((session) => session.sessionKey === sessionKey)
      if (!exists) {
        merged.push(optimistic)
      }
    })

    return merged
  }, [])

  /**
   * Refresh sessions list
   */
  const refreshSessions = useCallback(
    async (limit = 50, signal?: AbortSignal) => {
      if (gatewayStatus === 'offline') return

      try {
        const nextSessions = await listSessions(limit, { throwOnError: true, signal })
        const merged = mergeSessionsWithPending(nextSessions)
        setSessions(merged)
      } catch (err) {
        console.warn('Failed to fetch sessions:', err)
      }
    },
    [gatewayStatus, mergeSessionsWithPending]
  )

  /**
   * Send a message to a session
   */
  const handleSendMessage = useCallback(
    async (sessionKey: string, message: string) => {
      try {
        await sendToSession(sessionKey, message)
        toast.success('Message sent', 2000)
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to send message'
        toast.error(errorMsg, 4000)
      }
    },
    [toast]
  )

  /**
   * Send stop signal to a session
   */
  const handleStopSession = useCallback(
    async (sessionKey: string) => {
      try {
        const result = await sendToSession(sessionKey, 'stop')
        if (!result.ok) {
          toast.error(result.error || 'Failed to stop session', 4000)
          return
        }
        toast.success('Stop signal sent', 2500)
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to stop session'
        toast.error(errorMsg, 4000)
      }
    },
    [toast]
  )

  /**
   * Update compaction history for a session
   */
  const updateCompactionHistory = useCallback((sessionKey: string, info: CompactionInfo) => {
    setCompactionHistory((prev) => {
      const next = { ...prev, [sessionKey]: info }
      try {
        localStorage.setItem(COMPACTION_STORAGE_KEY, JSON.stringify(next))
      } catch (err) {
        console.error('Failed to persist compaction history:', err)
      }
      return next
    })
  }, [])

  /**
   * Poll for session history to build activity feed
   */
  useEffect(() => {
    if (sessionHistoryPollRef.current) {
      clearInterval(sessionHistoryPollRef.current)
      sessionHistoryPollRef.current = null
    }
    if (gatewayStatus === 'offline') {
      return
    }
    if (sessions.length === 0) {
      setSessionEvents([])
      return
    }

    const pollInterval = Math.max(5000, refreshInterval)
    const controller = new AbortController()

    const poll = async () => {
      const activeSessions = [...sessions]
        .sort((a, b) => {
          const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0
          const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0
          return bTime - aTime
        })
        .slice(0, 6)

      try {
        const histories = await Promise.all(
          activeSessions.map((session) => getSessionHistory(session.sessionKey, 20, { signal: controller.signal }))
        )
        if (controller.signal.aborted) return
        const events: SessionEvent[] = []
        activeSessions.forEach((session, idx) => {
          histories[idx].forEach((message) => {
            events.push({
              sessionKey: session.sessionKey,
              role: message.role,
              content: message.content,
              timestamp: message.timestamp || session.updatedAt,
            })
          })
        })
        events.sort((a, b) => {
          const aTime = a.timestamp ? new Date(a.timestamp).getTime() : 0
          const bTime = b.timestamp ? new Date(b.timestamp).getTime() : 0
          return bTime - aTime
        })
        setSessionEvents(events.slice(0, 200))
      } catch (error) {
        console.warn('Session history poll failed:', error)
      }
    }

    poll()
    if (sessionHistoryPollRef.current) {
      clearInterval(sessionHistoryPollRef.current)
    }
    sessionHistoryPollRef.current = window.setInterval(poll, pollInterval)

    return () => {
      controller.abort()
      if (sessionHistoryPollRef.current) {
        clearInterval(sessionHistoryPollRef.current)
      }
    }
  }, [sessions, refreshInterval, gatewayStatus])

  return {
    sessions,
    selectedSessionKey,
    isMessageComposerOpen,
    targetSession,
    compactionHistory,
    historySession,
    isHistoryOpen,
    sessionEvents,
    setSelectedSessionKey,
    setIsMessageComposerOpen,
    setTargetSession,
    setHistorySession,
    setIsHistoryOpen,
    refreshSessions,
    handleSendMessage,
    handleStopSession,
    updateCompactionHistory,
    mergeSessionsWithPending,
  }
}
