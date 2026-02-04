import { useState } from 'react'

type ConnectionHealth = 'healthy' | 'degraded' | 'disconnected'

interface ConnectionHealthIndicatorProps {
  health: ConnectionHealth
  consecutiveFailures: number
  lastUpdate: Date | null
}

/**
 * Displays a visual indicator of the dashboard's connection health
 * - Green: Healthy (last refresh successful on first attempt)
 * - Yellow: Degraded (last refresh required retries)
 * - Red: Disconnected (3+ consecutive refresh failures)
 */
export function ConnectionHealthIndicator({ health, consecutiveFailures, lastUpdate }: ConnectionHealthIndicatorProps) {
  const [showTooltip, setShowTooltip] = useState(false)

  const getHealthConfig = () => {
    switch (health) {
      case 'healthy':
        return {
          color: 'bg-green-500',
          text: 'Connected',
          description: 'Dashboard is live and updating normally',
        }
      case 'degraded':
        return {
          color: 'bg-yellow-500',
          text: 'Degraded',
          description: consecutiveFailures > 0
            ? `${consecutiveFailures} refresh ${consecutiveFailures === 1 ? 'failure' : 'failures'} - data may be stale`
            : 'Last refresh required multiple attempts',
        }
      case 'disconnected':
        return {
          color: 'bg-red-500',
          text: 'Disconnected',
          description: `${consecutiveFailures} consecutive failures - dashboard offline`,
        }
    }
  }

  const config = getHealthConfig()
  const timeSinceUpdate = lastUpdate
    ? Math.floor((Date.now() - lastUpdate.getTime()) / 1000)
    : null

  return (
    <div
      className="relative flex items-center gap-2"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      {/* Status dot */}
      <div className="relative">
        <div className={`w-2 h-2 rounded-full ${config.color}`} />
        {/* Pulse animation for degraded/disconnected */}
        {health !== 'healthy' && (
          <div className={`absolute inset-0 w-2 h-2 rounded-full ${config.color} opacity-75 animate-ping`} />
        )}
      </div>

      {/* Status text (desktop only) */}
      <span className="hidden md:inline text-xs text-gray-400">
        {config.text}
      </span>

      {/* Tooltip */}
      {showTooltip && (
        <div className="absolute top-full mt-2 right-0 z-50 w-64 p-3 bg-gray-800 border border-gray-700 rounded-lg shadow-xl">
          <div className="flex items-center gap-2 mb-2">
            <div className={`w-3 h-3 rounded-full ${config.color}`} />
            <span className="text-sm font-semibold text-white">{config.text}</span>
          </div>
          <p className="text-xs text-gray-300 mb-2">{config.description}</p>
          {lastUpdate && (
            <div className="text-xs text-gray-400 border-t border-gray-700 pt-2">
              Last update: {timeSinceUpdate !== null && timeSinceUpdate < 60
                ? `${timeSinceUpdate}s ago`
                : lastUpdate.toLocaleTimeString()}
            </div>
          )}
          {!lastUpdate && (
            <div className="text-xs text-gray-400 border-t border-gray-700 pt-2">
              Waiting for initial connection...
            </div>
          )}
        </div>
      )}
    </div>
  )
}
