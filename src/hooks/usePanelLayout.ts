/**
 * Custom hook for managing dashboard panel layout preferences
 * 
 * Provides panel collapse/expand state management with localStorage persistence.
 * Allows users to customize their dashboard view by hiding panels they don't need.
 * 
 * @returns Object with collapsed state and toggle functions for each panel
 * 
 * @example
 * ```tsx
 * const { collapsed, togglePanel, resetLayout } = usePanelLayout();
 * 
 * <div>
 *   {!collapsed.taskBoard && <TaskBoard />}
 *   <button onClick={() => togglePanel('taskBoard')}>Toggle Tasks</button>
 * </div>
 * ```
 */

import { useState, useEffect } from 'react';

const STORAGE_KEY = 'agent-orchestrator-panel-layout';

export interface PanelLayoutState {
  taskBoard: boolean;
  activityFeed: boolean;
  liveOps: boolean;
  projectTools: boolean;
  agentStatus: boolean;
  sessionMonitor: boolean;
  approvalQueue: boolean;
  cronJobs: boolean;
  memorySearch: boolean;
  sessionAnalytics: boolean;
  projectConfig: boolean;
  workspaceBrowser: boolean;
}

const DEFAULT_LAYOUT: PanelLayoutState = {
  taskBoard: false,
  activityFeed: false,
  liveOps: false,
  projectTools: false,
  agentStatus: false,
  sessionMonitor: true,
  approvalQueue: true,
  cronJobs: false,
  memorySearch: false,
  sessionAnalytics: false,
  projectConfig: true,
  workspaceBrowser: true,
};

export function usePanelLayout() {
  const [collapsed, setCollapsed] = useState<PanelLayoutState>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Merge with defaults in case new panels were added
        return { ...DEFAULT_LAYOUT, ...parsed };
      }
    } catch (error) {
      console.error('Failed to load panel layout:', error);
    }
    return DEFAULT_LAYOUT;
  });

  // Persist to localStorage whenever layout changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(collapsed));
    } catch (error) {
      console.error('Failed to save panel layout:', error);
    }
  }, [collapsed]);

  const togglePanel = (panel: keyof PanelLayoutState) => {
    setCollapsed((prev) => ({
      ...prev,
      [panel]: !prev[panel],
    }));
  };

  const resetLayout = () => {
    setCollapsed(DEFAULT_LAYOUT);
  };

  const collapseAll = () => {
    setCollapsed({
      taskBoard: true,
      activityFeed: true,
      liveOps: true,
      projectTools: true,
      agentStatus: true,
      sessionMonitor: true,
      approvalQueue: true,
      cronJobs: true,
      memorySearch: true,
      sessionAnalytics: true,
      projectConfig: true,
      workspaceBrowser: true,
    });
  };

  const expandAll = () => {
    setCollapsed(DEFAULT_LAYOUT);
  };

  return {
    collapsed,
    togglePanel,
    resetLayout,
    collapseAll,
    expandAll,
  };
}
