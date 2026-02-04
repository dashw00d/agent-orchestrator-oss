import { useState, useEffect, useCallback } from 'react'
import type { NavSection } from '../components/Sidebar'

const ACTIVE_VIEW_KEY = 'agent-orchestrator-active-section'
const SIDEBAR_COLLAPSED_KEY = 'agent-orchestrator-sidebar-collapsed'

/**
 * Load last active nav section from localStorage
 */
function loadActiveSection(): NavSection {
  try {
    const saved = localStorage.getItem(ACTIVE_VIEW_KEY)
    if (saved && ['overview', 'tasks', 'sessions', 'autonomy', 'config'].includes(saved)) {
      return saved as NavSection
    }
    // Migration from old view keys
    const legacySaved = localStorage.getItem('dashboard-active-tab') || localStorage.getItem('agent-orchestrator-active-view')
    if (legacySaved === 'ops') return 'sessions'
    if (legacySaved === 'tasks') return 'tasks'
    if (legacySaved === 'autonomy') return 'autonomy'
  } catch (err) {
    console.error('Failed to load active section from localStorage:', err)
  }
  return 'overview'
}

function loadSidebarCollapsed(): boolean {
  try {
    const saved = localStorage.getItem(SIDEBAR_COLLAPSED_KEY)
    return saved === 'true'
  } catch {
    return false
  }
}

export interface UIState {
  // Navigation
  activeSection: NavSection
  setActiveSection: (section: NavSection) => void
  sidebarCollapsed: boolean
  setSidebarCollapsed: (collapsed: boolean) => void
  mobileNavOpen: boolean
  setMobileNavOpen: (open: boolean) => void

  // Modal states
  isHelpOpen: boolean
  setIsHelpOpen: (open: boolean) => void
  isShortcutsHelpOpen: boolean
  setIsShortcutsHelpOpen: (open: boolean) => void
  isSettingsOpen: boolean
  setIsSettingsOpen: (open: boolean) => void
  isCommandPaletteOpen: boolean
  setIsCommandPaletteOpen: (open: boolean) => void
  isGlobalSearchOpen: boolean
  setIsGlobalSearchOpen: (open: boolean) => void

  // Loading/refresh states
  loading: boolean
  setLoading: (loading: boolean) => void
  isRefreshing: boolean
  setIsRefreshing: (refreshing: boolean) => void
  lastUpdate: Date | null
  setLastUpdate: (date: Date | null) => void
  secondsUntilRefresh: number
  setSecondsUntilRefresh: (seconds: number) => void

  // Notification states
  previousBlockerCount: number
  setPreviousBlockerCount: (count: number) => void
}

/**
 * Custom hook for managing UI state (navigation, modals, loading states)
 * 
 * Responsibilities:
 * - Manage active navigation section
 * - Track sidebar collapse state
 * - Control modal visibility
 * - Track loading and refresh states
 * - Persist UI preferences to localStorage
 * 
 * @returns {UIState} UI state and management functions
 */
export function useUIState(): UIState {
  const [activeSection, setActiveSectionState] = useState<NavSection>(loadActiveSection())
  const [sidebarCollapsed, setSidebarCollapsedState] = useState(loadSidebarCollapsed())
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const [isShortcutsHelpOpen, setIsShortcutsHelpOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false)
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
  const [secondsUntilRefresh, setSecondsUntilRefresh] = useState(10)
  const [previousBlockerCount, setPreviousBlockerCount] = useState(0)

  /**
   * Set active section and persist to localStorage
   */
  const setActiveSection = useCallback((section: NavSection) => {
    setActiveSectionState(section)
  }, [])

  /**
   * Set sidebar collapsed state and persist to localStorage
   */
  const setSidebarCollapsed = useCallback((collapsed: boolean) => {
    setSidebarCollapsedState(collapsed)
  }, [])

  // Persist active section to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_VIEW_KEY, activeSection)
    } catch (err) {
      console.error('Failed to save active section to localStorage:', err)
    }
  }, [activeSection])

  // Persist sidebar state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(sidebarCollapsed))
    } catch (err) {
      console.error('Failed to save sidebar state:', err)
    }
  }, [sidebarCollapsed])

  return {
    activeSection,
    setActiveSection,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileNavOpen,
    setMobileNavOpen,
    isHelpOpen,
    setIsHelpOpen,
    isShortcutsHelpOpen,
    setIsShortcutsHelpOpen,
    isSettingsOpen,
    setIsSettingsOpen,
    isCommandPaletteOpen,
    setIsCommandPaletteOpen,
    isGlobalSearchOpen,
    setIsGlobalSearchOpen,
    loading,
    setLoading,
    isRefreshing,
    setIsRefreshing,
    lastUpdate,
    setLastUpdate,
    secondsUntilRefresh,
    setSecondsUntilRefresh,
    previousBlockerCount,
    setPreviousBlockerCount,
  }
}
