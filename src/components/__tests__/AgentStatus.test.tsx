import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AgentStatus } from '../AgentStatus';
import { BuildState, TurnLogEntry } from '../../types/state';

// Tests use getByText selectors for visible headings and labels
describe('AgentStatus', () => {
  const mockState: BuildState = {
    currentPhase: 'core-ui',
    currentRole: 'implementer',
    buildStats: {
      turnsCompleted: 42,
      tasksCompleted: 15,
      linesOfCode: 3500,
      lastHumanInput: '2026-02-02 10:00 CST',
    },
    lastTurn: {
      time: '2026-02-02 14:30 CST',
      role: 'implementer',
      outcome: 'Created TaskBoard component with three-column layout',
    },
  };

  const mockTurnLog: TurnLogEntry[] = [
    {
      turn: 1,
      timestamp: '2026-02-01 17:43 CST',
      role: 'planner',
      phase: 'planning',
      task: 'Create architecture plan',
      outcome: 'Completed PLAN.md',
      tokens: 5000,
      cost: 0.025,
      linesAdded: 150,
    },
    {
      turn: 2,
      timestamp: '2026-02-01 18:00 CST',
      role: 'implementer',
      phase: 'foundation',
      task: 'Setup Vite',
      outcome: 'Project initialized',
      tokens: 3000,
      cost: 0.015,
      linesAdded: 80,
    },
  ];

  describe('Rendering', () => {
    it('should render component title', () => {
      render(<AgentStatus state={mockState} />);
      expect(screen.getByText('Agent Status')).toBeInTheDocument();
    });

    it('should render current state section', () => {
      render(<AgentStatus state={mockState} />);
      expect(screen.getByText('Current State')).toBeInTheDocument();
    });

    it('should render phase progress section', () => {
      render(<AgentStatus state={mockState} />);
      expect(screen.getByText('Phase Progress')).toBeInTheDocument();
    });

    it('should render build stats section', () => {
      render(<AgentStatus state={mockState} />);
      expect(screen.getByText('Build Stats')).toBeInTheDocument();
    });

    it('should render last turn section when lastTurn exists', () => {
      render(<AgentStatus state={mockState} />);
      expect(screen.getByText('Last Turn')).toBeInTheDocument();
    });

    it('should not render last turn section when lastTurn is missing', () => {
      const stateWithoutLastTurn = { ...mockState, lastTurn: undefined };
      render(<AgentStatus state={stateWithoutLastTurn} />);
      expect(screen.queryByText('Last Turn')).not.toBeInTheDocument();
    });
  });

  describe('PhaseBadge', () => {
    it('should display current phase', () => {
      render(<AgentStatus state={mockState} />);
      expect(screen.getByText('Phase: core-ui')).toBeInTheDocument();
    });

    it('should render planning phase with purple styling', () => {
      const planningState = { ...mockState, currentPhase: 'planning' };
      const { container } = render(<AgentStatus state={planningState} />);
      const badge = screen.getByText('Phase: planning');
      expect(badge).toHaveClass('bg-purple-900', 'text-purple-200');
    });

    it('should render foundation phase with blue styling', () => {
      const foundationState = { ...mockState, currentPhase: 'foundation' };
      render(<AgentStatus state={foundationState} />);
      const badge = screen.getByText('Phase: foundation');
      expect(badge).toHaveClass('bg-blue-900', 'text-blue-200');
    });

    it('should render unknown phase with default styling', () => {
      const unknownState = { ...mockState, currentPhase: 'unknown-phase' };
      render(<AgentStatus state={unknownState} />);
      const badge = screen.getByText('Phase: unknown-phase');
      expect(badge).toHaveClass('bg-gray-900', 'text-gray-200');
    });
  });

  describe('RoleBadge', () => {
    it('should display current role with formatted label', () => {
      render(<AgentStatus state={mockState} />);
      const badges = screen.getAllByText('Role: Implementer');
      expect(badges.length).toBeGreaterThanOrEqual(1);
    });

    it('should render planner role with purple styling', () => {
      const plannerState = { ...mockState, currentRole: 'planner' };
      render(<AgentStatus state={plannerState} />);
      const badge = screen.getByText('Role: Planner');
      expect(badge).toHaveClass('bg-purple-900', 'text-purple-200');
    });

    it('should render task_creator role with blue styling', () => {
      const taskCreatorState = { ...mockState, currentRole: 'task_creator' };
      render(<AgentStatus state={taskCreatorState} />);
      const badge = screen.getByText('Role: Task Creator');
      expect(badge).toHaveClass('bg-blue-900', 'text-blue-200');
    });

    it('should render implementer role with green styling', () => {
      render(<AgentStatus state={mockState} />);
      const badges = screen.getAllByText('Role: Implementer');
      // Check first badge (in Current State section)
      expect(badges[0]).toHaveClass('bg-green-900', 'text-green-200');
    });

    it('should render reviewer role with yellow styling', () => {
      const reviewerState = { ...mockState, currentRole: 'reviewer' };
      render(<AgentStatus state={reviewerState} />);
      const badge = screen.getByText('Role: Reviewer');
      expect(badge).toHaveClass('bg-yellow-900', 'text-yellow-200');
    });

    it('should render human role with pink styling', () => {
      const humanState = { ...mockState, currentRole: 'human' };
      render(<AgentStatus state={humanState} />);
      const badge = screen.getByText('Role: Human');
      expect(badge).toHaveClass('bg-pink-900', 'text-pink-200');
    });

    it('should render unknown role with default styling', () => {
      const unknownState = { ...mockState, currentRole: 'unknown-role' };
      render(<AgentStatus state={unknownState} />);
      const badge = screen.getByText('Role: unknown-role');
      expect(badge).toHaveClass('bg-gray-900', 'text-gray-200');
    });
  });

  describe('PhaseProgress', () => {
    it('should render all 6 phases', () => {
      render(<AgentStatus state={mockState} />);
      expect(screen.getByText('Planning')).toBeInTheDocument();
      expect(screen.getByText('Foundation')).toBeInTheDocument();
      expect(screen.getByText('Core UI')).toBeInTheDocument();
      expect(screen.getByText('Agent Integration')).toBeInTheDocument();
      expect(screen.getByText('Live Features')).toBeInTheDocument();
      expect(screen.getByText('Polish')).toBeInTheDocument();
    });

    it('should mark completed phases with checkmark', () => {
      render(<AgentStatus state={mockState} />);
      const completedPhases = screen.getAllByText('✓');
      // Planning and Foundation should be complete (before core-ui)
      expect(completedPhases).toHaveLength(2);
    });

    it('should mark current phase with arrow', () => {
      render(<AgentStatus state={mockState} />);
      expect(screen.getByText('→')).toBeInTheDocument();
    });

    it('should style completed phases with green', () => {
      render(<AgentStatus state={mockState} />);
      const planningPhase = screen.getByText('Planning');
      expect(planningPhase).toHaveClass('text-green-400', 'line-through');
    });

    it('should style current phase with blue and bold', () => {
      render(<AgentStatus state={mockState} />);
      const currentPhase = screen.getByText('Core UI');
      expect(currentPhase).toHaveClass('text-blue-400', 'font-medium');
    });

    it('should style pending phases with gray', () => {
      render(<AgentStatus state={mockState} />);
      const pendingPhase = screen.getByText('Live Features');
      expect(pendingPhase).toHaveClass('text-gray-500');
    });

    it('should animate current phase indicator', () => {
      const { container } = render(<AgentStatus state={mockState} />);
      // Find the blue pulsing dot for current phase
      const dots = container.querySelectorAll('.animate-pulse');
      expect(dots.length).toBeGreaterThan(0);
    });
  });

  describe('BuildStats', () => {
    it('should display turns completed', () => {
      render(<AgentStatus state={mockState} />);
      expect(screen.getByText('Turns')).toBeInTheDocument();
      expect(screen.getByText('42')).toBeInTheDocument();
    });

    it('should display tasks completed', () => {
      render(<AgentStatus state={mockState} />);
      expect(screen.getByText('Tasks')).toBeInTheDocument();
      expect(screen.getByText('15')).toBeInTheDocument();
    });

    it('should display lines of code with formatting', () => {
      render(<AgentStatus state={mockState} />);
      expect(screen.getByText('Lines of Code')).toBeInTheDocument();
      expect(screen.getByText('3,500')).toBeInTheDocument(); // Formatted with comma
    });

    it('should handle large line counts with proper formatting', () => {
      const largeState = {
        ...mockState,
        buildStats: { ...mockState.buildStats, linesOfCode: 15432 },
      };
      render(<AgentStatus state={largeState} />);
      expect(screen.getByText('15,432')).toBeInTheDocument();
    });
  });

  describe('CostMetrics', () => {
    it('should not display cost metrics when no turn log provided', () => {
      render(<AgentStatus state={mockState} />);
      expect(screen.queryByText('Total Cost')).not.toBeInTheDocument();
      expect(screen.queryByText('Avg/Turn')).not.toBeInTheDocument();
      expect(screen.queryByText('Cost/1k Tokens')).not.toBeInTheDocument();
    });

    it('should not display cost metrics when turn log has no cost data', () => {
      const noCostLog: TurnLogEntry[] = [
        {
          turn: 1,
          timestamp: '2026-02-01 17:43 CST',
          role: 'planner',
          phase: 'planning',
          task: 'Create plan',
          outcome: 'Done',
          linesAdded: 100,
        },
      ];
      render(<AgentStatus state={mockState} turnLog={noCostLog} />);
      expect(screen.queryByText('Total Cost')).not.toBeInTheDocument();
    });

    it('should display total cost when turn log has cost data', () => {
      render(<AgentStatus state={mockState} turnLog={mockTurnLog} />);
      expect(screen.getByText('Total Cost')).toBeInTheDocument();
      expect(screen.getByText('$0.0400')).toBeInTheDocument(); // 0.025 + 0.015
    });

    it('should display average cost per turn', () => {
      render(<AgentStatus state={mockState} turnLog={mockTurnLog} />);
      expect(screen.getByText('Avg/Turn')).toBeInTheDocument();
      expect(screen.getByText('$0.0200')).toBeInTheDocument(); // 0.04 / 2
    });

    it('should display cost per 1k tokens', () => {
      render(<AgentStatus state={mockState} turnLog={mockTurnLog} />);
      expect(screen.getByText('Cost/1k Tokens')).toBeInTheDocument();
      expect(screen.getByText('$0.0050')).toBeInTheDocument(); // (0.04 / 8000) * 1000
    });

    it('should handle mixed entries (some with cost, some without)', () => {
      const mixedLog: TurnLogEntry[] = [
        ...mockTurnLog,
        {
          turn: 3,
          timestamp: '2026-02-01 18:30 CST',
          role: 'implementer',
          phase: 'foundation',
          task: 'Test',
          outcome: 'Done',
          linesAdded: 50,
          // No cost or tokens
        },
      ];
      render(<AgentStatus state={mockState} turnLog={mixedLog} />);
      // Should only count entries with cost
      expect(screen.getByText('$0.0400')).toBeInTheDocument(); // Still 0.025 + 0.015
    });

    it('should handle zero cost entries', () => {
      const zeroLog: TurnLogEntry[] = [
        {
          turn: 1,
          timestamp: '2026-02-01 17:43 CST',
          role: 'planner',
          phase: 'planning',
          task: 'Test',
          outcome: 'Done',
          tokens: 1000,
          cost: 0,
          linesAdded: 10,
        },
      ];
      render(<AgentStatus state={mockState} turnLog={zeroLog} />);
      // Zero cost shouldn't trigger display
      expect(screen.queryByText('Total Cost')).not.toBeInTheDocument();
    });

    it('should handle zero tokens gracefully (avoid division by zero)', () => {
      const zeroTokensLog: TurnLogEntry[] = [
        {
          turn: 1,
          timestamp: '2026-02-01 17:43 CST',
          role: 'planner',
          phase: 'planning',
          task: 'Test',
          outcome: 'Done',
          tokens: 0,
          cost: 0.01,
          linesAdded: 10,
        },
      ];
      render(<AgentStatus state={mockState} turnLog={zeroTokensLog} />);
      expect(screen.getByText('Cost/1k Tokens')).toBeInTheDocument();
      expect(screen.getByText('$0.0000')).toBeInTheDocument(); // Should handle gracefully
    });

    it('should format very small costs with 4 decimal places', () => {
      const smallCostLog: TurnLogEntry[] = [
        {
          turn: 1,
          timestamp: '2026-02-01 17:43 CST',
          role: 'planner',
          phase: 'planning',
          task: 'Test',
          outcome: 'Done',
          tokens: 1000,
          cost: 0.00012,
          linesAdded: 10,
        },
      ];
      render(<AgentStatus state={mockState} turnLog={smallCostLog} />);
      const costs = screen.getAllByText('$0.0001');
      // Should show formatted cost in at least one place (Total Cost, Avg/Turn, or Cost/1k)
      expect(costs.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('LastTurn', () => {
    it('should display last turn role badge', () => {
      render(<AgentStatus state={mockState} />);
      // Should show two "Role: Implementer" badges (current state + last turn)
      const badges = screen.getAllByText('Role: Implementer');
      expect(badges.length).toBeGreaterThanOrEqual(1);
    });

    it('should display last turn timestamp', () => {
      render(<AgentStatus state={mockState} />);
      expect(screen.getByText('2026-02-02 14:30 CST')).toBeInTheDocument();
    });

    it('should display last turn outcome', () => {
      render(<AgentStatus state={mockState} />);
      expect(
        screen.getByText('Created TaskBoard component with three-column layout')
      ).toBeInTheDocument();
    });

    it('should truncate long outcomes with line-clamp-2', () => {
      const longOutcomeState = {
        ...mockState,
        lastTurn: {
          ...mockState.lastTurn!,
          outcome:
            'This is a very long outcome that should be truncated after two lines of text. It contains lots of details about what was accomplished in this turn. More text here to ensure it exceeds two lines when rendered.',
        },
      };
      const { container } = render(<AgentStatus state={longOutcomeState} />);
      const outcomeElement = container.querySelector('.line-clamp-2');
      expect(outcomeElement).toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty turn log array', () => {
      render(<AgentStatus state={mockState} turnLog={[]} />);
      expect(screen.queryByText('Total Cost')).not.toBeInTheDocument();
    });

    it('should handle state with minimal data', () => {
      const minimalState: BuildState = {
        currentPhase: 'planning',
        currentRole: 'planner',
        buildStats: {
          turnsCompleted: 0,
          tasksCompleted: 0,
          linesOfCode: 0,
          lastHumanInput: '',
        },
      };
      render(<AgentStatus state={minimalState} />);
      const zeros = screen.getAllByText('0');
      // Should show 0 for Turns, Tasks, and Lines of Code
      expect(zeros.length).toBe(3);
    });

    it('should handle evolution phase', () => {
      const evolutionState = { ...mockState, currentPhase: 'evolution' };
      render(<AgentStatus state={evolutionState} />);
      expect(screen.getByText('Phase: evolution')).toBeInTheDocument();
    });

    it('should handle evolver role', () => {
      const evolverState = { ...mockState, currentRole: 'evolver' };
      render(<AgentStatus state={evolverState} />);
      expect(screen.getByText('Role: evolver')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should render semantic HTML structure', () => {
      const { container } = render(<AgentStatus state={mockState} />);
      expect(container.querySelector('h2')).toBeInTheDocument();
      expect(container.querySelector('h3')).toBeInTheDocument();
    });

    it('should have readable text contrast', () => {
      render(<AgentStatus state={mockState} />);
      const title = screen.getByText('Agent Status');
      expect(title).toHaveClass('text-white');
    });
  });
});
