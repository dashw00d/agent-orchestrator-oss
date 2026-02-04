import { useState } from 'react';
import { AddBlockerModal } from './AddBlockerModal';
import { TaskEditorModal } from './TaskEditorModal';
import type { Task } from '../types/state';
import type { PhaseDefinition, RoleDefinition } from '../types/projects';
import type { AgentInfo } from '../types/agents';

/**
 * Props for the QuickActions component
 */
interface QuickActionsProps {
  /** Callback to trigger manual dashboard refresh */
  onRefresh: () => void;
  /** Create task callback */
  onCreateTask: (values: Partial<Task>) => void;
  /** Create blocker callback */
  onCreateBlocker: (values: { title: string; description: string; severity: 'low' | 'medium' | 'high' | 'critical'; taskId?: string }) => void;
  /** Active project id (for task creation) */
  projectId?: string | null;
  phases: PhaseDefinition[];
  roles: RoleDefinition[];
  agents?: AgentInfo[];
}

/**
 * QuickActions Component
 * 
 * Floating action button (FAB) that expands to show quick action menu.
 * Provides shortcuts for common operations:
 * - Manual refresh
 * - Add task (opens modal)
 * - Add blocker (opens modal)
 * 
 * Features:
 * - Animated menu expansion with slide-up effect
 * - Backdrop click to close
 * - Main button rotates 45° when open (⚡ → ✕)
 * - Hover tooltips for each action
 * - Color-coded action buttons
 * - Integrates task/blocker creation modals with markdown output
 * 
 * @param onRefresh - Function to call when refresh button clicked
 * @returns A fixed-position floating action button with expandable menu
 * 
 * @example
 * ```tsx
 * <QuickActions
 *   onRefresh={handleRefresh}
 * />
 * ```
 */
export function QuickActions({
  onRefresh,
  onCreateTask,
  onCreateBlocker,
  projectId,
  phases,
  roles,
  agents,
}: QuickActionsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showTooltip, setShowTooltip] = useState<string | null>(null);
  
  // Modal states
  const [showAddTask, setShowAddTask] = useState(false);
  const [showAddBlocker, setShowAddBlocker] = useState(false);

  const toggleMenu = () => setIsOpen(!isOpen);
  const closeMenu = () => setIsOpen(false);

  const handleAction = (action: () => void) => {
    action();
    closeMenu();
  };

  const handleBlockerCreated = (values: { title: string; description: string; severity: 'low' | 'medium' | 'high' | 'critical'; taskId?: string }) => {
    onCreateBlocker(values);
    setShowAddBlocker(false);
  };

  const actions = [
    {
      id: 'refresh',
      label: 'Refresh Now',
      icon: '⟳',
      color: 'cyan',
      onClick: () => handleAction(onRefresh),
    },
    {
      id: 'add-task',
      label: 'Add Task',
      icon: '➕',
      color: 'green',
      onClick: () => handleAction(() => setShowAddTask(true)),
      disabled: !projectId,
    },
    {
      id: 'add-blocker',
      label: 'Add Blocker',
      icon: '⚠️',
      color: 'yellow',
      onClick: () => handleAction(() => setShowAddBlocker(true)),
    },
  ];

  const getColorClasses = (color: string, disabled?: boolean) => {
    const colors = {
      cyan: 'bg-cyan-500 hover:bg-cyan-600',
      green: 'bg-green-500 hover:bg-green-600',
      yellow: 'bg-yellow-500 hover:bg-yellow-600',
    };
    const base = colors[color as keyof typeof colors] || colors.cyan;
    return disabled ? 'bg-gray-600 cursor-not-allowed' : base;
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {/* Action buttons (shown when menu is open) */}
      {isOpen && (
        <div className="flex flex-col gap-2 mb-3 relative z-50">
          {actions.map((action, index) => (
            <div
              key={action.id}
              className="relative"
              style={{
                animation: `slideUp 0.2s ease-out ${index * 0.05}s both`,
              }}
              onMouseEnter={() => setShowTooltip(action.id)}
              onMouseLeave={() => setShowTooltip(null)}
            >
              <button
                onClick={action.onClick}
                className={`${getColorClasses(action.color, action.disabled)} text-white w-12 h-12 rounded-full shadow-lg flex items-center justify-center text-xl transition-all duration-200 hover:scale-110 active:scale-95`}
                aria-label={action.label}
                title={action.disabled ? 'Select a project to add tasks' : action.label}
                disabled={action.disabled}
              >
                {action.icon}
              </button>
              
              {/* Tooltip */}
              {showTooltip === action.id && (
                <div className="absolute right-14 top-1/2 -translate-y-1/2 bg-gray-800 text-white text-sm px-3 py-1.5 rounded whitespace-nowrap shadow-lg">
                  {action.label}
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-2 h-2 bg-gray-800 rotate-45" />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Main FAB button */}
      <button
        onClick={toggleMenu}
        className={`relative z-50 bg-cyan-500 hover:bg-cyan-600 text-white w-14 h-14 rounded-full shadow-xl flex items-center justify-center text-2xl transition-all duration-300 hover:scale-110 active:scale-95 ${
          isOpen ? 'rotate-45' : 'rotate-0'
        }`}
        aria-label={isOpen ? 'Close quick actions' : 'Open quick actions'}
        aria-expanded={isOpen}
      >
        {isOpen ? '✕' : '⚡'}
      </button>

      {/* Backdrop (closes menu when clicked) */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40"
          onClick={closeMenu}
          aria-hidden="true"
        />
      )}

      <style>{`
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>

      {/* Modals */}
      <TaskEditorModal
        isOpen={showAddTask}
        onClose={() => setShowAddTask(false)}
        onSave={(values) => {
          onCreateTask(values);
          setShowAddTask(false);
        }}
        projectId={projectId}
        phases={phases}
        roles={roles}
        agents={agents}
      />
      <AddBlockerModal
        isOpen={showAddBlocker}
        onClose={() => setShowAddBlocker(false)}
        onCreate={handleBlockerCreated}
      />
    </div>
  );
}
