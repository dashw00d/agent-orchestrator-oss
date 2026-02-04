import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useAutonomyState } from '../useAutonomyState'
import * as apiClient from '../../utils/apiClient'
import * as autonomyCache from '../../utils/autonomyCache'
import type {
  Checkpoint,
  Blocker,
  OverrideDirective,
  PatternDocument,
  EscalationEvent,
  RecoveryStrategy,
  EscalationRules,
  AuditEvent,
} from '../../types/autonomy'

// Mock the API client, toast hook, and autonomy cache
vi.mock('../../utils/apiClient')
vi.mock('../../utils/autonomyCache')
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

const mockCheckpoint: Checkpoint = {
  taskId: 'task-1',
  sessionKey: 'agent:main:session1',
  status: 'in_progress',
  stepsCompleted: [],
  metadata: {
    createdAt: '2026-01-01T00:00:00.000Z',
    lastUpdated: '2026-01-01T01:00:00.000Z',
    totalSteps: 5,
    phase: 'foundation',
    complexity: 'M',
    agentRole: 'implementer',
  },
  confidence: 0.8,
  riskLevel: 'low',
}

const mockBlocker: Blocker = {
  id: 'blocker-1',
  taskId: 'task-1',
  title: 'Test Blocker',
  description: 'Test blocker description',
  severity: 'medium',
  createdAt: '2026-01-01T00:00:00.000Z',
  status: 'open',
}

const mockOverride: OverrideDirective = {
  id: 'override-1',
  taskId: 'task-1',
  directive: 'Test override',
  reason: 'Test reason',
  createdAt: '2026-01-01T00:00:00.000Z',
  createdBy: 'user',
}

const mockPattern: PatternDocument = {
  id: 'pattern-1',
  name: 'Test Pattern',
  description: 'Test pattern description',
  tags: ['test'],
  examples: [],
  createdAt: '2026-01-01T00:00:00.000Z',
}

const mockEscalation: EscalationEvent = {
  id: 'escalation-1',
  taskId: 'task-1',
  severity: 'medium',
  reason: 'Task stalled',
  summary: 'Test escalation',
  status: 'open',
  createdAt: '2026-01-01T00:00:00.000Z',
}

const mockRecoveryStrategy: RecoveryStrategy = {
  id: 'recovery-1',
  name: 'Test Recovery',
  description: 'Test recovery description',
  triggerConditions: [],
  actions: [],
  createdAt: '2026-01-01T00:00:00.000Z',
}

const mockEscalationRules: EscalationRules = {
  thresholds: {
    confidenceBelow: 0.6,
    timeSpentSec: 1800,
  },
  notifications: {
    enabled: true,
  },
}

const mockAuditEvent: AuditEvent = {
  id: 'audit-1',
  type: 'override_created',
  timestamp: '2026-01-01T00:00:00.000Z',
  actor: 'user',
  details: {},
}

describe('useAutonomyState', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    
    // Default mocks
    vi.mocked(apiClient.listCheckpoints).mockResolvedValue([mockCheckpoint])
    vi.mocked(apiClient.listBlockers).mockResolvedValue([mockBlocker])
    vi.mocked(apiClient.listOverrides).mockResolvedValue([mockOverride])
    vi.mocked(apiClient.listPatterns).mockResolvedValue([mockPattern])
    vi.mocked(apiClient.listEscalations).mockResolvedValue([mockEscalation])
    vi.mocked(apiClient.readRecoveryStrategies).mockResolvedValue([mockRecoveryStrategy])
    vi.mocked(apiClient.readEscalationRules).mockResolvedValue(mockEscalationRules)
    vi.mocked(apiClient.listAuditEvents).mockResolvedValue([mockAuditEvent])
    vi.mocked(apiClient.writeOverrideDirective).mockResolvedValue(mockOverride)
    vi.mocked(apiClient.createBlocker).mockResolvedValue(mockBlocker)
    vi.mocked(apiClient.writeAuditEvent).mockResolvedValue(true)
    
    vi.mocked(autonomyCache.getCachedAutonomyState).mockReturnValue(null)
    vi.mocked(autonomyCache.syncAutonomyCache).mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Initial State', () => {
    it('initializes with default empty values', () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      expect(result.current.checkpoints).toEqual([])
      expect(result.current.blockers).toEqual([])
      expect(result.current.overrides).toEqual([])
      expect(result.current.patterns).toEqual([])
      expect(result.current.escalations).toEqual([])
      expect(result.current.recoveryStrategies).toEqual([])
      expect(result.current.escalationRules).toBeNull()
      expect(result.current.auditEvents).toEqual([])
      expect(result.current.lastSync).toBeNull()
      expect(result.current.loading).toBe(false)
      expect(result.current.dismissedEscalations).toEqual(new Set())
    })

    it('provides all required interface methods', () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      expect(typeof result.current.setCheckpoints).toBe('function')
      expect(typeof result.current.setBlockers).toBe('function')
      expect(typeof result.current.setOverrides).toBe('function')
      expect(typeof result.current.setPatterns).toBe('function')
      expect(typeof result.current.setEscalations).toBe('function')
      expect(typeof result.current.setAuditEvents).toBe('function')
      expect(typeof result.current.refreshAutonomy).toBe('function')
      expect(typeof result.current.handleDismissEscalation).toBe('function')
      expect(typeof result.current.handleOverrideWrite).toBe('function')
      expect(typeof result.current.handleCreateBlocker).toBe('function')
      expect(typeof result.current.addCheckpoint).toBe('function')
    })

    it('loads dismissed escalations from localStorage', () => {
      const dismissed = JSON.stringify(['escalation-1', 'escalation-2'])
      localStorage.setItem('agent-orchestrator-escalation-dismissed', dismissed)

      const { result } = renderHook(() => useAutonomyState(10000))

      expect(result.current.dismissedEscalations).toEqual(new Set(['escalation-1', 'escalation-2']))
    })

    it('handles corrupted dismissed escalations in localStorage', () => {
      localStorage.setItem('agent-orchestrator-escalation-dismissed', 'invalid-json')

      const { result } = renderHook(() => useAutonomyState(10000))

      expect(result.current.dismissedEscalations).toEqual(new Set())
    })
  })

  describe('Autonomy Data Loading', () => {
    it('refreshes autonomy data', async () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      await act(async () => {
        await result.current.refreshAutonomy()
      })

      await waitFor(() => {
        expect(result.current.checkpoints).toEqual([mockCheckpoint])
        expect(result.current.blockers).toEqual([mockBlocker])
        expect(result.current.overrides).toEqual([mockOverride])
        expect(result.current.patterns).toEqual([mockPattern])
        expect(result.current.escalations).toEqual([mockEscalation])
        expect(result.current.recoveryStrategies).toEqual([mockRecoveryStrategy])
        expect(result.current.escalationRules).toEqual(mockEscalationRules)
        expect(result.current.auditEvents).toEqual([mockAuditEvent])
      })

      expect(apiClient.listCheckpoints).toHaveBeenCalled()
      expect(apiClient.listBlockers).toHaveBeenCalled()
      expect(apiClient.listOverrides).toHaveBeenCalled()
      expect(apiClient.listPatterns).toHaveBeenCalled()
      expect(apiClient.listEscalations).toHaveBeenCalled()
      expect(apiClient.readRecoveryStrategies).toHaveBeenCalled()
      expect(apiClient.readEscalationRules).toHaveBeenCalled()
      expect(apiClient.listAuditEvents).toHaveBeenCalled()
    })

    it('uses cached data when available', async () => {
      const cachedState = {
        checkpoints: [mockCheckpoint],
        blockers: [mockBlocker],
        overrides: [mockOverride],
        patterns: [mockPattern],
        escalations: [mockEscalation],
        recoveryStrategies: [mockRecoveryStrategy],
        escalationRules: mockEscalationRules,
        auditEvents: [mockAuditEvent],
        lastSync: new Date(),
      }

      vi.mocked(autonomyCache.getCachedAutonomyState).mockReturnValue(cachedState)

      const { result } = renderHook(() => useAutonomyState(10000))

      await act(async () => {
        await result.current.refreshAutonomy()
      })

      await waitFor(() => {
        expect(result.current.checkpoints).toEqual([mockCheckpoint])
      })

      // Should not fetch from API if cache is recent
      expect(apiClient.listCheckpoints).not.toHaveBeenCalled()
    })

    it('forces refresh when force parameter is true', async () => {
      const cachedState = {
        checkpoints: [mockCheckpoint],
        blockers: [mockBlocker],
        overrides: [mockOverride],
        patterns: [mockPattern],
        escalations: [mockEscalation],
        recoveryStrategies: [mockRecoveryStrategy],
        escalationRules: mockEscalationRules,
        auditEvents: [mockAuditEvent],
        lastSync: new Date(),
      }

      vi.mocked(autonomyCache.getCachedAutonomyState).mockReturnValue(cachedState)

      const { result } = renderHook(() => useAutonomyState(10000))

      await act(async () => {
        await result.current.refreshAutonomy(true)
      })

      await waitFor(() => {
        expect(apiClient.listCheckpoints).toHaveBeenCalled()
      })
    })

    it('sets loading state during refresh', async () => {
      let resolveCheckpoints: (value: Checkpoint[]) => void
      vi.mocked(apiClient.listCheckpoints).mockReturnValue(
        new Promise((resolve) => {
          resolveCheckpoints = resolve
        })
      )

      const { result } = renderHook(() => useAutonomyState(10000))

      const refreshPromise = act(async () => {
        await result.current.refreshAutonomy(true)
      })

      await waitFor(() => {
        expect(result.current.loading).toBe(true)
      })

      act(() => {
        resolveCheckpoints!([mockCheckpoint])
      })

      await refreshPromise

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })
    })

    it('handles API errors gracefully', async () => {
      vi.mocked(apiClient.listCheckpoints).mockRejectedValue(new Error('API Error'))

      const { result } = renderHook(() => useAutonomyState(10000))

      await act(async () => {
        await result.current.refreshAutonomy(true)
      })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      // Should not crash, state should remain empty
      expect(result.current.checkpoints).toEqual([])
    })

    it('updates lastSync timestamp after successful refresh', async () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      expect(result.current.lastSync).toBeNull()

      await act(async () => {
        await result.current.refreshAutonomy(true)
      })

      await waitFor(() => {
        expect(result.current.lastSync).toBeInstanceOf(Date)
      })
    })
  })

  describe('Checkpoint Management', () => {
    it('adds a checkpoint', () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      act(() => {
        result.current.addCheckpoint(mockCheckpoint)
      })

      expect(result.current.checkpoints).toContainEqual(mockCheckpoint)
    })

    it('prepends new checkpoint to list', () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      act(() => {
        result.current.setCheckpoints([mockCheckpoint])
      })

      const newCheckpoint = { ...mockCheckpoint, taskId: 'task-2' }

      act(() => {
        result.current.addCheckpoint(newCheckpoint)
      })

      expect(result.current.checkpoints[0]).toEqual(newCheckpoint)
      expect(result.current.checkpoints[1]).toEqual(mockCheckpoint)
    })

    it('allows setting checkpoints directly', () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      const checkpoints = [mockCheckpoint, { ...mockCheckpoint, taskId: 'task-2' }]

      act(() => {
        result.current.setCheckpoints(checkpoints)
      })

      expect(result.current.checkpoints).toEqual(checkpoints)
    })
  })

  describe('Blocker Management', () => {
    it('creates a blocker', async () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      await act(async () => {
        await result.current.handleCreateBlocker({
          title: 'New Blocker',
          description: 'New blocker description',
          severity: 'high',
          taskId: 'task-1',
        })
      })

      expect(apiClient.createBlocker).toHaveBeenCalledWith({
        title: 'New Blocker',
        description: 'New blocker description',
        severity: 'high',
        taskId: 'task-1',
      })

      expect(result.current.blockers).toContainEqual(mockBlocker)
    })

    it('creates audit event on blocker creation', async () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      await act(async () => {
        await result.current.handleCreateBlocker({
          title: 'New Blocker',
          description: 'New blocker description',
          severity: 'high',
          taskId: 'task-1',
        })
      })

      expect(apiClient.writeAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'blocker_created',
          actor: 'user',
        })
      )
    })

    it('handles blocker creation failure', async () => {
      vi.mocked(apiClient.createBlocker).mockResolvedValue(null)

      const { result } = renderHook(() => useAutonomyState(10000))

      await act(async () => {
        await result.current.handleCreateBlocker({
          title: 'New Blocker',
          description: 'New blocker description',
          severity: 'high',
        })
      })

      expect(result.current.blockers).toEqual([])
    })

    it('allows setting blockers directly', () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      const blockers = [mockBlocker, { ...mockBlocker, id: 'blocker-2' }]

      act(() => {
        result.current.setBlockers(blockers)
      })

      expect(result.current.blockers).toEqual(blockers)
    })
  })

  describe('Override Management', () => {
    it('creates an override directive', async () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      await act(async () => {
        await result.current.handleOverrideWrite({
          taskId: 'task-1',
          directive: 'New override',
          reason: 'Test reason',
          createdBy: 'user',
        } as OverrideDirective)
      })

      expect(apiClient.writeOverrideDirective).toHaveBeenCalled()
      expect(result.current.overrides).toContainEqual(mockOverride)
    })

    it('creates audit event on override creation', async () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      await act(async () => {
        await result.current.handleOverrideWrite({
          taskId: 'task-1',
          directive: 'New override',
          reason: 'Test reason',
          createdBy: 'user',
        } as OverrideDirective)
      })

      expect(apiClient.writeAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'override_created',
          actor: 'user',
        })
      )
    })

    it('handles override creation failure', async () => {
      vi.mocked(apiClient.writeOverrideDirective).mockResolvedValue(null)

      const { result } = renderHook(() => useAutonomyState(10000))

      await act(async () => {
        await result.current.handleOverrideWrite({
          taskId: 'task-1',
          directive: 'New override',
          reason: 'Test reason',
          createdBy: 'user',
        } as OverrideDirective)
      })

      expect(result.current.overrides).toEqual([])
    })

    it('allows setting overrides directly', () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      const overrides = [mockOverride, { ...mockOverride, id: 'override-2' }]

      act(() => {
        result.current.setOverrides(overrides)
      })

      expect(result.current.overrides).toEqual(overrides)
    })
  })

  describe('Escalation Management', () => {
    it('dismisses an escalation', () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      act(() => {
        result.current.handleDismissEscalation('escalation-1')
      })

      expect(result.current.dismissedEscalations).toContain('escalation-1')
    })

    it('persists dismissed escalations to localStorage', () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      act(() => {
        result.current.handleDismissEscalation('escalation-1')
      })

      const saved = localStorage.getItem('agent-orchestrator-escalation-dismissed')
      expect(JSON.parse(saved!)).toContain('escalation-1')
    })

    it('allows setting escalations directly', () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      const escalations = [mockEscalation, { ...mockEscalation, id: 'escalation-2' }]

      act(() => {
        result.current.setEscalations(escalations)
      })

      expect(result.current.escalations).toEqual(escalations)
    })

    it('dismisses multiple escalations', () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      act(() => {
        result.current.handleDismissEscalation('escalation-1')
        result.current.handleDismissEscalation('escalation-2')
      })

      expect(result.current.dismissedEscalations).toEqual(new Set(['escalation-1', 'escalation-2']))
    })
  })

  describe('State Setters', () => {
    it('allows setting patterns directly', () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      const patterns = [mockPattern, { ...mockPattern, id: 'pattern-2' }]

      act(() => {
        result.current.setPatterns(patterns)
      })

      expect(result.current.patterns).toEqual(patterns)
    })

    it('allows setting audit events directly', () => {
      const { result } = renderHook(() => useAutonomyState(10000))

      const events = [mockAuditEvent, { ...mockAuditEvent, id: 'audit-2' }]

      act(() => {
        result.current.setAuditEvents(events)
      })

      expect(result.current.auditEvents).toEqual(events)
    })
  })

  describe('Callback Stability', () => {
    it('maintains stable callback references', () => {
      const { result, rerender } = renderHook(() => useAutonomyState(10000))

      const firstRefresh = result.current.refreshAutonomy
      const firstDismiss = result.current.handleDismissEscalation
      const firstOverride = result.current.handleOverrideWrite
      const firstBlocker = result.current.handleCreateBlocker
      const firstAddCheckpoint = result.current.addCheckpoint

      rerender()

      expect(result.current.refreshAutonomy).toBe(firstRefresh)
      expect(result.current.handleDismissEscalation).toBe(firstDismiss)
      expect(result.current.handleOverrideWrite).toBe(firstOverride)
      expect(result.current.handleCreateBlocker).toBe(firstBlocker)
      expect(result.current.addCheckpoint).toBe(firstAddCheckpoint)
    })
  })
})
