import { useEffect, useState, useCallback, useRef, lazy, Suspense, useMemo } from 'react'
import {
  fetchState,
  listAgents,
  syncOfflineQueue,
} from './utils/apiClient'
import { MessageComposer } from './components/MessageComposer'
import { SessionHistoryModal } from './components/SessionHistoryModal'
import { registerServiceWorker } from './utils/serviceWorkerUtils'
import type { Blocker } from './types/state'
import type { AgentInfo } from './types/agents'
import ErrorBoundary from './components/ErrorBoundary'
import {
  OverviewErrorFallback,
  TasksErrorFallback,
  SessionsErrorFallback,
  AutonomyErrorFallback,
  ConfigErrorFallback,
} from './components/SectionErrorFallbacks'
import type { DashboardSettings } from './components/SettingsPanel'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { useBlockerAlert } from './hooks/useBlockerAlert'
import { useTheme } from './hooks/useTheme'
import { MobileNav } from './components/MobileNav'
import { ToastContainer } from './components/Toast'
import { useToast } from './hooks/useToast'
import { EscalationNotifications } from './components/EscalationNotifications'
import { Sidebar } from './components/Sidebar'
import { DashboardHeader } from './components/DashboardHeader'
import { OverviewPage } from './components/OverviewPage'
import { TasksPage } from './components/TasksPage'
import { SessionsPage } from './components/SessionsPage'
import { ConfigPage } from './components/ConfigPage'
import { PerformanceMonitor, ProfiledComponent } from './components/PerformanceMonitor'
import { OfflineIndicator } from './components/OfflineIndicator'
import { PendingOperations } from './components/PendingOperations'

// Import custom hooks for state management
import { useConnectionState } from './hooks/useConnectionState'
import { useProjectState } from './hooks/useProjectState'
import { useTaskState } from './hooks/useTaskState'
import { useSessionState } from './hooks/useSessionState'
import { useAutonomyState } from './hooks/useAutonomyState'
import { useUIState } from './hooks/useUIState'

// Lazy load components that aren't needed on initial render
const HelpModal = lazy(() => import('./components/HelpModal').then(m => ({ default: m.HelpModal })))
const KeyboardShortcutsHelp = lazy(() => import('./components/KeyboardShortcutsHelp').then(m => ({ default: m.KeyboardShortcutsHelp })))
const SettingsPanel = lazy(() => import('./components/SettingsPanel').then(m => ({ default: m.SettingsPanel })))
const CommandPalette = lazy(() => import('./components/CommandPalette').then(m => ({ default: m.CommandPalette })))
const GlobalSearch = lazy(() => import('./components/GlobalSearch'))
const AutonomyDashboard = lazy(() => import('./components/AutonomyDashboard').then(m => ({ default: m.AutonomyDashboard })))

/**
 * Loading fallback for lazy-loaded components
 */
function LazyLoadingFallback() {
  return (
    <div className="flex items-center justify-center p-4">
      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-cyan-500"></div>
    </div>
  )
}

/**
 * Load settings from localStorage with fallback to defaults
 */
function loadSettings(): DashboardSettings {
  const defaults: DashboardSettings = {
    refreshInterval: 10000,
    theme: 'dark',
    soundEnabled: true,
    notificationsEnabled: true,
    performanceMonitoring: false,
    virtualScrolling: false,
  }

  try {
    const saved = localStorage.getItem('dashboard-settings')
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<DashboardSettings>
      return { ...defaults, ...parsed }
    }
  } catch (err) {
    console.error('Failed to load settings from localStorage:', err)
  }

  return defaults
}

function App() {
  // Local state (not managed by hooks)
  const [blockers, setBlockers] = useState<Blocker[]>([])
  const [agents, setAgents] = useState<AgentInfo[]>([])
  const [agentsLoading, setAgentsLoading] = useState(false)
  const [settings, setSettings] = useState<DashboardSettings>(loadSettings())
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [showPendingOperations, setShowPendingOperations] = useState(false)

  // Refs for internal tracking
  const initialRefreshRef = useRef(false)

  // Custom hooks for state management
  const connectionState = useConnectionState()
  const projectState = useProjectState()
  const taskState = useTaskState(projectState.activeProjectId)
  const sessionState = useSessionState(connectionState.gatewayStatus, settings.refreshInterval)
  const autonomyState = useAutonomyState(settings.refreshInterval)
  const uiState = useUIState()

  // Initialize theme system (applies CSS variables for accent colors)
  useTheme()

  // Toast notifications
  const toast = useToast()

  // Memoize derived state to prevent unnecessary recalculations
  const reviewTaskCount = useMemo(() => 
    taskState.tasks.filter((task) => task.status === 'review').length, 
    [taskState.tasks]
  )

  const activeSessions = useMemo(() => 
    sessionState.sessions.filter(s => s.updatedAt && Date.now() - new Date(s.updatedAt).getTime() < 5 * 60 * 1000),
    [sessionState.sessions]
  )

  // Blocker alert sound (plays when new blockers appear)
  const { testAlert, isSupported: isAudioSupported } = useBlockerAlert(blockers.length, {
    soundEnabled: settings.soundEnabled,
  })

  // Use previousBlockerCount from uiState
  const previousBlockerCount = uiState.previousBlockerCount
  const setPreviousBlockerCount = uiState.setPreviousBlockerCount

  // Settings change handler with toast notification
  const handleSettingsChange = useCallback((newSettings: DashboardSettings) => {
    setSettings(newSettings)
    toast.success('Settings saved', 2000)
  }, [toast])

  // Manual refresh handler - calls all hook refresh methods
  const handleRefresh = useCallback(async () => {
    uiState.setIsRefreshing(true)
    try {
      await Promise.all([
        projectState.refreshProjects(),
        projectState.activeProjectId ? taskState.refreshTasks(projectState.activeProjectId) : Promise.resolve(),
        sessionState.refreshSessions(),
        autonomyState.refreshAutonomy(),
      ])
      uiState.setLastUpdate(new Date())
      toast.success('Data refreshed', 2000)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Refresh failed'
      toast.error(message, 4000)
    } finally {
      uiState.setIsRefreshing(false)
    }
  }, [projectState, taskState, sessionState, autonomyState, uiState, toast])

  // Gateway health check
  const handleCheckGatewayHealth = useCallback(async () => {
    await connectionState.checkGatewayHealth()
  }, [connectionState])

  // Fetch build state
  const fetchBuildState = useCallback(async () => {
    try {
      const buildState = await fetchState()
      setBlockers(buildState.blockers || [])
    } catch (err) {
      console.error('Failed to fetch state:', err)
      connectionState.incrementFailures()
    }
  }, [connectionState])

  // Fetch agents list
  const fetchAgents = useCallback(async () => {
    if (agentsLoading) return
    setAgentsLoading(true)
    try {
      const agentList = await listAgents()
      setAgents(agentList)
    } catch (err) {
      console.error('Failed to fetch agents:', err)
    } finally {
      setAgentsLoading(false)
    }
  }, [agentsLoading])

  // Monitor online/offline status
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      toast.success('Connection restored', 2000)
      // Trigger queue sync
      syncOfflineQueue().catch(console.error)
    }
    
    const handleOffline = () => {
      setIsOnline(false)
      toast.warning('Working offline', 2000)
    }
    
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [toast])

  // Initial data load
  useEffect(() => {
    if (initialRefreshRef.current) return
    initialRefreshRef.current = true

    const init = async () => {
      uiState.setLoading(true)
      try {
        await Promise.all([
          handleCheckGatewayHealth(),
          fetchBuildState(),
          projectState.refreshProjects(),
          sessionState.refreshSessions(),
          autonomyState.refreshAutonomy(),
          fetchAgents(),
        ])
        uiState.setLastUpdate(new Date())
      } catch (err) {
        console.error('Initial load failed:', err)
      } finally {
        uiState.setLoading(false)
      }
    }

    init()
  }, [])

  // Periodic refresh
  useEffect(() => {
    const interval = settings.refreshInterval
    if (!interval || interval <= 0) return

    const timer = setInterval(() => {
      if (!uiState.isRefreshing) {
        handleRefresh()
      }
    }, interval)

    return () => clearInterval(timer)
  }, [settings.refreshInterval, uiState.isRefreshing, handleRefresh])

  // Countdown timer for next refresh
  useEffect(() => {
    const interval = settings.refreshInterval
    if (!interval || interval <= 0) return

    const timer = setInterval(() => {
      const current = uiState.secondsUntilRefresh
      if (current <= 1) {
        uiState.setSecondsUntilRefresh(Math.floor(interval / 1000))
      } else {
        uiState.setSecondsUntilRefresh(current - 1)
      }
    }, 1000)

    return () => clearInterval(timer)
  }, [settings.refreshInterval, uiState])

  // Service worker registration
  useEffect(() => {
    registerServiceWorker()
  }, [])

  // Handle Escape key to close modals
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (uiState.isHelpOpen) uiState.setIsHelpOpen(false)
        if (uiState.isShortcutsHelpOpen) uiState.setIsShortcutsHelpOpen(false)
        if (uiState.isSettingsOpen) uiState.setIsSettingsOpen(false)
        if (uiState.isCommandPaletteOpen) uiState.setIsCommandPaletteOpen(false)
        if (uiState.isGlobalSearchOpen) uiState.setIsGlobalSearchOpen(false)
      }
    }

    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [uiState])

  // Blocker alert: Play sound and show notification when new blockers appear
  useEffect(() => {
    if (previousBlockerCount === 0 && blockers.length > 0) {
      setPreviousBlockerCount(blockers.length)
      return
    }

    if (blockers.length > previousBlockerCount) {
      if (settings.soundEnabled) {
        playBlockerAlertSound()
      }

      if (settings.notificationsEnabled && 'Notification' in window && Notification.permission === 'granted') {
        const shouldNotify = document.hidden || !document.hasFocus()

        if (shouldNotify) {
          const notification = new Notification('⚠️ Agent Blocked', {
            body: `${blockers.length} blocker${blockers.length === 1 ? '' : 's'} need human input`,
            icon: '/favicon.ico',
            tag: 'agent-blocker',
            requireInteraction: true,
            silent: false
          })

          notification.onclick = () => {
            window.focus()
            notification.close()
            const blockerBanner = document.querySelector('[aria-label*="blocker"]')
            if (blockerBanner) {
              blockerBanner.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }
          }
        }
      }

      flashTabTitle()
    }

    setPreviousBlockerCount(blockers.length)
  }, [blockers.length, previousBlockerCount, settings.soundEnabled, settings.notificationsEnabled])

  // Sound generator for blocker alerts
  const playBlockerAlertSound = () => {
    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)()
      const times = [0, 0.15, 0.3]
      const frequencies = [800, 1000, 800]

      times.forEach((time, idx) => {
        const oscillator = audioContext.createOscillator()
        const gainNode = audioContext.createGain()

        oscillator.connect(gainNode)
        gainNode.connect(audioContext.destination)

        oscillator.frequency.value = frequencies[idx]
        oscillator.type = 'sine'

        gainNode.gain.setValueAtTime(0, audioContext.currentTime + time)
        gainNode.gain.linearRampToValueAtTime(0.3, audioContext.currentTime + time + 0.01)
        gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + time + 0.1)

        oscillator.start(audioContext.currentTime + time)
        oscillator.stop(audioContext.currentTime + time + 0.1)
      })
    } catch (err) {
      console.warn('Failed to play blocker alert sound:', err)
    }
  }

  // Flash tab title to draw attention
  const flashTabTitle = () => {
    const originalTitle = document.title
    const alertTitle = '⚠️ BLOCKER - Agent Orchestrator'
    let flashCount = 0
    const maxFlashes = 6

    const flashInterval = setInterval(() => {
      document.title = flashCount % 2 === 0 ? alertTitle : originalTitle
      flashCount++

      if (flashCount >= maxFlashes) {
        clearInterval(flashInterval)
        document.title = originalTitle
      }
    }, 800)

    const handleFocus = () => {
      clearInterval(flashInterval)
      document.title = originalTitle
      window.removeEventListener('focus', handleFocus)
    }
    window.addEventListener('focus', handleFocus)
  }

  // Request notification permission
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission()
    }
  }, [])

  // Keyboard shortcuts
  useKeyboardShortcuts({
    onAction: useCallback((action) => {
      switch (action) {
        case 'switchToTasks':
          uiState.setActiveSection('tasks')
          break
        case 'switchToOps':
          uiState.setActiveSection('sessions')
          break
        case 'switchToAutonomy':
          uiState.setActiveSection('autonomy')
          break
        case 'refresh':
          handleRefresh()
          break
        case 'toggleHelp':
          uiState.setIsShortcutsHelpOpen(true)
          break
        case 'focusSearch':
          uiState.setIsGlobalSearchOpen(true)
          break
      }
    }, [uiState, handleRefresh]),
    enabled: true
  })

  // Render
  if (uiState.loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-500"></div>
      </div>
    )
  }

  return (
    <ErrorBoundary>
      {settings.performanceMonitoring && <PerformanceMonitor enabled={settings.performanceMonitoring} />}
      <div className="h-screen flex flex-col bg-gray-900 text-gray-100">
        <DashboardHeader
          connectionHealth={connectionState.connectionHealth}
          consecutiveFailures={connectionState.consecutiveFailures}
          lastUpdate={uiState.lastUpdate}
          gatewayStatus={connectionState.gatewayStatus}
          secondsUntilRefresh={uiState.secondsUntilRefresh}
          isRefreshing={uiState.isRefreshing}
          refreshInterval={settings.refreshInterval}
          onRefresh={() => handleRefresh()}
          onOpenSettings={() => uiState.setIsSettingsOpen(true)}
          onOpenSearch={() => uiState.setIsGlobalSearchOpen(true)}
          onOpenHelp={() => uiState.setIsHelpOpen(true)}
          onToggleSidebar={() => uiState.setSidebarCollapsed(!uiState.sidebarCollapsed)}
        />

        <div className="flex flex-1 overflow-hidden">
          <Sidebar
            activeSection={uiState.activeSection}
            onNavigate={uiState.setActiveSection}
            collapsed={uiState.sidebarCollapsed}
            onToggle={() => uiState.setSidebarCollapsed(!uiState.sidebarCollapsed)}
            badges={{
              tasks: reviewTaskCount || undefined,
              sessions: activeSessions.length || undefined,
              blockers: blockers.length || undefined,
              review: reviewTaskCount || undefined,
            }}
          />

          <main className="flex-1 overflow-auto">
            <ProfiledComponent id="main-content" enabled={settings.performanceMonitoring ?? false}>
              {uiState.activeSection === 'overview' && (
                <ErrorBoundary fallback={OverviewErrorFallback} sectionName="Overview">
                  <OverviewPage
                    tasks={taskState.tasks}
                    sessions={sessionState.sessions}
                    agents={agents}
                    blockers={blockers}
                    escalations={autonomyState.escalations}
                    gatewayStatus={connectionState.gatewayStatus}
                    onNavigate={uiState.setActiveSection}
                  />
                </ErrorBoundary>
              )}

              {uiState.activeSection === 'tasks' && (
                <ErrorBoundary fallback={TasksErrorFallback} sectionName="Tasks">
                  <TasksPage
                    tasks={taskState.tasks}
                    projects={projectState.projects}
                    activeProjectId={projectState.activeProjectId}
                    activeProject={projectState.activeProject}
                    phases={projectState.projectPhases}
                    roles={projectState.projectRoles}
                    prompts={projectState.projectPrompts}
                    agents={agents}
                    projectLoading={projectState.projectLoading}
                    virtualScrolling={settings.virtualScrolling}
                    onSelectProject={projectState.setActiveProjectId}
                    onCreateProject={projectState.handleCreateProject}
                    onEditProject={() => uiState.setActiveSection('config')}
                    onCreateTask={taskState.handleCreateTask}
                    onUpdateTask={taskState.handleUpdateTask}
                    onDeleteTask={taskState.handleDeleteTask}
                    onAddNote={taskState.handleAddNote}
                    onCreateBlocker={autonomyState.handleCreateBlocker}
                    onDispatchTask={(task, role, model) => 
                      taskState.handleDispatchTask(task, role, model, {
                        activeProject: projectState.activeProject,
                        projectPrompts: projectState.projectPrompts,
                        agents,
                        onCheckpointCreated: autonomyState.addCheckpoint
                      })
                    }
                    onApproveTask={taskState.handleApproveTask}
                    onRequestChanges={taskState.handleRequestChanges}
                  />
                </ErrorBoundary>
              )}

              {uiState.activeSection === 'sessions' && (
                <ErrorBoundary fallback={SessionsErrorFallback} sectionName="Sessions">
                  <SessionsPage
                    sessions={sessionState.sessions}
                    sessionEvents={sessionState.sessionEvents}
                    turnLog={[]}
                    selectedSessionKey={sessionState.selectedSessionKey}
                    virtualScrolling={settings.virtualScrolling}
                    onSelectSession={sessionState.setSelectedSessionKey}
                    onSendMessage={(key) => {
                      sessionState.setTargetSession(key)
                      sessionState.setIsMessageComposerOpen(true)
                    }}
                    onViewHistory={(session) => {
                      sessionState.setHistorySession(session)
                      sessionState.setIsHistoryOpen(true)
                    }}
                    onStopSession={sessionState.handleStopSession}
                    compactionHistory={sessionState.compactionHistory}
                    isRefreshing={uiState.isRefreshing}
                  />
                </ErrorBoundary>
              )}

              {uiState.activeSection === 'autonomy' && (
                <ErrorBoundary fallback={AutonomyErrorFallback} sectionName="Autonomy">
                  <Suspense fallback={<LazyLoadingFallback />}>
                    <AutonomyDashboard
                      checkpoints={autonomyState.checkpoints}
                      blockers={autonomyState.blockers}
                      overrides={autonomyState.overrides}
                      patterns={autonomyState.patterns}
                      escalations={autonomyState.escalations}
                      recoveryStrategies={autonomyState.recoveryStrategies}
                      escalationRules={autonomyState.escalationRules}
                      auditEvents={autonomyState.auditEvents}
                      virtualScrolling={settings.virtualScrolling}
                      onWriteOverride={autonomyState.handleOverrideWrite}
                      lastSync={autonomyState.lastSync}
                      loading={autonomyState.loading}
                    />
                  </Suspense>
                </ErrorBoundary>
              )}

              {uiState.activeSection === 'config' && (
                <ErrorBoundary fallback={ConfigErrorFallback} sectionName="Config">
                  <ConfigPage
                    activeProject={projectState.activeProject}
                    phases={projectState.projectPhases}
                    roles={projectState.projectRoles}
                    prompts={projectState.projectPrompts}
                    agents={agents}
                    agentsLoading={agentsLoading}
                    sessions={sessionState.sessions}
                    onSavePhases={projectState.handleSavePhases}
                    onSaveRoles={projectState.handleSaveRoles}
                    onSavePrompts={projectState.handleSavePrompts}
                    onUpdateProject={projectState.handleUpdateProject}
                    onViewHistory={(session) => {
                      sessionState.setHistorySession(session)
                      sessionState.setIsHistoryOpen(true)
                    }}
                  />
                </ErrorBoundary>
              )}
            </ProfiledComponent>
          </main>
        </div>

        {/* Mobile Navigation */}
        <MobileNav
          activeSection={uiState.activeSection}
          onNavigate={uiState.setActiveSection}
          blockerCount={blockers.length}
          reviewCount={reviewTaskCount}
        />

        {/* Modals */}
        {sessionState.isMessageComposerOpen && (
          <MessageComposer
            isOpen={sessionState.isMessageComposerOpen}
            onClose={() => sessionState.setIsMessageComposerOpen(false)}
            sessions={sessionState.sessions}
            targetSession={sessionState.targetSession}
            onMessageSent={async (sessionKey, message) => {
              await sessionState.handleSendMessage(sessionKey, message)
              sessionState.setIsMessageComposerOpen(false)
            }}
          />
        )}

        {sessionState.isHistoryOpen && sessionState.historySession && (
          <SessionHistoryModal
            isOpen={sessionState.isHistoryOpen}
            session={sessionState.historySession}
            onClose={() => {
              sessionState.setIsHistoryOpen(false)
              sessionState.setHistorySession(null)
            }}
          />
        )}

        <Suspense fallback={null}>
          {uiState.isHelpOpen && (
            <HelpModal isOpen={uiState.isHelpOpen} onClose={() => uiState.setIsHelpOpen(false)} />
          )}

          {uiState.isShortcutsHelpOpen && (
            <KeyboardShortcutsHelp
              isOpen={uiState.isShortcutsHelpOpen}
              onClose={() => uiState.setIsShortcutsHelpOpen(false)}
            />
          )}

          {uiState.isSettingsOpen && (
            <SettingsPanel
              isOpen={uiState.isSettingsOpen}
              onClose={() => uiState.setIsSettingsOpen(false)}
              onSettingsChange={handleSettingsChange}
              testAlert={testAlert}
              isAudioSupported={isAudioSupported}
            />
          )}

          {uiState.isCommandPaletteOpen && (
            <CommandPalette
              isOpen={uiState.isCommandPaletteOpen}
              onClose={() => uiState.setIsCommandPaletteOpen(false)}
              tasks={taskState.tasks}
              progress={[]}
              turnLog={[]}
              onNavigate={(target: string) => {
                const section = target as any
                if (['overview', 'tasks', 'sessions', 'autonomy', 'config'].includes(section)) {
                  uiState.setActiveSection(section)
                }
              }}
              onAction={(action: string) => {
                console.log('Command palette action:', action)
              }}
            />
          )}

          {uiState.isGlobalSearchOpen && (
            <GlobalSearch
              isOpen={uiState.isGlobalSearchOpen}
              onClose={() => uiState.setIsGlobalSearchOpen(false)}
              tasks={taskState.tasks}
              progress={[]}
              turnLog={[]}
              blockers={blockers}
            />
          )}
        </Suspense>

        {/* Escalation Notifications */}
        <EscalationNotifications
          escalations={autonomyState.escalations}
          dismissed={autonomyState.dismissedEscalations}
          onDismiss={autonomyState.handleDismissEscalation}
          onOpenAutonomy={() => uiState.setActiveSection('autonomy')}
        />

        {/* Offline Indicator */}
        <OfflineIndicator 
          isOnline={isOnline}
          onShowPending={() => setShowPendingOperations(true)}
        />

        {/* Pending Operations Modal */}
        {showPendingOperations && (
          <PendingOperations
            onClose={() => setShowPendingOperations(false)}
            onProcessQueue={async () => {
              try {
                const result = await syncOfflineQueue()
                toast.success(`Synced ${result.success} operations`, 2000)
                if (result.failed > 0) {
                  toast.error(`${result.failed} operations failed`, 3000)
                }
              } catch (error) {
                toast.error('Failed to sync queue', 3000)
              }
            }}
          />
        )}

        {/* Toast Notifications */}
        <ToastContainer toasts={toast.toasts} onDismiss={toast.dismissToast} />
      </div>
    </ErrorBoundary>
  )
}

export default App
