import { useEffect, useState } from 'react'
import type { ServiceWorkerStatus } from '../utils/serviceWorkerUtils'
import { swManager } from '../utils/serviceWorkerUtils'

interface PWAInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface Props {
  swStatus: ServiceWorkerStatus
}

/**
 * PWA status indicator and install prompt
 * Shows offline status, update availability, and install button
 */
export function PWAStatusIndicator({ swStatus }: Props) {
  const [installPrompt, setInstallPrompt] = useState<PWAInstallPromptEvent | null>(null)
  const [isInstalled, setIsInstalled] = useState(false)

  // Listen for beforeinstallprompt event
  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault()
      setInstallPrompt(e as PWAInstallPromptEvent)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)

    // Check if already installed
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true)
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    }
  }, [])

  // Handle install button click
  const handleInstall = async () => {
    if (!installPrompt) return

    try {
      await installPrompt.prompt()
      const choice = await installPrompt.userChoice

      if (choice.outcome === 'accepted') {
        setIsInstalled(true)
      } else {
      }

      setInstallPrompt(null)
    } catch (error) {
      console.error('[PWA] Install prompt failed:', error)
    }
  }

  // Handle update button click
  const handleUpdate = () => {
    swManager.update()
  }

  return (
    <div className="flex items-center gap-2">
      {/* Offline Indicator */}
      {swStatus.offline && (
        <div className="flex items-center gap-1.5 px-2 py-1 bg-yellow-900/20 border border-yellow-700 rounded text-xs text-yellow-400">
          <div className="w-1.5 h-1.5 bg-yellow-500 rounded-full" />
          <span>Offline</span>
        </div>
      )}

      {/* Update Available */}
      {swStatus.updateAvailable && (
        <button
          onClick={handleUpdate}
          className="flex items-center gap-1.5 px-2 py-1 bg-green-900/20 border border-green-700 hover:bg-green-900/30 rounded text-xs text-green-400 transition-colors focus:outline-none focus:ring-2 focus:ring-green-400"
          title="Update to the latest version"
        >
          <span>🔄</span>
          <span>Update</span>
        </button>
      )}

      {/* Install Button (PWA) */}
      {installPrompt && !isInstalled && (
        <button
          onClick={handleInstall}
          className="flex items-center gap-1.5 px-2 py-1 bg-cyan-900/20 border border-cyan-700 hover:bg-cyan-900/30 rounded text-xs text-cyan-400 transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-400"
          title="Install as app"
        >
          <span>📱</span>
          <span>Install</span>
        </button>
      )}

      {/* Service Worker Status (Dev Only) */}
      {import.meta.env.DEV && swStatus.registered && (
        <div className="flex items-center gap-1.5 px-2 py-1 bg-gray-700 border border-gray-600 rounded text-xs text-gray-400">
          <div className="w-1.5 h-1.5 bg-green-500 rounded-full" />
          <span>SW Active</span>
        </div>
      )}
    </div>
  )
}
