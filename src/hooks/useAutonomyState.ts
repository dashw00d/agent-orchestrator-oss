import { useState, useCallback, useEffect, useRef } from 'react'
import {
  listCheckpoints,
  listBlockers as listAutonomyBlockers,
  listOverrides,
  listPatterns,
  listEscalations,
  readRecoveryStrategies,
  readEscalationRules,
  listAuditEvents,
  writeAuditEvent,
  writeOverrideDirective,
  createBlocker,
} from '../utils/apiClient'
import type {
  Checkpoint,
  Blocker as AutonomyBlocker,
  OverrideDirective,
  PatternDocument,
  EscalationEvent,
  RecoveryStrategy,
  EscalationRules,
  AuditEvent,
} from '../types/autonomy'
import { getCachedAutonomyState, syncAutonomyCache } from '../utils/autonomyCache'
import { useToast } from './useToast'

const ESCALATION_DISMISS_KEY = 'agent-orchestrator-escalation-dismissed'

export interface AutonomyState {
  checkpoints: Checkpoint[]
  blockers: AutonomyBlocker[]
  overrides: OverrideDirective[]
  patterns: PatternDocument[]
  escalations: EscalationEvent[]
  recoveryStrategies: RecoveryStrategy[]
  escalationRules: EscalationRules | null
  auditEvents: AuditEvent[]
  lastSync: Date | null
  loading: boolean
  dismissedEscalations: Set<string>
  setCheckpoints: React.Dispatch<React.SetStateAction<Checkpoint[]>>
  setBlockers: React.Dispatch<React.SetStateAction<AutonomyBlocker[]>>
  setOverrides: React.Dispatch<React.SetStateAction<OverrideDirective[]>>
  setPatterns: React.Dispatch<React.SetStateAction<PatternDocument[]>>
  setEscalations: React.Dispatch<React.SetStateAction<EscalationEvent[]>>
  setAuditEvents: React.Dispatch<React.SetStateAction<AuditEvent[]>>
  refreshAutonomy: (force?: boolean) => Promise<void>
  handleDismissEscalation: (id: string) => void
  handleOverrideWrite: (directive: OverrideDirective) => Promise<void>
  handleCreateBlocker: (values: {
    title: string
    description: string
    severity: 'low' | 'medium' | 'high' | 'critical'
    taskId?: string
  }) => Promise<void>
  addCheckpoint: (checkpoint: Checkpoint) => void
}

function loadDismissedEscalations(): Set<string> {
  try {
    const saved = localStorage.getItem(ESCALATION_DISMISS_KEY)
    if (saved) {
      const parsed = JSON.parse(saved)
      if (Array.isArray(parsed)) {
        return new Set(parsed.filter((id) => typeof id === 'string'))
      }
    }
  } catch (err) {
    console.error('Failed to load dismissed escalations:', err)
  }
  return new Set()
}

/**
 * Custom hook for managing autonomy state (checkpoints, blockers, overrides, patterns, escalations)
 * 
 * Responsibilities:
 * - Load and cache autonomy data (checkpoints, blockers, overrides, patterns, escalations)
 * - Manage escalation dismissal state
 * - Handle override directive creation
 * - Create blockers and audit events
 * - Sync with cache periodically
 * - Track recovery strategies and escalation rules
 * 
 * @param refreshInterval - Polling interval in milliseconds
 * @returns {AutonomyState} Autonomy state and management functions
 */
export function useAutonomyState(refreshInterval: number): AutonomyState {
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([])
  const [blockers, setBlockers] = useState<AutonomyBlocker[]>([])
  const [overrides, setOverrides] = useState<OverrideDirective[]>([])
  const [patterns, setPatterns] = useState<PatternDocument[]>([])
  const [escalations, setEscalations] = useState<EscalationEvent[]>([])
  const [recoveryStrategies, setRecoveryStrategies] = useState<RecoveryStrategy[]>([])
  const [escalationRules, setEscalationRules] = useState<EscalationRules | null>(null)
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([])
  const [lastSync, setLastSync] = useState<Date | null>(null)
  const [loading, setLoading] = useState(false)
  const [dismissedEscalations, setDismissedEscalations] = useState<Set<string>>(
    loadDismissedEscalations()
  )

  const cacheHydratedRef = useRef(false)
  const lastAutonomyFetchRef = useRef(0)

  const toast = useToast()

  /**
   * Hydrate from cache on mount
   */
  useEffect(() => {
    if (cacheHydratedRef.current) return
    cacheHydratedRef.current = true
    getCachedAutonomyState()
      .then((cached) => {
        if (cached.checkpoints.length) setCheckpoints(cached.checkpoints)
        if (cached.blockers.length) setBlockers(cached.blockers)
        if (cached.overrides.length) setOverrides(cached.overrides)
        if (cached.patterns.length) setPatterns(cached.patterns)
        if (cached.escalations.length) setEscalations(cached.escalations)
        if (cached.recoveryStrategies.length) setRecoveryStrategies(cached.recoveryStrategies)
        if (cached.auditEvents.length) setAuditEvents(cached.auditEvents)
      })
      .catch(() => {
        // Cache optional; ignore failures
      })
  }, [])

  /**
   * Refresh autonomy data from API
   */
  const refreshAutonomy = useCallback(
    async (force = false, signal?: AbortSignal) => {
      const now = Date.now()
      const MIN_INTERVAL = 15000 // 15 seconds minimum between fetches

      if (!force && now - lastAutonomyFetchRef.current < MIN_INTERVAL) {
        return
      }
      lastAutonomyFetchRef.current = now

      setLoading(true)
      try {
        const [
          checkpointList,
          blockerList,
          overrideList,
          patternList,
          escalationList,
          recoveryList,
          rules,
          auditList,
        ] = await Promise.all([
          listCheckpoints(signal),
          listAutonomyBlockers(signal),
          listOverrides(signal),
          listPatterns(signal),
          listEscalations(signal),
          readRecoveryStrategies(signal),
          readEscalationRules(undefined, signal),
          listAuditEvents(signal),
        ])

        if (signal?.aborted) return

        setCheckpoints(checkpointList)
        setBlockers(blockerList)
        setOverrides(overrideList)
        setPatterns(patternList)
        setEscalations(escalationList)
        setRecoveryStrategies(recoveryList ?? [])
        setEscalationRules(rules)
        setAuditEvents(auditList)
        setLastSync(new Date())

        // Sync to cache in background
        syncAutonomyCache({
          checkpoints: checkpointList,
          blockers: blockerList,
          overrides: overrideList,
          patterns: patternList,
          escalations: escalationList,
          recoveryStrategies: recoveryList ?? [],
          auditEvents: auditList,
        }).catch(() => {
          // Cache is best-effort
        })
      } catch (err) {
        console.warn('Failed to refresh autonomy data:', err)
      } finally {
        setLoading(false)
      }
    },
    []
  )

  /**
   * Dismiss an escalation notification
   */
  const handleDismissEscalation = useCallback(
    (id: string) => {
      setDismissedEscalations((prev) => {
        const next = new Set(prev)
        next.add(id)
        try {
          localStorage.setItem(ESCALATION_DISMISS_KEY, JSON.stringify(Array.from(next)))
        } catch (err) {
          console.error('Failed to persist dismissed escalations:', err)
        }
        return next
      })

      const escalation = escalations.find((event) => event.escalationId === id)
      if (escalation) {
        const auditEvent: AuditEvent = {
          id: `escalation-dismissed-${id}-${Date.now()}`,
          type: 'escalation_dismissed',
          createdAt: new Date().toISOString(),
          actor: 'human',
          taskId: escalation.taskId,
          escalationId: escalation.escalationId,
          message: 'Escalation notification dismissed',
        }
        writeAuditEvent(auditEvent)
          .then((auditResult) => {
            if (auditResult.ok) {
              setAuditEvents((prev) => [auditEvent, ...prev])
            }
          })
          .catch(() => {
            // audit is best-effort
          })
      }
    },
    [escalations]
  )

  /**
   * Write an override directive
   */
  const handleOverrideWrite = useCallback(
    async (directive: OverrideDirective) => {
      const result = await writeOverrideDirective(directive)
      if (result.ok) {
        setOverrides((prev) => {
          const next = prev.filter((item) => item.taskId !== directive.taskId)
          next.unshift(directive)
          return next
        })
        const auditEvent: AuditEvent = {
          id: `override-${directive.taskId}-${Date.now()}`,
          type: 'override',
          createdAt: new Date().toISOString(),
          actor: 'human',
          taskId: directive.taskId,
          message: `Override ${directive.action} issued`,
          details: { action: directive.action },
        }
        writeAuditEvent(auditEvent)
          .then((auditResult) => {
            if (auditResult.ok) {
              setAuditEvents((prev) => [auditEvent, ...prev])
            }
          })
          .catch(() => {
            // audit is best-effort
          })
        const modeLabel = result.mode === 'file_write' ? 'workspace' : 'agent'
        toast.success(`Override sent via ${modeLabel}`, 3000)
      } else {
        toast.error(result.error ? `Override failed: ${result.error}` : 'Override failed', 5000)
      }
    },
    [toast]
  )

  /**
   * Create a new blocker
   */
  const handleCreateBlocker = useCallback(
    async (values: {
      title: string
      description: string
      severity: 'low' | 'medium' | 'high' | 'critical'
      taskId?: string
    }) => {
      const created = await createBlocker(values)
      if (!created) {
        toast.error('Failed to create blocker', 4000)
        return
      }
      setBlockers((prev) => [created, ...prev])
      toast.success('Blocker created', 2500)
    },
    [toast]
  )

  /**
   * Add a checkpoint to the list (used after dispatch)
   */
  const addCheckpoint = useCallback((checkpoint: Checkpoint) => {
    setCheckpoints((prev) => {
      const next = prev.filter((entry) => entry.taskId !== checkpoint.taskId)
      next.unshift(checkpoint)
      return next
    })
  }, [])

  /**
   * Periodic autonomy refresh
   */
  useEffect(() => {
    if (refreshInterval === 0) return

    const controller = new AbortController()

    const interval = setInterval(() => {
      refreshAutonomy(false, controller.signal)
    }, refreshInterval)

    return () => {
      controller.abort()
      clearInterval(interval)
    }
  }, [refreshInterval, refreshAutonomy])

  return {
    checkpoints,
    blockers,
    overrides,
    patterns,
    escalations,
    recoveryStrategies,
    escalationRules,
    auditEvents,
    lastSync,
    loading,
    dismissedEscalations,
    setCheckpoints,
    setBlockers,
    setOverrides,
    setPatterns,
    setEscalations,
    setAuditEvents,
    refreshAutonomy,
    handleDismissEscalation,
    handleOverrideWrite,
    handleCreateBlocker,
    addCheckpoint,
  }
}
