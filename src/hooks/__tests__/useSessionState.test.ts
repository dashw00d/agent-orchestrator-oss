import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useSessionState } from '../useSessionState'
import * as apiClient from '../../utils/apiClient'
import type { SessionInfo } from '../../utils/apiClient'
import type { SessionEvent } from '../../types/sessions'

// Mock the API client and toast hook
vi.mock('../../utils/apiClient')
vi.mock('../useToast', () => ({
  useToast: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    dismissToast: vi.fn(),
    toasts: [],
  }),
}))

const mockSession1: SessionInfo = {
  sessionKey: 'agent:main:session1',
  label: 'Main Session',
  agentId: 'main',
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T01:00:00.000Z',
}

const mockSession2: SessionInfo = {
  sessionKey: 'agent:worker:session2',
  label: 'Worker Session',
  agentId: 'worker',
  status: 'active',
  createdAt: '2026-01-01T00:30:00.000Z',
  updatedAt: '2026-01-01T01:30:00.000Z',
}

const mockEvent: SessionEvent = {
  sessionKey: 'agent:main:session1',
  timestamp: '2026-01-01T01:00:00.000Z',
  type: 'message',
  content: 'Test message',
}

describe('useSessionState', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    
    // Default mocks
    vi.mocked(apiClient.listSessions).mockResolvedValue([mockSession1, mockSession2])
    vi.mocked(apiClient.getSessionHistory).mockResolvedValue([mockEvent])
    vi.mocked(apiClient.sendToSession).mockResolvedValue(true)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Initial State', () => {
    it('initializes with default empty values', () => {
      const { result } = renderHook(() => useSessionState('unknown', 10000))

      expect(result.current.sessions).toEqual([])
      expect(result.current.selectedSessionKey).toBeNull()
      expect(result.current.isMessageComposerOpen).toBe(false)
      expect(result.current.targetSession).toBeUndefined()
      expect(result.current.compactionHistory).toEqual({})
      expect(result.current.historySession).toBeNull()
      expect(result.current.isHistoryOpen).toBe(false)
      expect(result.current.sessionEvents).toEqual([])
    })

    it('provides all required interface methods', () => {
      const { result } = renderHook(() => useSessionState('unknown', 10000))

      expect(typeof result.current.setSelectedSessionKey).toBe('function')
      expect(typeof result.current.setIsMessageComposerOpen).toBe('function')
      expect(typeof result.current.setTargetSession).toBe('function')
      expect(typeof result.current.setHistorySession).toBe('function')
      expect(typeof result.current.setIsHistoryOpen).toBe('function')
      expect(typeof result.current.refreshSessions).toBe('function')
      expect(typeof result.current.handleSendMessage).toBe('function')
      expect(typeof result.current.handleStopSession).toBe('function')
      expect(typeof result.current.updateCompactionHistory).toBe('function')
      expect(typeof result.current.mergeSessionsWithPending).toBe('function')
    })

    it('loads compaction history from localStorage', () => {
      const compactionData = {
        'agent:main:session1': { count: 5, lastCompactionAt: '2026-01-01T00:00:00.000Z' },
      }
      localStorage.setItem('agent-orchestrator-compaction-history', JSON.stringify(compactionData))

      const { result } = renderHook(() => useSessionState('unknown', 10000))

      expect(result.current.compactionHistory).toEqual(compactionData)
    })

    it('handles corrupted compaction history in localStorage', () => {
      localStorage.setItem('agent-orchestrator-compaction-history', 'invalid-json')

      const { result } = renderHook(() => useSessionState('unknown', 10000))

      expect(result.current.compactionHistory).toEqual({})
    })
  })

  describe('Session Loading', () => {
    it('refreshes sessions list', async () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      await act(async () => {
        await result.current.refreshSessions()
      })

      expect(apiClient.listSessions).toHaveBeenCalled()
      expect(result.current.sessions).toEqual([mockSession1, mockSession2])
    })

    it('respects session limit parameter', async () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      await act(async () => {
        await result.current.refreshSessions(50)
      })

      expect(apiClient.listSessions).toHaveBeenCalledWith(50)
    })

    it('uses default limit when not specified', async () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      await act(async () => {
        await result.current.refreshSessions()
      })

      expect(apiClient.listSessions).toHaveBeenCalledWith(100)
    })

    it('handles session loading error', async () => {
      vi.mocked(apiClient.listSessions).mockRejectedValue(new Error('API Error'))

      const { result } = renderHook(() => useSessionState('healthy', 10000))

      await act(async () => {
        await result.current.refreshSessions()
      })

      expect(result.current.sessions).toEqual([])
    })

    it('auto-selects first session when sessions load', async () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      await act(async () => {
        await result.current.refreshSessions()
      })

      await waitFor(() => {
        expect(result.current.selectedSessionKey).toBe('agent:main:session1')
      })
    })

    it('clears selected session when sessions list becomes empty', async () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      await act(async () => {
        await result.current.refreshSessions()
      })

      await waitFor(() => {
        expect(result.current.selectedSessionKey).toBe('agent:main:session1')
      })

      vi.mocked(apiClient.listSessions).mockResolvedValue([])

      await act(async () => {
        await result.current.refreshSessions()
      })

      await waitFor(() => {
        expect(result.current.selectedSessionKey).toBeNull()
      })
    })

    it('maintains selection if selected session still exists', async () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      await act(async () => {
        await result.current.refreshSessions()
      })

      act(() => {
        result.current.setSelectedSessionKey('agent:worker:session2')
      })

      await act(async () => {
        await result.current.refreshSessions()
      })

      expect(result.current.selectedSessionKey).toBe('agent:worker:session2')
    })

    it('resets to first session if selected session disappears', async () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      await act(async () => {
        await result.current.refreshSessions()
      })

      act(() => {
        result.current.setSelectedSessionKey('agent:worker:session2')
      })

      vi.mocked(apiClient.listSessions).mockResolvedValue([mockSession1])

      await act(async () => {
        await result.current.refreshSessions()
      })

      await waitFor(() => {
        expect(result.current.selectedSessionKey).toBe('agent:main:session1')
      })
    })
  })

  describe('Session Selection', () => {
    it('allows changing selected session', () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      act(() => {
        result.current.setSelectedSessionKey('agent:worker:session2')
      })

      expect(result.current.selectedSessionKey).toBe('agent:worker:session2')
    })

    it('allows clearing selected session', () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      act(() => {
        result.current.setSelectedSessionKey('agent:main:session1')
      })
      act(() => {
        result.current.setSelectedSessionKey(null)
      })

      expect(result.current.selectedSessionKey).toBeNull()
    })
  })

  describe('Message Composer', () => {
    it('opens message composer', () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      act(() => {
        result.current.setIsMessageComposerOpen(true)
      })

      expect(result.current.isMessageComposerOpen).toBe(true)
    })

    it('closes message composer', () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      act(() => {
        result.current.setIsMessageComposerOpen(true)
      })
      act(() => {
        result.current.setIsMessageComposerOpen(false)
      })

      expect(result.current.isMessageComposerOpen).toBe(false)
    })

    it('sets target session', () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      act(() => {
        result.current.setTargetSession('agent:main:session1')
      })

      expect(result.current.targetSession).toBe('agent:main:session1')
    })

    it('sends message to session', async () => {
      vi.mocked(apiClient.sendToSession).mockResolvedValue(true)

      const { result } = renderHook(() => useSessionState('healthy', 10000))

      await act(async () => {
        await result.current.handleSendMessage('agent:main:session1', 'Test message')
      })

      expect(apiClient.sendToSession).toHaveBeenCalledWith('agent:main:session1', 'Test message')
    })

    it('handles send message failure', async () => {
      vi.mocked(apiClient.sendToSession).mockResolvedValue(false)

      const { result } = renderHook(() => useSessionState('healthy', 10000))

      await act(async () => {
        await result.current.handleSendMessage('agent:main:session1', 'Test message')
      })

      expect(apiClient.sendToSession).toHaveBeenCalled()
    })
  })

  describe('Session History', () => {
    it('opens history modal with session', () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      act(() => {
        result.current.setHistorySession(mockSession1)
        result.current.setIsHistoryOpen(true)
      })

      expect(result.current.historySession).toEqual(mockSession1)
      expect(result.current.isHistoryOpen).toBe(true)
    })

    it('closes history modal', () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      act(() => {
        result.current.setHistorySession(mockSession1)
        result.current.setIsHistoryOpen(true)
      })
      act(() => {
        result.current.setIsHistoryOpen(false)
        result.current.setHistorySession(null)
      })

      expect(result.current.historySession).toBeNull()
      expect(result.current.isHistoryOpen).toBe(false)
    })
  })

  describe('Stop Session', () => {
    it('stops a session', async () => {
      vi.mocked(apiClient.sendToSession).mockResolvedValue(true)

      const { result } = renderHook(() => useSessionState('healthy', 10000))

      await act(async () => {
        await result.current.handleStopSession('agent:main:session1')
      })

      expect(apiClient.sendToSession).toHaveBeenCalledWith('agent:main:session1', '/stop')
    })

    it('handles stop session failure', async () => {
      vi.mocked(apiClient.sendToSession).mockResolvedValue(false)

      const { result } = renderHook(() => useSessionState('healthy', 10000))

      await act(async () => {
        await result.current.handleStopSession('agent:main:session1')
      })

      expect(apiClient.sendToSession).toHaveBeenCalled()
    })
  })

  describe('Compaction History', () => {
    it('updates compaction history', () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      act(() => {
        result.current.updateCompactionHistory('agent:main:session1', {
          count: 5,
          lastCompactionAt: '2026-01-01T00:00:00.000Z',
        })
      })

      expect(result.current.compactionHistory).toEqual({
        'agent:main:session1': { count: 5, lastCompactionAt: '2026-01-01T00:00:00.000Z' },
      })
    })

    it('persists compaction history to localStorage', () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      act(() => {
        result.current.updateCompactionHistory('agent:main:session1', {
          count: 5,
          lastCompactionAt: '2026-01-01T00:00:00.000Z',
        })
      })

      const saved = localStorage.getItem('agent-orchestrator-compaction-history')
      expect(JSON.parse(saved!)).toEqual({
        'agent:main:session1': { count: 5, lastCompactionAt: '2026-01-01T00:00:00.000Z' },
      })
    })

    it('merges multiple compaction updates', () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      act(() => {
        result.current.updateCompactionHistory('agent:main:session1', { count: 5 })
      })
      act(() => {
        result.current.updateCompactionHistory('agent:worker:session2', { count: 3 })
      })

      expect(result.current.compactionHistory).toEqual({
        'agent:main:session1': { count: 5 },
        'agent:worker:session2': { count: 3 },
      })
    })
  })

  describe('Merge Sessions with Pending', () => {
    it('merges sessions with pending optimistic updates', () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      const sessions = [mockSession1, mockSession2]
      const merged = result.current.mergeSessionsWithPending(sessions)

      expect(merged).toEqual(sessions)
    })
  })

  describe('Callback Stability', () => {
    it('maintains stable callback references', () => {
      const { result, rerender } = renderHook(() => useSessionState('healthy', 10000))

      const firstRefresh = result.current.refreshSessions
      const firstSend = result.current.handleSendMessage
      const firstStop = result.current.handleStopSession

      rerender()

      expect(result.current.refreshSessions).toBe(firstRefresh)
      expect(result.current.handleSendMessage).toBe(firstSend)
      expect(result.current.handleStopSession).toBe(firstStop)
    })
  })

  describe('Gateway Status Integration', () => {
    it('handles offline gateway status', async () => {
      const { result } = renderHook(() => useSessionState('offline', 10000))

      await act(async () => {
        await result.current.refreshSessions()
      })

      // Should still attempt to refresh
      expect(apiClient.listSessions).toHaveBeenCalled()
    })

    it('handles healthy gateway status', async () => {
      const { result } = renderHook(() => useSessionState('healthy', 10000))

      await act(async () => {
        await result.current.refreshSessions()
      })

      expect(apiClient.listSessions).toHaveBeenCalled()
      expect(result.current.sessions).toEqual([mockSession1, mockSession2])
    })
  })
})
