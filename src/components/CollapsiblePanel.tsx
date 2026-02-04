/**
 * CollapsiblePanel - Wrapper component for dashboard sections with collapse/expand functionality
 * 
 * Provides a consistent UI for collapsible panels with:
 * - Header with title and collapse toggle button
 * - Smooth expand/collapse animation
 * - Visual indicator (chevron icon) showing current state
 * - Optional badge for displaying counts or status
 * 
 * @param title - Panel heading text
 * @param collapsed - Whether panel is collapsed
 * @param onToggle - Callback when collapse button clicked
 * @param badge - Optional badge content (e.g., count, status)
 * @param children - Panel content (only rendered when expanded)
 * 
 * @example
 * ```tsx
 * <CollapsiblePanel
 *   title="Task Board"
 *   collapsed={collapsed.taskBoard}
 *   onToggle={() => togglePanel('taskBoard')}
 *   badge={tasks.length}
 * >
 *   <TaskBoard tasks={tasks} />
 * </CollapsiblePanel>
 * ```
 */

import { ReactNode } from 'react';

interface CollapsiblePanelProps {
  title: string;
  collapsed: boolean;
  onToggle: () => void;
  badge?: string | number;
  children: ReactNode;
}

export function CollapsiblePanel({ title, collapsed, onToggle, badge, children }: CollapsiblePanelProps) {
  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 overflow-hidden">
      {/* Header with toggle button */}
      <div
        className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-750 transition-colors"
        onClick={onToggle}
      >
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold text-white">{title}</h2>
          {badge !== undefined && (
            <span className="px-2 py-0.5 text-xs font-medium bg-cyan-500/20 text-cyan-400 rounded-full">
              {badge}
            </span>
          )}
        </div>
        
        {/* Chevron icon */}
        <button
          className="text-gray-400 hover:text-white transition-colors p-1"
          aria-label={collapsed ? 'Expand panel' : 'Collapse panel'}
        >
          <svg
            className={`w-5 h-5 transition-transform duration-200 ${collapsed ? '' : 'rotate-180'}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      {/* Panel content with smooth animation */}
      {!collapsed && (
        <div className="animate-slideDown">
          {children}
        </div>
      )}
    </div>
  );
}
