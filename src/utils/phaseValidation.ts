import type { PhaseDefinition } from '../types/projects';
import type { Task } from '../types/state';

export interface PhaseValidationResult {
  allowed: boolean;
  reason?: string;
  currentPhaseOrder: number;
  taskPhaseOrder: number;
  phaseGap: number;
}

/**
 * Validate if a task can be dispatched based on phase progression rules
 * 
 * Rule: Tasks can only be dispatched if they are in the current phase
 * or at most 1 phase ahead of the current project phase.
 * 
 * @param task - The task to validate
 * @param currentPhase - The current project phase
 * @param phases - List of phase definitions with order
 * @param maxPhaseGap - Maximum allowed phase gap (default: 1)
 * @returns Validation result with details
 */
export function validateTaskPhase(
  task: Task,
  currentPhase: string | undefined,
  phases: PhaseDefinition[],
  maxPhaseGap: number = 1
): PhaseValidationResult {
  // If no phases defined or no current phase, allow all tasks
  if (!phases.length || !currentPhase) {
    return {
      allowed: true,
      currentPhaseOrder: 0,
      taskPhaseOrder: 0,
      phaseGap: 0,
    };
  }

  // Find phase orders
  const currentPhaseOrder = phases.find(p => p.name === currentPhase)?.order ?? 0;
  const taskPhaseOrder = phases.find(p => p.name === task.phase)?.order ?? 999;

  // Calculate gap
  const phaseGap = taskPhaseOrder - currentPhaseOrder;

  // Task is in current phase or earlier - always allowed
  if (phaseGap <= 0) {
    return {
      allowed: true,
      currentPhaseOrder,
      taskPhaseOrder,
      phaseGap,
    };
  }

  // Task is too far ahead
  if (phaseGap > maxPhaseGap) {
    return {
      allowed: false,
      reason: `Task is in phase "${task.phase}" (order ${taskPhaseOrder}), but project is in "${currentPhase}" (order ${currentPhaseOrder}). Tasks can only be ${maxPhaseGap} phase${maxPhaseGap > 1 ? 's' : ''} ahead.`,
      currentPhaseOrder,
      taskPhaseOrder,
      phaseGap,
    };
  }

  // Task is within acceptable range (1 phase ahead)
  return {
    allowed: true,
    currentPhaseOrder,
    taskPhaseOrder,
    phaseGap,
  };
}

/**
 * Check if a phase is complete (all tasks in that phase are done)
 * 
 * @param phase - The phase name to check
 * @param tasks - All tasks in the project
 * @param projectId - The project ID to filter tasks
 * @returns True if all tasks in the phase are done or if no tasks exist
 */
export function isPhaseComplete(
  phase: string,
  tasks: Task[],
  projectId: string
): boolean {
  const phaseTasks = tasks.filter(
    t => t.projectId === projectId && 
    t.phase === phase && 
    !t.archivedAt
  );

  if (phaseTasks.length === 0) {
    return true; // No tasks in phase = phase complete
  }

  return phaseTasks.every(
    t => t.status === 'done' || t.status === 'completed'
  );
}

/**
 * Get the next phase in sequence
 * 
 * @param currentPhase - The current phase name
 * @param phases - List of phase definitions with order
 * @returns The next phase, or null if already at the end
 */
export function getNextPhase(
  currentPhase: string,
  phases: PhaseDefinition[]
): PhaseDefinition | null {
  const current = phases.find(p => p.name === currentPhase);
  if (!current?.order) return null;

  const nextOrder = current.order + 1;
  return phases.find(p => p.order === nextOrder) ?? null;
}

/**
 * Auto-advance phase if current phase is complete
 * 
 * @param currentPhase - The current phase name
 * @param phases - List of phase definitions with order
 * @param tasks - All tasks in the project
 * @param projectId - The project ID to filter tasks
 * @returns The new phase if advanced, or null if no advancement
 */
export function autoAdvancePhase(
  currentPhase: string | undefined,
  phases: PhaseDefinition[],
  tasks: Task[],
  projectId: string
): string | null {
  if (!currentPhase) return null;

  // Check if current phase is complete
  if (!isPhaseComplete(currentPhase, tasks, projectId)) {
    return null;
  }

  // Get next phase
  const next = getNextPhase(currentPhase, phases);
  if (!next) return null;

  return next.name;
}

/**
 * Get phase statistics for a project
 */
export function getPhaseStats(
  phase: string,
  tasks: Task[],
  projectId: string
): {
  total: number;
  done: number;
  inProgress: number;
  ready: number;
  backlog: number;
  percentComplete: number;
} {
  const phaseTasks = tasks.filter(
    t => t.projectId === projectId && 
    t.phase === phase && 
    !t.archivedAt
  );

  const done = phaseTasks.filter(t => t.status === 'done' || t.status === 'completed').length;
  const inProgress = phaseTasks.filter(t => t.status === 'in-progress').length;
  const ready = phaseTasks.filter(t => t.status === 'ready').length;
  const backlog = phaseTasks.filter(t => t.status === 'backlog').length;
  
  const total = phaseTasks.length;
  const percentComplete = total > 0 ? Math.round((done / total) * 100) : 100;

  return {
    total,
    done,
    inProgress,
    ready,
    backlog,
    percentComplete,
  };
}
