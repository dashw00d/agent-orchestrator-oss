import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useConnectionState } from '../useConnectionState'
import * as apiClient from '../../utils/apiClient'

// Mock the API client and toast hook
vi.mock('../../utils/apiClient', () => ({
  testConnection: vi.fn(),
}))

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

describe('useConnectionState', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Default mock - successful connection
    vi.mocked(apiClient.testConnection).mockResolvedValue({ ok: true })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Initial State', () => {
    it('initializes with default values', () => {
      const { result } = renderHook(() => useConnectionState())

      expect(result.current.connectionHealth).toBe('healthy')
      expect(result.current.consecutiveFailures).toBe(0)
      expect(result.current.gatewayStatus).toBe('unknown')
    })

    it('provides all required interface methods', () => {
      const { result } = renderHook(() => useConnectionState())

      expect(typeof result.current.checkGatewayHealth).toBe('function')
      expect(typeof result.current.setConnectionHealth).toBe('function')
      expect(typeof result.current.setConsecutiveFailures).toBe('function')
      expect(typeof result.current.incrementFailures).toBe('function')
      expect(typeof result.current.resetFailures).toBe('function')
    })
  })

  describe('Gateway Health Check', () => {
    it('sets gateway status to healthy on successful connection', async () => {
      vi.mocked(apiClient.testConnection).mockResolvedValue({ ok: true })

      const { result } = renderHook(() => useConnectionState())

      await act(async () => {
        await result.current.checkGatewayHealth()
      })

      await waitFor(() => {
        expect(result.current.gatewayStatus).toBe('healthy')
      })
    })

    it('sets gateway status to offline on failed connection', async () => {
      vi.mocked(apiClient.testConnection).mockResolvedValue({ ok: false })

      const { result } = renderHook(() => useConnectionState())

      await act(async () => {
        await result.current.checkGatewayHealth()
      })

      await waitFor(() => {
        expect(result.current.gatewayStatus).toBe('offline')
      })
    })

    it('sets gateway status to offline on error', async () => {
      vi.mocked(apiClient.testConnection).mockRejectedValue(new Error('Connection failed'))

      const { result } = renderHook(() => useConnectionState())

      await act(async () => {
        await result.current.checkGatewayHealth()
      })

      await waitFor(() => {
        expect(result.current.gatewayStatus).toBe('offline')
      })
    })

    it('checks gateway health on mount', async () => {
      vi.mocked(apiClient.testConnection).mockResolvedValue({ ok: true })

      renderHook(() => useConnectionState())

      await waitFor(() => {
        expect(apiClient.testConnection).toHaveBeenCalled()
      })
    })

    it('only checks gateway health once on mount', async () => {
      vi.mocked(apiClient.testConnection).mockResolvedValue({ ok: true })

      const { rerender } = renderHook(() => useConnectionState())

      // Rerender multiple times
      rerender()
      rerender()
      rerender()

      await waitFor(() => {
        expect(apiClient.testConnection).toHaveBeenCalledTimes(1)
      })
    })
  })

  describe('Connection Health Management', () => {
    it('allows setting connection health directly', () => {
      const { result } = renderHook(() => useConnectionState())

      act(() => {
        result.current.setConnectionHealth('degraded')
      })

      expect(result.current.connectionHealth).toBe('degraded')
    })

    it('allows setting connection health to disconnected', () => {
      const { result } = renderHook(() => useConnectionState())

      act(() => {
        result.current.setConnectionHealth('disconnected')
      })

      expect(result.current.connectionHealth).toBe('disconnected')
    })

    it('allows setting connection health back to healthy', () => {
      const { result } = renderHook(() => useConnectionState())

      act(() => {
        result.current.setConnectionHealth('degraded')
      })
      act(() => {
        result.current.setConnectionHealth('healthy')
      })

      expect(result.current.connectionHealth).toBe('healthy')
    })
  })

  describe('Failure Counter Management', () => {
    it('increments consecutive failures', () => {
      const { result } = renderHook(() => useConnectionState())

      act(() => {
        result.current.incrementFailures()
      })

      expect(result.current.consecutiveFailures).toBe(1)
    })

    it('increments failures multiple times', () => {
      const { result } = renderHook(() => useConnectionState())

      act(() => {
        result.current.incrementFailures()
        result.current.incrementFailures()
        result.current.incrementFailures()
      })

      expect(result.current.consecutiveFailures).toBe(3)
    })

    it('resets consecutive failures to zero', () => {
      const { result } = renderHook(() => useConnectionState())

      act(() => {
        result.current.incrementFailures()
        result.current.incrementFailures()
      })
      act(() => {
        result.current.resetFailures()
      })

      expect(result.current.consecutiveFailures).toBe(0)
    })

    it('allows setting consecutive failures directly', () => {
      const { result } = renderHook(() => useConnectionState())

      act(() => {
        result.current.setConsecutiveFailures(5)
      })

      expect(result.current.consecutiveFailures).toBe(5)
    })

    it('allows resetting failures after direct set', () => {
      const { result } = renderHook(() => useConnectionState())

      act(() => {
        result.current.setConsecutiveFailures(10)
      })
      act(() => {
        result.current.resetFailures()
      })

      expect(result.current.consecutiveFailures).toBe(0)
    })
  })

  describe('Integration Scenarios', () => {
    it('tracks multiple failures before disconnection', () => {
      const { result } = renderHook(() => useConnectionState())

      act(() => {
        result.current.incrementFailures()
        result.current.setConnectionHealth('degraded')
      })

      expect(result.current.consecutiveFailures).toBe(1)
      expect(result.current.connectionHealth).toBe('degraded')

      act(() => {
        result.current.incrementFailures()
      })

      expect(result.current.consecutiveFailures).toBe(2)

      act(() => {
        result.current.incrementFailures()
        result.current.setConnectionHealth('disconnected')
      })

      expect(result.current.consecutiveFailures).toBe(3)
      expect(result.current.connectionHealth).toBe('disconnected')
    })
  })
})
