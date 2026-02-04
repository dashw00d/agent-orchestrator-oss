import { describe, it, expect } from 'vitest';
import {
  validateTaskPhase,
  isPhaseComplete,
  getNextPhase,
  autoAdvancePhase,
  getPhaseStats,
} from '../phaseValidation';
import type { PhaseDefinition } from '../../types/projects';
import type { Task } from '../../types/state';

const mockPhases: PhaseDefinition[] = [
  { name: 'planning', order: 1 },
  { name: 'foundation', order: 2 },
  { name: 'core-ui', order: 3 },
  { name: 'agent-integration', order: 4 },
  { name: 'live-features', order: 5 },
  { name: 'polish', order: 6 },
  { name: 'evolution', order: 7 },
];

const createMockTask = (id: string, phase: string, status: string): Task => ({
  id,
  projectId: 'test-project',
  title: `Task ${id}`,
  description: '',
  acceptance: '',
  status: status as Task['status'],
  phase,
  complexity: 'M',
  priority: 0,
  notes: [],
  createdAt: '2026-02-03T00:00:00.000Z',
  updatedAt: '2026-02-03T00:00:00.000Z',
});

describe('phaseValidation', () => {
  describe('validateTaskPhase', () => {
    it('should allow tasks in the current phase', () => {
      const task = createMockTask('1', 'foundation', 'ready');
      const result = validateTaskPhase(task, 'foundation', mockPhases);
      
      expect(result.allowed).toBe(true);
      expect(result.phaseGap).toBe(0);
    });

    it('should allow tasks in earlier phases', () => {
      const task = createMockTask('1', 'planning', 'ready');
      const result = validateTaskPhase(task, 'foundation', mockPhases);
      
      expect(result.allowed).toBe(true);
      expect(result.phaseGap).toBe(-1);
    });

    it('should allow tasks 1 phase ahead', () => {
      const task = createMockTask('1', 'core-ui', 'ready');
      const result = validateTaskPhase(task, 'foundation', mockPhases);
      
      expect(result.allowed).toBe(true);
      expect(result.phaseGap).toBe(1);
    });

    it('should reject tasks more than 1 phase ahead', () => {
      const task = createMockTask('1', 'agent-integration', 'ready');
      const result = validateTaskPhase(task, 'foundation', mockPhases);
      
      expect(result.allowed).toBe(false);
      expect(result.phaseGap).toBe(2);
      expect(result.reason).toContain('agent-integration');
      expect(result.reason).toContain('foundation');
    });

    it('should allow all tasks when no phases defined', () => {
      const task = createMockTask('1', 'any-phase', 'ready');
      const result = validateTaskPhase(task, 'foundation', []);
      
      expect(result.allowed).toBe(true);
    });

    it('should allow all tasks when no current phase', () => {
      const task = createMockTask('1', 'foundation', 'ready');
      const result = validateTaskPhase(task, undefined, mockPhases);
      
      expect(result.allowed).toBe(true);
    });

    it('should support custom phase gap', () => {
      const task = createMockTask('1', 'agent-integration', 'ready');
      
      // Default gap=1: should be rejected (gap=2)
      expect(validateTaskPhase(task, 'foundation', mockPhases, 1).allowed).toBe(false);
      
      // Gap=2: should be allowed
      expect(validateTaskPhase(task, 'foundation', mockPhases, 2).allowed).toBe(true);
    });
  });

  describe('isPhaseComplete', () => {
    it('should return true when all tasks are done', () => {
      const tasks: Task[] = [
        createMockTask('1', 'foundation', 'done'),
        createMockTask('2', 'foundation', 'completed'),
      ];
      
      expect(isPhaseComplete('foundation', tasks, 'test-project')).toBe(true);
    });

    it('should return false when some tasks are not done', () => {
      const tasks: Task[] = [
        createMockTask('1', 'foundation', 'done'),
        createMockTask('2', 'foundation', 'in-progress'),
      ];
      
      expect(isPhaseComplete('foundation', tasks, 'test-project')).toBe(false);
    });

    it('should return true when phase has no tasks', () => {
      const tasks: Task[] = [];
      
      expect(isPhaseComplete('foundation', tasks, 'test-project')).toBe(true);
    });

    it('should ignore archived tasks', () => {
      const tasks: Task[] = [
        { ...createMockTask('1', 'foundation', 'done'), archivedAt: '2026-02-03T00:00:00.000Z' },
      ];
      
      expect(isPhaseComplete('foundation', tasks, 'test-project')).toBe(true);
    });

    it('should filter by project ID', () => {
      const tasks: Task[] = [
        createMockTask('1', 'foundation', 'done'),
        { ...createMockTask('2', 'foundation', 'in-progress'), projectId: 'other-project' },
      ];
      
      expect(isPhaseComplete('foundation', tasks, 'test-project')).toBe(true);
    });
  });

  describe('getNextPhase', () => {
    it('should return the next phase in sequence', () => {
      const next = getNextPhase('foundation', mockPhases);
      
      expect(next?.name).toBe('core-ui');
      expect(next?.order).toBe(3);
    });

    it('should return null when already at the last phase', () => {
      const next = getNextPhase('evolution', mockPhases);
      
      expect(next).toBeNull();
    });

    it('should return null for unknown phase', () => {
      const next = getNextPhase('unknown', mockPhases);
      
      expect(next).toBeNull();
    });
  });

  describe('autoAdvancePhase', () => {
    it('should advance when phase is complete', () => {
      const tasks: Task[] = [
        createMockTask('1', 'foundation', 'done'),
        createMockTask('2', 'foundation', 'completed'),
      ];
      
      const newPhase = autoAdvancePhase('foundation', mockPhases, tasks, 'test-project');
      
      expect(newPhase).toBe('core-ui');
    });

    it('should not advance when phase is incomplete', () => {
      const tasks: Task[] = [
        createMockTask('1', 'foundation', 'done'),
        createMockTask('2', 'foundation', 'in-progress'),
      ];
      
      const newPhase = autoAdvancePhase('foundation', mockPhases, tasks, 'test-project');
      
      expect(newPhase).toBeNull();
    });

    it('should not advance when already at last phase', () => {
      const tasks: Task[] = [
        createMockTask('1', 'evolution', 'done'),
      ];
      
      const newPhase = autoAdvancePhase('evolution', mockPhases, tasks, 'test-project');
      
      expect(newPhase).toBeNull();
    });

    it('should return null when current phase is undefined', () => {
      const tasks: Task[] = [];
      
      const newPhase = autoAdvancePhase(undefined, mockPhases, tasks, 'test-project');
      
      expect(newPhase).toBeNull();
    });
  });

  describe('getPhaseStats', () => {
    it('should calculate correct stats', () => {
      const tasks: Task[] = [
        createMockTask('1', 'foundation', 'done'),
        createMockTask('2', 'foundation', 'done'),
        createMockTask('3', 'foundation', 'in-progress'),
        createMockTask('4', 'foundation', 'ready'),
        createMockTask('5', 'foundation', 'backlog'),
      ];
      
      const stats = getPhaseStats('foundation', tasks, 'test-project');
      
      expect(stats.total).toBe(5);
      expect(stats.done).toBe(2);
      expect(stats.inProgress).toBe(1);
      expect(stats.ready).toBe(1);
      expect(stats.backlog).toBe(1);
      expect(stats.percentComplete).toBe(40); // 2/5 = 40%
    });

    it('should return 100% when no tasks exist', () => {
      const stats = getPhaseStats('foundation', [], 'test-project');
      
      expect(stats.total).toBe(0);
      expect(stats.percentComplete).toBe(100);
    });

    it('should ignore archived tasks', () => {
      const tasks: Task[] = [
        createMockTask('1', 'foundation', 'done'),
        { ...createMockTask('2', 'foundation', 'done'), archivedAt: '2026-02-03T00:00:00.000Z' },
      ];
      
      const stats = getPhaseStats('foundation', tasks, 'test-project');
      
      expect(stats.total).toBe(1);
      expect(stats.percentComplete).toBe(100);
    });

    it('should filter by project ID', () => {
      const tasks: Task[] = [
        createMockTask('1', 'foundation', 'done'),
        { ...createMockTask('2', 'foundation', 'in-progress'), projectId: 'other-project' },
      ];
      
      const stats = getPhaseStats('foundation', tasks, 'test-project');
      
      expect(stats.total).toBe(1);
      expect(stats.inProgress).toBe(0);
    });
  });
});
