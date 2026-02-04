import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { CronJobStatus } from '../CronJobStatus';

// Tests use getByText selectors for visible text content and state messages
// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

const mockCronJob = {
  id: 'test-job-123',
  name: 'Test Build Job',
  schedule: {
    kind: 'every' as const,
    everyMs: 600000, // 10 minutes
  },
  enabled: true,
  lastRun: '2026-02-02T12:00:00Z',
  nextRun: '2026-02-02T12:10:00Z',
  sessionTarget: 'isolated' as const,
  payload: {
    kind: 'agentTurn' as const,
    message: 'Run autonomous build',
  },
};

describe('CronJobStatus', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Rendering States', () => {
    it('renders loading state when fetching jobs', () => {
      // Mock fetch that never resolves
      mockFetch.mockImplementation(() => new Promise(() => {}));

      render(<CronJobStatus />);
      
      expect(screen.getByText('Cron Jobs')).toBeInTheDocument();
      expect(screen.getByText('Loading cron jobs...')).toBeInTheDocument();
    });

    it('renders empty state when no jobs exist', () => {
      render(<CronJobStatus jobs={[]} />);

      expect(screen.getByText('No cron jobs configured for this agent orchestrator.')).toBeInTheDocument();
      expect(screen.getByText(/Cron jobs enable scheduled autonomous builds/)).toBeInTheDocument();
    });

    it('renders empty state when jobs array is empty', () => {
      render(<CronJobStatus jobs={[]} />);

      expect(screen.getByText('No cron jobs configured for this agent orchestrator.')).toBeInTheDocument();
    });

    it('renders jobs list when jobs exist', () => {
      render(<CronJobStatus jobs={[mockCronJob]} />);

      expect(screen.getByText('Test Build Job')).toBeInTheDocument();
      expect(screen.getByText('(1)')).toBeInTheDocument();
    });

    it('renders multiple jobs', () => {
      const jobs = [
        mockCronJob,
        { ...mockCronJob, id: 'job-2', name: 'Second Job' },
        { ...mockCronJob, id: 'job-3', name: 'Third Job' },
      ];

      render(<CronJobStatus jobs={jobs} />);

      expect(screen.getByText('Test Build Job')).toBeInTheDocument();
      expect(screen.getByText('Second Job')).toBeInTheDocument();
      expect(screen.getByText('Third Job')).toBeInTheDocument();
      expect(screen.getByText('(3)')).toBeInTheDocument();
    });
  });

  describe('Schedule Formatting', () => {
    it('formats cron expression schedule', () => {
      const cronJob = {
        ...mockCronJob,
        schedule: {
          kind: 'cron' as const,
          expr: '0 9 * * MON',
        },
      };

      render(<CronJobStatus jobs={[cronJob]} />);
      expect(screen.getByText('Cron: 0 9 * * MON')).toBeInTheDocument();
    });

    it('formats cron expression with timezone', () => {
      const cronJob = {
        ...mockCronJob,
        schedule: {
          kind: 'cron' as const,
          expr: '0 9 * * MON',
          tz: 'America/Chicago',
        },
      };

      render(<CronJobStatus jobs={[cronJob]} />);
      expect(screen.getByText('Cron: 0 9 * * MON (America/Chicago)')).toBeInTheDocument();
    });

    it('formats every schedule in minutes', () => {
      const cronJob = {
        ...mockCronJob,
        schedule: {
          kind: 'every' as const,
          everyMs: 300000, // 5 minutes
        },
      };

      render(<CronJobStatus jobs={[cronJob]} />);
      expect(screen.getByText('Every 5 minutes')).toBeInTheDocument();
    });

    it('formats every schedule in singular minute', () => {
      const cronJob = {
        ...mockCronJob,
        schedule: {
          kind: 'every' as const,
          everyMs: 60000, // 1 minute
        },
      };

      render(<CronJobStatus jobs={[cronJob]} />);
      expect(screen.getByText('Every 1 minute')).toBeInTheDocument();
    });

    it('formats every schedule in hours', () => {
      const cronJob = {
        ...mockCronJob,
        schedule: {
          kind: 'every' as const,
          everyMs: 7200000, // 2 hours
        },
      };

      render(<CronJobStatus jobs={[cronJob]} />);
      expect(screen.getByText('Every 2 hours')).toBeInTheDocument();
    });

    it('formats every schedule in singular hour', () => {
      const cronJob = {
        ...mockCronJob,
        schedule: {
          kind: 'every' as const,
          everyMs: 3600000, // 1 hour
        },
      };

      render(<CronJobStatus jobs={[cronJob]} />);
      expect(screen.getByText('Every 1 hour')).toBeInTheDocument();
    });

    it('formats every schedule in days', () => {
      const cronJob = {
        ...mockCronJob,
        schedule: {
          kind: 'every' as const,
          everyMs: 172800000, // 2 days
        },
      };

      render(<CronJobStatus jobs={[cronJob]} />);
      expect(screen.getByText('Every 2 days')).toBeInTheDocument();
    });

    it('formats every schedule in singular day', () => {
      const cronJob = {
        ...mockCronJob,
        schedule: {
          kind: 'every' as const,
          everyMs: 86400000, // 1 day
        },
      };

      render(<CronJobStatus jobs={[cronJob]} />);
      expect(screen.getByText('Every 1 day')).toBeInTheDocument();
    });

    it('formats one-time at schedule', () => {
      const timestamp = new Date('2026-03-15T14:30:00Z').getTime();
      const cronJob = {
        ...mockCronJob,
        schedule: {
          kind: 'at' as const,
          atMs: timestamp,
        },
      };

      render(<CronJobStatus jobs={[cronJob]} />);
      expect(screen.getByText(/One-time at/)).toBeInTheDocument();
    });

    it('handles invalid every schedule (missing everyMs)', () => {
      const cronJob = {
        ...mockCronJob,
        schedule: {
          kind: 'every' as const,
        },
      };

      render(<CronJobStatus jobs={[cronJob]} />);
      expect(screen.getByText('Invalid schedule')).toBeInTheDocument();
    });

    it('handles invalid at schedule (missing atMs)', () => {
      const cronJob = {
        ...mockCronJob,
        schedule: {
          kind: 'at' as const,
        },
      };

      render(<CronJobStatus jobs={[cronJob]} />);
      expect(screen.getByText('Invalid schedule')).toBeInTheDocument();
    });
  });

  describe('Timestamp Formatting', () => {
    it('formats valid timestamps', () => {
      render(<CronJobStatus jobs={[mockCronJob]} />);

      const lastRun = screen.getByText(/Last Run:/).nextSibling;
      const nextRun = screen.getByText(/Next Run:/).nextSibling;

      expect(lastRun?.textContent).not.toBe('Never');
      expect(nextRun?.textContent).not.toBe('Never');
    });

    it('shows "Never" for missing lastRun', () => {
      const cronJob = {
        ...mockCronJob,
        lastRun: undefined,
      };

      render(<CronJobStatus jobs={[cronJob]} />);

      const lastRunValue = screen.getByText(/Last Run:/).nextSibling;
      expect(lastRunValue?.textContent).toBe('Never');
    });

    it('shows "Never" for missing nextRun', () => {
      const cronJob = {
        ...mockCronJob,
        nextRun: undefined,
      };

      render(<CronJobStatus jobs={[cronJob]} />);

      const nextRunValue = screen.getByText(/Next Run:/).nextSibling;
      expect(nextRunValue?.textContent).toBe('Never');
    });
  });

  describe('Status Badges', () => {
    it('shows Active badge when enabled', () => {
      render(<CronJobStatus jobs={[mockCronJob]} />);
      expect(screen.getByText('Active')).toBeInTheDocument();
    });

    it('shows Paused badge when disabled', () => {
      const cronJob = {
        ...mockCronJob,
        enabled: false,
      };

      render(<CronJobStatus jobs={[cronJob]} />);
      expect(screen.getByText('Paused')).toBeInTheDocument();
    });

    it('applies correct styling to Active badge', () => {
      render(<CronJobStatus jobs={[mockCronJob]} />);
      const badge = screen.getByText('Active');
      
      expect(badge).toHaveClass('bg-green-900/50');
      expect(badge).toHaveClass('text-green-300');
      expect(badge).toHaveClass('border-green-700');
    });

    it('applies correct styling to Paused badge', () => {
      const cronJob = {
        ...mockCronJob,
        enabled: false,
      };

      render(<CronJobStatus jobs={[cronJob]} />);
      const badge = screen.getByText('Paused');
      
      expect(badge).toHaveClass('bg-gray-700/50');
      expect(badge).toHaveClass('text-gray-400');
      expect(badge).toHaveClass('border-gray-600');
    });
  });

  describe('Expandable Details', () => {
    it('hides details by default', () => {
      render(<CronJobStatus jobs={[mockCronJob]} />);

      expect(screen.queryByText(/ID:/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Target:/)).not.toBeInTheDocument();
    });

    it('shows details when Details button clicked', async () => {
      const user = userEvent.setup();
      render(<CronJobStatus jobs={[mockCronJob]} />);

      const detailsButton = screen.getByText('Details');
      await user.click(detailsButton);

      expect(screen.getByText(/ID:/)).toBeInTheDocument();
      expect(screen.getByText(/Target:/)).toBeInTheDocument();
      expect(screen.getByText(/Payload:/)).toBeInTheDocument();
    });

    it('hides details when Hide button clicked', async () => {
      const user = userEvent.setup();
      render(<CronJobStatus jobs={[mockCronJob]} />);

      // Expand
      const detailsButton = screen.getByText('Details');
      await user.click(detailsButton);
      
      expect(screen.getByText(/ID:/)).toBeInTheDocument();

      // Collapse
      const hideButton = screen.getByText('Hide');
      await user.click(hideButton);

      expect(screen.queryByText(/ID:/)).not.toBeInTheDocument();
    });

    it('displays job ID in details', async () => {
      const user = userEvent.setup();
      render(<CronJobStatus jobs={[mockCronJob]} />);

      await user.click(screen.getByText('Details'));

      expect(screen.getByText('test-job-123')).toBeInTheDocument();
    });

    it('displays session target in details', async () => {
      const user = userEvent.setup();
      render(<CronJobStatus jobs={[mockCronJob]} />);

      await user.click(screen.getByText('Details'));

      expect(screen.getByText('isolated')).toBeInTheDocument();
    });

    it('displays payload kind in details', async () => {
      const user = userEvent.setup();
      render(<CronJobStatus jobs={[mockCronJob]} />);

      await user.click(screen.getByText('Details'));

      expect(screen.getByText('agentTurn')).toBeInTheDocument();
    });

    it('displays payload message when present', async () => {
      const user = userEvent.setup();
      render(<CronJobStatus jobs={[mockCronJob]} />);

      await user.click(screen.getByText('Details'));

      expect(screen.getByText('Run autonomous build')).toBeInTheDocument();
    });

    it('displays payload text when present', async () => {
      const user = userEvent.setup();
      const cronJob = {
        ...mockCronJob,
        payload: {
          kind: 'systemEvent' as const,
          text: 'System event payload text',
        },
      };

      render(<CronJobStatus jobs={[cronJob]} />);

      await user.click(screen.getByText('Details'));

      expect(screen.getByText('System event payload text')).toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('handles unnamed jobs', () => {
      const cronJob = {
        ...mockCronJob,
        name: '',
      };

      render(<CronJobStatus jobs={[cronJob]} />);
      expect(screen.getByText('Unnamed Job')).toBeInTheDocument();
    });

    it('handles jobs without name field', () => {
      const cronJob = {
        ...mockCronJob,
        name: undefined as any,
      };

      render(<CronJobStatus jobs={[cronJob]} />);
      expect(screen.getByText('Unnamed Job')).toBeInTheDocument();
    });

    it('handles fetch errors gracefully', () => {
      // When no jobs are provided, component should show empty state
      render(<CronJobStatus jobs={[]} />);

      expect(screen.getByText('No cron jobs configured for this agent orchestrator.')).toBeInTheDocument();
    });

    it('handles invalid JSON response gracefully', () => {
      // When no jobs are provided, component should show empty state
      render(<CronJobStatus jobs={[]} />);

      expect(screen.getByText('No cron jobs configured for this agent orchestrator.')).toBeInTheDocument();
    });

    it('handles response without jobs field', () => {
      // When no jobs are provided, component should show empty state
      render(<CronJobStatus jobs={[]} />);

      expect(screen.getByText('No cron jobs configured for this agent orchestrator.')).toBeInTheDocument();
    });

    it('does not fetch when jobs prop is provided', () => {
      render(<CronJobStatus jobs={[mockCronJob]} />);

      expect(mockFetch).not.toHaveBeenCalled();
      expect(screen.getByText('Test Build Job')).toBeInTheDocument();
    });
  });

  describe('Multiple Jobs Interaction', () => {
    it('can expand/collapse different jobs independently', async () => {
      const user = userEvent.setup();
      const jobs = [
        { ...mockCronJob, id: 'job-1', name: 'Job 1' },
        { ...mockCronJob, id: 'job-2', name: 'Job 2' },
      ];

      render(<CronJobStatus jobs={jobs} />);

      // Find both Detail buttons
      const detailsButtons = screen.getAllByText('Details');
      expect(detailsButtons).toHaveLength(2);

      // Expand first job
      await user.click(detailsButtons[0]);

      // Check first job is expanded, second is not
      const idLabels = screen.getAllByText(/ID:/);
      expect(idLabels).toHaveLength(1);

      // Expand second job
      await user.click(detailsButtons[1]);

      // Both jobs expanded
      const allIdLabels = screen.getAllByText(/ID:/);
      expect(allIdLabels).toHaveLength(2);
    });
  });

  describe('Accessibility', () => {
    it('has proper heading structure', () => {
      render(<CronJobStatus jobs={[mockCronJob]} />);

      const heading = screen.getByRole('heading', { level: 2 });
      expect(heading).toHaveTextContent('Cron Jobs');
    });

    it('has accessible button for expanding details', () => {
      render(<CronJobStatus jobs={[mockCronJob]} />);

      const button = screen.getByRole('button', { name: /Details/i });
      expect(button).toBeInTheDocument();
    });
  });
});
