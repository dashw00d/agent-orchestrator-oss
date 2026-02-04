import { useState, useEffect, useRef, useCallback } from 'react'
import { testConnection } from '../utils/apiClient'
import { useToast } from './useToast'

export type ConnectionHealth = 'healthy' | 'degraded' | 'disconnected'
export type GatewayStatus = 'unknown' | 'healthy' | 'offline'

export interface ServiceWorkerStatus {
  registered: boolean
  updateAvailable: boolean
  offline: boolean
  error: string | null
}

export interface ConnectionState {
  connectionHealth: ConnectionHealth
  consecutiveFailures: number
  gatewayStatus: GatewayStatus
  checkGatewayHealth: () => Promise<void>
  setConnectionHealth: (health: ConnectionHealth) => void
  setConsecutiveFailures: (count: number) => void
  incrementFailures: () => void
  resetFailures: () => void
}

/**
 * Custom hook for managing connection health and gateway status
 * 
 * Responsibilities:
 * - Track connection health (healthy/degraded/disconnected)
 * - Monitor Gateway availability
 * - Count consecutive failures
 * - Service worker status tracking
 * 
 * @returns {ConnectionState} Connection state and management functions
 */
export function useConnectionState(): ConnectionState {
  const [connectionHealth, setConnectionHealth] = useState<ConnectionHealth>('healthy')
  const [consecutiveFailures, setConsecutiveFailures] = useState(0)
  const [gatewayStatus, setGatewayStatus] = useState<GatewayStatus>('unknown')

  const gatewayCheckedRef = useRef(false)
  const gatewayOfflineNotifiedRef = useRef(false)
  const toast = useToast()

  /**
   * Check gateway health and update status
   */
  const checkGatewayHealth = useCallback(async () => {
    try {
      const result = await testConnection()
      if (!result.ok) {
        setGatewayStatus('offline')
        if (!gatewayOfflineNotifiedRef.current) {
          toast.warning('Gateway unavailable (sessions/cron disabled)', 5000)
          gatewayOfflineNotifiedRef.current = true
        }
        return
      }
      setGatewayStatus('healthy')
      gatewayOfflineNotifiedRef.current = false
    } catch (err) {
      console.error('Gateway health check failed:', err)
      setGatewayStatus('offline')
      if (!gatewayOfflineNotifiedRef.current) {
        toast.warning('Gateway unavailable (sessions/cron disabled)', 5000)
        gatewayOfflineNotifiedRef.current = true
      }
    }
  }, [toast])

  /**
   * Increment consecutive failure count
   */
  const incrementFailures = useCallback(() => {
    setConsecutiveFailures((prev) => prev + 1)
  }, [])

  /**
   * Reset consecutive failure count
   */
  const resetFailures = useCallback(() => {
    setConsecutiveFailures(0)
  }, [])

  // Initial gateway health check on mount
  useEffect(() => {
    if (gatewayCheckedRef.current) return
    gatewayCheckedRef.current = true

    checkGatewayHealth()
  }, [checkGatewayHealth])

  return {
    connectionHealth,
    consecutiveFailures,
    gatewayStatus,
    checkGatewayHealth,
    setConnectionHealth,
    setConsecutiveFailures,
    incrementFailures,
    resetFailures,
  }
}
