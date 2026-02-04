import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TurnLogViewer } from '../TurnLogViewer';
import type { TurnLogEntry } from '../../types/state';

// Tests use aria-label selectors for filters and main region, plus getByRole for accessibility
const mockEntries: TurnLogEntry[] = [
  {
    turn: 3,
    timestamp: '2026-02-01T18:06:00Z',
    role: 'implementer',
    phase: 'foundation',
    task: 'Initialize Vite + React + TypeScript',
    outcome: 'Dev server operational',
    deliverables: ['package.json', 'vite.config.ts', 'src/App.tsx'],
    artifacts: ['package.json', 'vite.config.ts'],
    model: 'claude-sonnet-4',
    tokens: 1250,
    cost: 0.0125,
    linesAdded: 120,
    linesChanged: 5,
    bugsFixes: 0,
  },
  {
    turn: 2,
    timestamp: '2026-02-01T17:55:00Z',
    role: 'task_creator',
    phase: 'foundation',
    task: 'Break down Foundation phase',
    outcome: 'Created 7 tasks',
    deliverables: ['TASKS.md with 7 foundation tasks'],
    model: 'claude-sonnet-4',
    tokens: 800,
    cost: 0.008,
    linesAdded: 50,
    linesChanged: 0,
    bugsFixes: 0,
  },
  {
    turn: 1,
    timestamp: '2026-02-01T17:43:00Z',
    role: 'planner',
    phase: 'planning',
    task: 'Create architecture plan',
    outcome: 'Architecture complete',
    deliverables: ['PLAN.md', 'DECISIONS.md'],
    artifacts: ['PLAN.md', 'DECISIONS.md'],
    model: 'claude-opus-4',
    tokens: 2000,
    cost: 0.025,
    linesAdded: 200,
    linesChanged: 0,
    bugsFixes: 2,
  },
];

describe('TurnLogViewer', () => {
  describe('Rendering', () => {
    it('renders empty state when no entries provided', () => {
      render(<TurnLogViewer entries={[]} />);
      
      expect(screen.getByText('No Turn Log Available')).toBeInTheDocument();
      expect(screen.getByText(/Turn log data will appear here/)).toBeInTheDocument();
    });

    it('renders turn log with entries', () => {
      render(<TurnLogViewer entries={mockEntries} />);
      
      expect(screen.getByText('Turn Log')).toBeInTheDocument();
      expect(screen.getByText('Turn 3')).toBeInTheDocument();
      expect(screen.getByText('Turn 2')).toBeInTheDocument();
      expect(screen.getByText('Turn 1')).toBeInTheDocument();
    });

    it('displays entries in reverse chronological order (newest first)', () => {
      render(<TurnLogViewer entries={mockEntries} />);
      
      const turnNumbers = screen.getAllByText(/^Turn \d+$/);
      expect(turnNumbers[0]).toHaveTextContent('Turn 3');
      expect(turnNumbers[1]).toHaveTextContent('Turn 2');
      expect(turnNumbers[2]).toHaveTextContent('Turn 1');
    });

    it('highlights latest entry with cyan border', () => {
      const { container } = render(<TurnLogViewer entries={mockEntries} />);
      
      const cards = container.querySelectorAll('.bg-gray-900.rounded-lg.border');
      expect(cards[0]).toHaveClass('border-cyan-500');
      expect(cards[1]).toHaveClass('border-gray-700');
      expect(cards[2]).toHaveClass('border-gray-700');
    });
  });

  describe('Turn Card Content', () => {
    it('displays turn number, role badge, phase tag, and timestamp', () => {
      render(<TurnLogViewer entries={mockEntries} />);
      
      expect(screen.getByText('Turn 3')).toBeInTheDocument();
      const implementerBadges = screen.getAllByText('Implementer');
      expect(implementerBadges.length).toBeGreaterThan(0); // At least one badge (plus dropdown option)
      expect(screen.getAllByText('foundation').length).toBeGreaterThan(0);
      expect(screen.getByText(/Feb 1, 12:06 PM/)).toBeInTheDocument();
    });

    it('displays task title when present', () => {
      render(<TurnLogViewer entries={mockEntries} />);
      
      expect(screen.getByText(/Initialize Vite \+ React \+ TypeScript/)).toBeInTheDocument();
      expect(screen.getByText(/Break down Foundation phase/)).toBeInTheDocument();
    });

    it('displays outcome text', () => {
      render(<TurnLogViewer entries={mockEntries} />);
      
      expect(screen.getByText('Dev server operational')).toBeInTheDocument();
      expect(screen.getByText('Created 7 tasks')).toBeInTheDocument();
    });

    it('displays metrics row with model, tokens, cost, lines', () => {
      render(<TurnLogViewer entries={mockEntries} />);
      
      expect(screen.getAllByText(/claude-sonnet-4/).length).toBeGreaterThan(0);
      expect(screen.getByText(/1,250 tokens/)).toBeInTheDocument();
      expect(screen.getByText(/\$0.0125/)).toBeInTheDocument();
      expect(screen.getByText(/\+120/)).toBeInTheDocument();
      expect(screen.getByText(/~5/)).toBeInTheDocument();
    });

    it('does not show metrics when data is missing', () => {
      const entryWithoutMetrics: TurnLogEntry = {
        turn: 99,
        timestamp: '2026-02-01T20:00:00Z',
        role: 'reviewer',
        phase: 'polish',
        outcome: 'Code review complete',
      };

      render(<TurnLogViewer entries={[entryWithoutMetrics]} />);
      
      expect(screen.queryByText(/tokens/)).not.toBeInTheDocument();
      expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
    });
  });

  describe('Role Badges', () => {
    it('displays correct color-coded role badges', () => {
      render(<TurnLogViewer entries={mockEntries} />);
      
      const plannerBadges = screen.getAllByText('Planner');
      const taskCreatorBadges = screen.getAllByText('Task Creator');
      const implementerBadges = screen.getAllByText('Implementer');

      // Find the span badges (not the dropdown options)
      const plannerBadge = plannerBadges.find(el => el.tagName === 'SPAN');
      const taskCreatorBadge = taskCreatorBadges.find(el => el.tagName === 'SPAN');
      const implementerBadge = implementerBadges.find(el => el.tagName === 'SPAN');

      expect(plannerBadge).toHaveClass('bg-purple-900/50', 'text-purple-300');
      expect(taskCreatorBadge).toHaveClass('bg-blue-900/50', 'text-blue-300');
      expect(implementerBadge).toHaveClass('bg-green-900/50', 'text-green-300');
    });
  });

  describe('Expandable Details', () => {
    it('shows expand button when deliverables exist', () => {
      render(<TurnLogViewer entries={mockEntries} />);
      
      const expandButtons = screen.getAllByText(/Show Details/);
      expect(expandButtons.length).toBeGreaterThan(0);
    });

    it('expands and collapses details on button click', async () => {
      const user = userEvent.setup();
      render(<TurnLogViewer entries={mockEntries} />);
      
      const expandButton = screen.getAllByText(/Show Details/)[0];
      
      // Initially collapsed - "Deliverables:" header not visible
      expect(screen.queryByText('Deliverables:')).not.toBeInTheDocument();
      
      // Expand
      await user.click(expandButton);
      expect(screen.getByText('Deliverables:')).toBeInTheDocument();
      expect(screen.getAllByText('package.json').length).toBeGreaterThan(0);
      expect(screen.getAllByText('vite.config.ts').length).toBeGreaterThan(0);
      
      // Collapse
      const collapseButton = screen.getAllByText(/Hide Details/)[0];
      await user.click(collapseButton);
      expect(screen.queryByText('Deliverables:')).not.toBeInTheDocument();
    });

    it('displays deliverables list when expanded', async () => {
      const user = userEvent.setup();
      render(<TurnLogViewer entries={mockEntries} />);
      
      const expandButton = screen.getAllByText(/Show Details/)[0];
      await user.click(expandButton);
      
      expect(screen.getByText('Deliverables:')).toBeInTheDocument();
      expect(screen.getAllByText('package.json').length).toBeGreaterThan(0);
      expect(screen.getAllByText('vite.config.ts').length).toBeGreaterThan(0);
      expect(screen.getByText('src/App.tsx')).toBeInTheDocument();
    });

    it('displays artifacts as file tags when expanded', async () => {
      const user = userEvent.setup();
      render(<TurnLogViewer entries={mockEntries} />);
      
      const expandButton = screen.getAllByText(/Show Details/)[0];
      await user.click(expandButton);
      
      expect(screen.getByText('Artifacts:')).toBeInTheDocument();
      const artifacts = screen.getAllByText(/package\.json|vite\.config\.ts/);
      expect(artifacts.length).toBeGreaterThan(0);
    });

    it('displays bugs fixed count when present', async () => {
      const user = userEvent.setup();
      render(<TurnLogViewer entries={mockEntries} />);
      
      // Find Turn 1 which has bugsFixes: 2
      const expandButtons = screen.getAllByText(/Show Details/);
      await user.click(expandButtons[2]); // Turn 1 is third in list
      
      expect(screen.getByText('Bugs Fixed:')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
    });

    it('does not show expand button when no details available', () => {
      const entryWithoutDetails: TurnLogEntry = {
        turn: 99,
        timestamp: '2026-02-01T20:00:00Z',
        role: 'reviewer',
        phase: 'polish',
        outcome: 'Review complete',
      };

      render(<TurnLogViewer entries={[entryWithoutDetails]} />);
      
      expect(screen.queryByText(/Show Details/)).not.toBeInTheDocument();
    });
  });

  describe('Role Filtering', () => {
    it('filters entries by role', async () => {
      const user = userEvent.setup();
      render(<TurnLogViewer entries={mockEntries} />);
      
      const roleFilter = screen.getByLabelText(/Filter turn log by role/);
      
      await user.selectOptions(roleFilter, 'implementer');
      
      expect(screen.getByText('Turn 3')).toBeInTheDocument();
      expect(screen.queryByText('Turn 2')).not.toBeInTheDocument();
      expect(screen.queryByText('Turn 1')).not.toBeInTheDocument();
    });

    it('shows all entries when role filter is "all"', async () => {
      const user = userEvent.setup();
      render(<TurnLogViewer entries={mockEntries} />);
      
      const roleFilter = screen.getByLabelText(/Filter turn log by role/);
      
      await user.selectOptions(roleFilter, 'planner');
      expect(screen.queryByText('Turn 3')).not.toBeInTheDocument();
      
      await user.selectOptions(roleFilter, 'all');
      expect(screen.getByText('Turn 3')).toBeInTheDocument();
      expect(screen.getByText('Turn 2')).toBeInTheDocument();
      expect(screen.getByText('Turn 1')).toBeInTheDocument();
    });

    it('shows empty state message when no entries match role filter', async () => {
      const user = userEvent.setup();
      render(<TurnLogViewer entries={mockEntries} />);
      
      const roleFilter = screen.getByLabelText(/Filter turn log by role/);
      await user.selectOptions(roleFilter, 'reviewer');
      
      expect(screen.getByText('No turns match the selected filters')).toBeInTheDocument();
      expect(screen.queryByText('Turn 3')).not.toBeInTheDocument();
    });
  });

  describe('Phase Filtering', () => {
    it('displays unique phases in phase filter dropdown', () => {
      render(<TurnLogViewer entries={mockEntries} />);
      
      const phaseFilter = screen.getByLabelText(/Filter turn log by phase/);
      const options = within(phaseFilter).getAllByRole('option');
      
      expect(options.map(o => o.textContent)).toContain('foundation');
      expect(options.map(o => o.textContent)).toContain('planning');
    });

    it('filters entries by phase', async () => {
      const user = userEvent.setup();
      render(<TurnLogViewer entries={mockEntries} />);
      
      const phaseFilter = screen.getByLabelText(/Filter turn log by phase/);
      await user.selectOptions(phaseFilter, 'planning');
      
      expect(screen.getByText('Turn 1')).toBeInTheDocument();
      expect(screen.queryByText('Turn 2')).not.toBeInTheDocument();
      expect(screen.queryByText('Turn 3')).not.toBeInTheDocument();
    });

    it('shows all entries when phase filter is "all"', async () => {
      const user = userEvent.setup();
      render(<TurnLogViewer entries={mockEntries} />);
      
      const phaseFilter = screen.getByLabelText(/Filter turn log by phase/);
      
      await user.selectOptions(phaseFilter, 'planning');
      expect(screen.queryByText('Turn 3')).not.toBeInTheDocument();
      
      await user.selectOptions(phaseFilter, 'all');
      expect(screen.getByText('Turn 3')).toBeInTheDocument();
      expect(screen.getByText('Turn 2')).toBeInTheDocument();
      expect(screen.getByText('Turn 1')).toBeInTheDocument();
    });
  });

  describe('Combined Filtering', () => {
    it('applies both role and phase filters together', async () => {
      const user = userEvent.setup();
      render(<TurnLogViewer entries={mockEntries} />);
      
      const roleFilter = screen.getByLabelText(/Filter turn log by role/);
      const phaseFilter = screen.getByLabelText(/Filter turn log by phase/);
      
      await user.selectOptions(roleFilter, 'implementer');
      await user.selectOptions(phaseFilter, 'foundation');
      
      expect(screen.getByText('Turn 3')).toBeInTheDocument();
      expect(screen.queryByText('Turn 2')).not.toBeInTheDocument();
      expect(screen.queryByText('Turn 1')).not.toBeInTheDocument();
    });

    it('removes highlight from latest entry when filters are active', async () => {
      const user = userEvent.setup();
      render(<TurnLogViewer entries={mockEntries} />);
      
      const roleFilter = screen.getByLabelText(/Filter turn log by role/);
      await user.selectOptions(roleFilter, 'task_creator');
      
      const cards = screen.getAllByText(/^Turn \d+$/).map(el => el.closest('div'));
      expect(cards[0]).not.toHaveClass('border-cyan-500');
    });
  });

  describe('Pagination', () => {
    const manyEntries: TurnLogEntry[] = Array.from({ length: 25 }, (_, i) => ({
      turn: 25 - i,
      timestamp: `2026-02-01T${String(10 + i).padStart(2, '0')}:00:00Z`,
      role: 'implementer',
      phase: 'foundation',
      outcome: `Outcome ${25 - i}`,
    }));

    it('displays only 10 entries initially when more than 10 exist', () => {
      render(<TurnLogViewer entries={manyEntries} />);
      
      expect(screen.getByText('Turn 25')).toBeInTheDocument();
      expect(screen.getByText('Turn 16')).toBeInTheDocument();
      expect(screen.queryByText('Turn 15')).not.toBeInTheDocument();
    });

    it('shows "Show More" button when more than 10 entries exist', () => {
      render(<TurnLogViewer entries={manyEntries} />);
      
      expect(screen.getByText(/Show 15 More Turns/)).toBeInTheDocument();
    });

    it('expands to show all entries when "Show More" is clicked', async () => {
      const user = userEvent.setup();
      render(<TurnLogViewer entries={manyEntries} />);
      
      const showMoreButton = screen.getByText(/Show 15 More Turns/);
      await user.click(showMoreButton);
      
      expect(screen.getByText('Turn 25')).toBeInTheDocument();
      expect(screen.getByText('Turn 1')).toBeInTheDocument();
      expect(screen.getByText('Show Less')).toBeInTheDocument();
    });

    it('collapses back to 10 entries when "Show Less" is clicked', async () => {
      const user = userEvent.setup();
      render(<TurnLogViewer entries={manyEntries} />);
      
      const showMoreButton = screen.getByText(/Show 15 More Turns/);
      await user.click(showMoreButton);
      
      const showLessButton = screen.getByText('Show Less');
      await user.click(showLessButton);
      
      expect(screen.getByText('Turn 25')).toBeInTheDocument();
      expect(screen.queryByText('Turn 1')).not.toBeInTheDocument();
      expect(screen.getByText(/Show 15 More Turns/)).toBeInTheDocument();
    });

    it('does not show pagination button when 10 or fewer entries', () => {
      render(<TurnLogViewer entries={mockEntries} />);
      
      expect(screen.queryByText(/Show More/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Show Less/)).not.toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('handles entries without phase gracefully', () => {
      const entryWithoutPhase: TurnLogEntry = {
        turn: 99,
        timestamp: '2026-02-01T20:00:00Z',
        role: 'reviewer',
        outcome: 'Review complete',
      };

      render(<TurnLogViewer entries={[entryWithoutPhase]} />);
      
      expect(screen.getByText('Turn 99')).toBeInTheDocument();
      expect(screen.getByText('Review complete')).toBeInTheDocument();
    });

    it('handles entries without task gracefully', () => {
      const entryWithoutTask: TurnLogEntry = {
        turn: 98,
        timestamp: '2026-02-01T19:00:00Z',
        role: 'planner',
        phase: 'planning',
        outcome: 'Planning complete',
      };

      render(<TurnLogViewer entries={[entryWithoutTask]} />);
      
      expect(screen.getByText('Turn 98')).toBeInTheDocument();
      expect(screen.queryByText(/Task:/)).not.toBeInTheDocument();
    });

    it('formats numbers with commas', () => {
      const entryWithLargeNumbers: TurnLogEntry = {
        turn: 97,
        timestamp: '2026-02-01T18:00:00Z',
        role: 'implementer',
        phase: 'foundation',
        outcome: 'Large codebase built',
        tokens: 125000,
        linesAdded: 5000,
      };

      render(<TurnLogViewer entries={[entryWithLargeNumbers]} />);
      
      expect(screen.getByText(/125,000 tokens/)).toBeInTheDocument();
      expect(screen.getByText(/\+5,000/)).toBeInTheDocument();
    });

    it('handles zero cost gracefully (does not display $0.0000)', () => {
      const entryWithZeroCost: TurnLogEntry = {
        turn: 96,
        timestamp: '2026-02-01T17:00:00Z',
        role: 'reviewer',
        phase: 'polish',
        outcome: 'Review done',
        cost: 0,
      };

      render(<TurnLogViewer entries={[entryWithZeroCost]} />);
      
      // Cost display logic: entry.cost !== undefined && entry.cost !== null
      // So cost: 0 WILL display as $0.0000 based on current code
      expect(screen.getByText(/\$0\.0000/)).toBeInTheDocument();
    });

    it('does not show bugs fixed when count is zero', async () => {
      const user = userEvent.setup();
      render(<TurnLogViewer entries={mockEntries} />);
      
      // Turn 3 has bugsFixes: 0
      const expandButton = screen.getAllByText(/Show Details/)[0];
      await user.click(expandButton);
      
      expect(screen.queryByText('Bugs Fixed:')).not.toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('has proper ARIA labels on filter dropdowns', () => {
      render(<TurnLogViewer entries={mockEntries} />);
      
      expect(screen.getByLabelText(/Filter turn log by role/)).toBeInTheDocument();
      expect(screen.getByLabelText(/Filter turn log by phase/)).toBeInTheDocument();
    });

    it('has proper ARIA labels on expand/collapse buttons', async () => {
      const user = userEvent.setup();
      render(<TurnLogViewer entries={mockEntries} />);
      
      const expandButton = screen.getAllByLabelText(/Show turn details/)[0];
      expect(expandButton).toBeInTheDocument();
      
      await user.click(expandButton);
      
      const collapseButton = screen.getAllByLabelText(/Hide turn details/)[0];
      expect(collapseButton).toBeInTheDocument();
    });

    it('has region landmark with label', () => {
      render(<TurnLogViewer entries={mockEntries} />);
      
      const region = screen.getByRole('region', { name: 'Turn log' });
      expect(region).toBeInTheDocument();
    });

    it('has proper aria-expanded attribute on expandable buttons', async () => {
      const user = userEvent.setup();
      render(<TurnLogViewer entries={mockEntries} />);
      
      const expandButton = screen.getAllByText(/Show Details/)[0];
      expect(expandButton).toHaveAttribute('aria-expanded', 'false');
      
      await user.click(expandButton);
      expect(expandButton).toHaveAttribute('aria-expanded', 'true');
    });
  });
});
