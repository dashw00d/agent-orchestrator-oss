/**
 * LayoutControls - Global controls for dashboard layout customization
 * 
 * Provides quick actions for managing panel visibility:
 * - Collapse All - Hide all panels for minimal view
 * - Expand All - Show all panels (default state)
 * - Reset Layout - Return to default configuration
 * 
 * Appears as a floating button group in the bottom-left corner.
 * Useful for quickly switching between focused and overview modes.
 * 
 * @param collapsed - Current collapse state for all panels
 * @param onCollapseAll - Callback to collapse all panels
 * @param onExpandAll - Callback to expand all panels
 * @param onReset - Callback to reset layout to defaults
 * 
 * @example
 * ```tsx
 * const { collapsed, collapseAll, expandAll, resetLayout } = usePanelLayout();
 * 
 * <LayoutControls
 *   collapsed={collapsed}
 *   onCollapseAll={collapseAll}
 *   onExpandAll={expandAll}
 *   onReset={resetLayout}
 * />
 * ```
 */

import { PanelLayoutState } from '../hooks/usePanelLayout';

interface LayoutControlsProps {
  collapsed: PanelLayoutState;
  onCollapseAll: () => void;
  onExpandAll: () => void;
  onReset: () => void;
}

export function LayoutControls({ collapsed, onCollapseAll, onExpandAll, onReset }: LayoutControlsProps) {
  // Check if all panels are collapsed
  const allCollapsed = Object.values(collapsed).every((val) => val === true);
  
  // Check if layout is at defaults
  const isDefault = Object.values(collapsed).every((val) => val === false);

  return (
    <div className="fixed bottom-6 left-6 z-40 flex flex-col gap-2">
      {/* Collapse All button */}
      {!allCollapsed && (
        <button
          onClick={onCollapseAll}
          className="group flex items-center gap-2 px-3 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg transition-all shadow-lg"
          title="Collapse all panels"
        >
          <svg className="w-4 h-4 text-gray-400 group-hover:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
          <span className="text-sm text-gray-300 group-hover:text-white">Collapse All</span>
        </button>
      )}

      {/* Expand All button */}
      {allCollapsed && (
        <button
          onClick={onExpandAll}
          className="group flex items-center gap-2 px-3 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg transition-all shadow-lg"
          title="Expand all panels"
        >
          <svg className="w-4 h-4 text-gray-400 group-hover:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
          </svg>
          <span className="text-sm text-gray-300 group-hover:text-white">Expand All</span>
        </button>
      )}

      {/* Reset Layout button */}
      {!isDefault && (
        <button
          onClick={onReset}
          className="group flex items-center gap-2 px-3 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg transition-all shadow-lg"
          title="Reset to default layout"
        >
          <svg className="w-4 h-4 text-gray-400 group-hover:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span className="text-sm text-gray-300 group-hover:text-white">Reset Layout</span>
        </button>
      )}
    </div>
  );
}
