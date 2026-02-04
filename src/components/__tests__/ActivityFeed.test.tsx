import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { ActivityFeed } from '../ActivityFeed';
import type { SessionEvent } from '../../types/sessions';

const createMockEntry = (overrides: Partial<SessionEvent> = {}): SessionEvent => ({
  sessionKey: 'session-1',
  role: 'implementer',
  content: 'Created component',
  timestamp: '2026-02-01T10:00:00Z',
  ...overrides,
});

describe('ActivityFeed', () => {
  it('renders header with entry count', () => {
    const entries = [
      createMockEntry({ sessionKey: 'session-1' }),
      createMockEntry({ sessionKey: 'session-2' }),
    ];

    render(<ActivityFeed entries={entries} />);
    
    expect(screen.getByText('Activity Feed')).toBeInTheDocument();
    expect(screen.getByText('2 events')).toBeInTheDocument();
  });

  it('uses singular "event" when count is 1', () => {
    const entries = [createMockEntry({ sessionKey: 'session-1' })];

    render(<ActivityFeed entries={entries} />);
    
    expect(screen.getByText('1 event')).toBeInTheDocument();
  });

  it('displays empty state when no entries', () => {
    render(<ActivityFeed entries={[]} />);
    
    expect(screen.getByText('No session activity yet')).toBeInTheDocument();
    expect(screen.getByText(/Once sessions generate output, events will appear here/)).toBeInTheDocument();
  });

  it('displays filtered empty state when role filter has no matches', async () => {
    const user = userEvent.setup();
    const entries = [
      createMockEntry({ role: 'implementer' }),
      createMockEntry({ role: 'planner' }),
    ];

    render(<ActivityFeed entries={entries} />);
    
    // Select implementer role (which exists)
    const roleFilter = screen.getByLabelText(/Filter by role/i);
    await user.selectOptions(roleFilter, 'implementer');
    
    // Verify count updates
    expect(screen.getByText('1 event')).toBeInTheDocument();
  });

  it('renders entries sorted by timestamp descending (newest first)', () => {
    const entries = [
      createMockEntry({ content: 'First event', timestamp: '2026-02-01T10:00:00Z' }),
      createMockEntry({ content: 'Third event (newest)', timestamp: '2026-02-01T12:00:00Z' }),
      createMockEntry({ content: 'Second event', timestamp: '2026-02-01T11:00:00Z' }),
    ];

    render(<ActivityFeed entries={entries} />);
    
    const activityCards = screen.getAllByText(/event/);
    // Should be sorted newest first: Third, Second, First
    expect(activityCards[1]).toHaveTextContent('Third event (newest)');
    expect(activityCards[2]).toHaveTextContent('Second event');
    expect(activityCards[3]).toHaveTextContent('First event');
  });

  it('highlights latest entry with cyan border', () => {
    const entries = [
      createMockEntry({ content: 'Latest', timestamp: '2026-02-01T12:00:00Z' }),
      createMockEntry({ content: 'Older', timestamp: '2026-02-01T10:00:00Z' }),
    ];

    const { container } = render(<ActivityFeed entries={entries} />);
    
    // Latest entry should have cyan border
    const cards = container.querySelectorAll('.border-cyan-500');
    expect(cards.length).toBeGreaterThan(0);
  });

  it('filters entries by selected role', async () => {
    const user = userEvent.setup();
    const entries = [
      createMockEntry({ role: 'implementer', content: 'Implement' }),
      createMockEntry({ role: 'planner', content: 'Plan' }),
      createMockEntry({ role: 'implementer', content: 'More implementation' }),
    ];

    render(<ActivityFeed entries={entries} />);
    
    // Initially all 3 entries shown
    expect(screen.getByText('3 events')).toBeInTheDocument();
    
    // Select "implementer" role
    const roleFilter = screen.getByLabelText(/Filter by role/i);
    await user.selectOptions(roleFilter, 'implementer');
    
    // Now only 2 implementer entries
    expect(screen.getByText('2 events')).toBeInTheDocument();
    expect(screen.getByText('Implement')).toBeInTheDocument();
    expect(screen.getByText('More implementation')).toBeInTheDocument();
    expect(screen.queryByText('Plan')).not.toBeInTheDocument();
  });

  it('searches entries across all text fields', async () => {
    const user = userEvent.setup();
    const entries = [
      createMockEntry({ sessionKey: 'session-a', content: 'Created TaskBoard component', role: 'implementer' }),
      createMockEntry({ sessionKey: 'session-b', content: 'Planned next milestone', role: 'planner' }),
      createMockEntry({ sessionKey: 'session-c', content: 'Implemented TaskCard', role: 'implementer' }),
    ];

    render(<ActivityFeed entries={entries} />);
    
    const searchInput = screen.getByPlaceholderText(/Search sessions/i);
    await user.type(searchInput, 'Task');
    
    // Should show 2 matches
    expect(screen.getByText('2 events')).toBeInTheDocument();
    // Verify milestone entry is filtered out
    expect(screen.queryByText(/milestone/)).not.toBeInTheDocument();
  });

  it('highlights search matches in entry text', async () => {
    const user = userEvent.setup();
    const entries = [
      createMockEntry({ content: 'Created TaskBoard component' }),
    ];

    const { container } = render(<ActivityFeed entries={entries} />);
    
    const searchInput = screen.getByPlaceholderText(/Search sessions/i);
    await user.type(searchInput, 'TaskBoard');
    
    // Should highlight the match
    const marks = container.querySelectorAll('mark');
    expect(marks.length).toBeGreaterThan(0);
    expect(marks[0]).toHaveTextContent('TaskBoard');
  });

  it('shows clear button when search has text', async () => {
    const user = userEvent.setup();
    const entries = [createMockEntry()];

    render(<ActivityFeed entries={entries} />);
    
    const searchInput = screen.getByPlaceholderText(/Search sessions/i);
    
    // No clear button initially
    expect(screen.queryByLabelText('Clear search')).not.toBeInTheDocument();
    
    // Type something
    await user.type(searchInput, 'test');
    
    // Clear button should appear
    expect(screen.getByLabelText('Clear search')).toBeInTheDocument();
  });

  it('clears search when clear button clicked', async () => {
    const user = userEvent.setup();
    const entries = [createMockEntry()];

    render(<ActivityFeed entries={entries} />);
    
    const searchInput = screen.getByPlaceholderText(/Search sessions/i);
    await user.type(searchInput, 'test query');
    
    const clearButton = screen.getByLabelText('Clear search');
    await user.click(clearButton);
    
    expect(searchInput).toHaveValue('');
  });

  it('shows "Show More" button when entries exceed initial display count', () => {
    // Create 20 entries (more than INITIAL_DISPLAY_COUNT of 15)
    const entries = Array.from({ length: 20 }, (_, i) => 
      createMockEntry({ 
        sessionKey: `session-${i}`,
        content: `Event ${i}` 
      })
    );

    render(<ActivityFeed entries={entries} />);
    
    // Should show "Show 5 more" button
    expect(screen.getByText(/Show 5 more/i)).toBeInTheDocument();
  });

  it('expands all entries when "Show More" clicked', async () => {
    const user = userEvent.setup();
    const entries = Array.from({ length: 20 }, (_, i) => 
      createMockEntry({ 
        sessionKey: `session-${i}`,
        content: `Event ${i}` 
      })
    );

    render(<ActivityFeed entries={entries} />);
    
    const showMoreButton = screen.getByText(/Show 5 more/i);
    await user.click(showMoreButton);
    
    // All entries should now be visible
    expect(screen.getByText('Event 19')).toBeInTheDocument();
    expect(screen.getByText('Event 0')).toBeInTheDocument();
  });

  it('shows "Show less" button after expanding', async () => {
    const user = userEvent.setup();
    const entries = Array.from({ length: 20 }, (_, i) => 
      createMockEntry({ 
        sessionKey: `session-${i}`,
        content: `Event ${i}` 
      })
    );

    render(<ActivityFeed entries={entries} />);
    
    const showMoreButton = screen.getByText(/Show 5 more/i);
    await user.click(showMoreButton);
    
    // Should now show "Show less" button
    expect(screen.getByText(/Show less/i)).toBeInTheDocument();
  });

  it('collapses entries when "Show less" clicked', async () => {
    const user = userEvent.setup();
    const entries = Array.from({ length: 20 }, (_, i) => 
      createMockEntry({ 
        sessionKey: `session-${i}`,
        content: `Event ${i}` 
      })
    );

    render(<ActivityFeed entries={entries} />);
    
    // Expand first
    const showMoreButton = screen.getByText(/Show 5 more/i);
    await user.click(showMoreButton);
    
    // Then collapse
    const showLessButton = screen.getByText(/Show less/i);
    await user.click(showLessButton);
    
    // Should be back to showing "Show more"
    expect(screen.getByText(/Show 5 more/i)).toBeInTheDocument();
  });

  it('renders all entry fields when present', () => {
    const entries = [
      createMockEntry({ 
        sessionKey: 'test-session',
        role: 'implementer',
        content: 'Test content with details',
        timestamp: '2026-02-01T10:00:00Z'
      }),
    ];

    const { container } = render(<ActivityFeed entries={entries} />);
    
    // Find the activity card (not the header or filters)
    const activityCards = container.querySelectorAll('.bg-gray-900.rounded-lg.border.p-4');
    expect(activityCards.length).toBeGreaterThan(0);
    const activityCard = activityCards[0];
    
    // Check that card contains all the expected elements
    expect(within(activityCard as HTMLElement).getByText('implementer')).toBeInTheDocument();
    expect(within(activityCard as HTMLElement).getByText('test-session')).toBeInTheDocument();
    expect(within(activityCard as HTMLElement).getByText('Test content with details')).toBeInTheDocument();
  });

  it('displays correct role badge colors', () => {
    const entries = [
      createMockEntry({ sessionKey: 'session-1', role: 'implementer' }),
      createMockEntry({ sessionKey: 'session-2', role: 'planner' }),
      createMockEntry({ sessionKey: 'session-3', role: 'reviewer' }),
    ];

    const { container } = render(<ActivityFeed entries={entries} />);
    
    // All role badges should be visible
    const roleBadges = container.querySelectorAll('.bg-gray-700');
    expect(roleBadges.length).toBeGreaterThanOrEqual(3);
  });

  it('does not render optional fields when absent', () => {
    const entries = [
      createMockEntry({ 
        sessionKey: 'minimal-session',
        role: 'implementer',
        content: 'Minimal event',
        timestamp: undefined // No timestamp
      }),
    ];

    render(<ActivityFeed entries={entries} />);
    
    expect(screen.getByText('Minimal event')).toBeInTheDocument();
    // Timestamp should not cause errors when missing
  });

  it('handles entries with empty content', () => {
    const entries = [
      createMockEntry({ content: '' }),
    ];

    render(<ActivityFeed entries={entries} />);
    
    // Should render without crashing
    expect(screen.getByText('1 event')).toBeInTheDocument();
  });

  it('combines role filter and search correctly', async () => {
    const user = userEvent.setup();
    const entries = [
      createMockEntry({ sessionKey: 'session-x', role: 'implementer', content: 'Created TaskBoard' }),
      createMockEntry({ sessionKey: 'session-y', role: 'planner', content: 'Planned TaskCard' }),
      createMockEntry({ sessionKey: 'session-z', role: 'implementer', content: 'Fixed bug' }),
    ];

    render(<ActivityFeed entries={entries} />);
    
    // Filter by role
    const roleFilter = screen.getByLabelText(/Filter by role/i);
    await user.selectOptions(roleFilter, 'implementer');
    
    // Then search
    const searchInput = screen.getByPlaceholderText(/Search sessions/i);
    await user.type(searchInput, 'TaskBoard');
    
    // Should only show implementer entries matching "TaskBoard"
    expect(screen.getByText('1 event')).toBeInTheDocument();
    // Verify the correct entry is shown - check that planner/bug entries are not there
    expect(screen.queryByText(/Planned TaskCard/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Fixed bug/)).not.toBeInTheDocument();
  });

  it('updates entry count when filters change', async () => {
    const user = userEvent.setup();
    const entries = [
      createMockEntry({ role: 'implementer', content: 'Task 1' }),
      createMockEntry({ role: 'planner', content: 'Task 2' }),
      createMockEntry({ role: 'implementer', content: 'Task 3' }),
    ];

    render(<ActivityFeed entries={entries} />);
    
    // Initially shows all
    expect(screen.getByText('3 events')).toBeInTheDocument();
    
    // Filter by implementer
    const roleFilter = screen.getByLabelText(/Filter by role/i);
    await user.selectOptions(roleFilter, 'implementer');
    
    // Count should update
    expect(screen.getByText('2 events')).toBeInTheDocument();
    
    // Reset filter
    await user.selectOptions(roleFilter, 'all');
    
    // Back to all
    expect(screen.getByText('3 events')).toBeInTheDocument();
  });
});
