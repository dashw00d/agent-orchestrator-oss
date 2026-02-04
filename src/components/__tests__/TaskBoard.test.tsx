import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import TaskBoard from '../TaskBoard';
import { Task } from '../../types/state';

// Default props for testing
const defaultProps = {
  phases: [],
  roles: [],
  onCreateTask: () => {},
  onUpdateTask: () => {},
  onAddNote: () => {},
  onCreateBlocker: () => {},
};

// Tests use aria-label selectors for accessibility and test stability
describe('TaskBoard', () => {
  it('renders five columns: Backlog, Ready, In Progress, Review, Done', () => {
    render(<TaskBoard {...defaultProps} tasks={[]} />);
    
    expect(screen.getByText('Backlog')).toBeInTheDocument();
    expect(screen.getByText('Ready')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(screen.getByText('Review')).toBeInTheDocument();
    expect(screen.getByText('Done')).toBeInTheDocument();
  });

  it('displays "No tasks" message when all columns are empty', () => {
    render(<TaskBoard {...defaultProps} tasks={[]} />);
    
    const noTasksMessages = screen.getAllByText('No tasks');
    expect(noTasksMessages).toHaveLength(5); // One for each column
  });

  it('displays correct task counts in column headers', () => {
    const tasks: Task[] = [
      {
        title: 'Task 1',
        complexity: 'S',
        phase: 'foundation',
        status: 'backlog',
        description: 'Backlog task',
        acceptance: 'Done when complete',
      },
      {
        title: 'Task 2',
        complexity: 'M',
        phase: 'core-ui',
        status: 'in-progress',
        description: 'In progress task',
        acceptance: 'Working',
      },
      {
        title: 'Task 3',
        complexity: 'L',
        phase: 'polish',
        status: 'done',
        description: 'Done task',
        acceptance: 'Done',
        completedAt: 'Turn 10',
      },
      {
        title: 'Task 4',
        complexity: 'S',
        phase: 'foundation',
        status: 'done',
        description: 'Another done',
        acceptance: 'Also done',
        completedAt: 'Turn 11',
      },
    ];

    render(<TaskBoard {...defaultProps} tasks={tasks} />);
    
    // Backlog should have 1 task
    const backlogSection = screen.getByLabelText('Backlog column');
    expect(backlogSection).toHaveTextContent('1');
    
    // In Progress should have 1 task
    const inProgressSection = screen.getByLabelText('In Progress column');
    expect(inProgressSection).toHaveTextContent('1');
    
    // Done should have 2 tasks
    const doneSection = screen.getByLabelText('Done column');
    expect(doneSection).toHaveTextContent('2');
  });

  it('displays tasks in correct columns based on status', () => {
    const tasks: Task[] = [
      {
        title: 'Backlog Task',
        complexity: 'S',
        phase: 'foundation',
        status: 'backlog',
        description: 'This should be in Backlog',
        acceptance: 'Done',
      },
      {
        title: 'In Progress Task',
        complexity: 'M',
        phase: 'core-ui',
        status: 'in-progress',
        description: 'This should be in In Progress',
        acceptance: 'Working',
      },
      {
        title: 'Done Task',
        complexity: 'L',
        phase: 'polish',
        status: 'done',
        description: 'This should be in Done',
        acceptance: 'Done',
        completedAt: 'Turn 5',
      },
    ];

    render(<TaskBoard {...defaultProps} tasks={tasks} />);
    
    // Check Backlog column
    const backlogSection = screen.getByLabelText('Backlog column');
    expect(backlogSection).toHaveTextContent('Backlog Task');
    
    // Check In Progress column
    const inProgressSection = screen.getByLabelText('In Progress column');
    expect(inProgressSection).toHaveTextContent('In Progress Task');
    
    // Check Done column
    const doneSection = screen.getByLabelText('Done column');
    expect(doneSection).toHaveTextContent('Done Task');
  });

  it('renders task title, description, and badges', () => {
    const tasks: Task[] = [
      {
        title: 'Test Task Title',
        complexity: 'M',
        phase: 'agent-integration',
        status: 'backlog',
        description: 'This is a detailed task description that explains what needs to be done.',
        acceptance: 'Task is accepted when all criteria are met',
      },
    ];

    render(<TaskBoard {...defaultProps} tasks={tasks} />);
    
    expect(screen.getByText('Test Task Title')).toBeInTheDocument();
    expect(screen.getByText(/This is a detailed task description/)).toBeInTheDocument();
    expect(screen.getByText('M')).toBeInTheDocument(); // Complexity badge
    expect(screen.getByText('agent-integration')).toBeInTheDocument(); // Phase badge
  });

  it('displays complexity badges', () => {
    const tasks: Task[] = [
      {
        title: 'Small Task',
        complexity: 'S',
        phase: 'foundation',
        status: 'backlog',
        description: 'Small complexity',
        acceptance: 'Done',
      },
      {
        title: 'Medium Task',
        complexity: 'M',
        phase: 'core-ui',
        status: 'in-progress',
        description: 'Medium complexity',
        acceptance: 'Done',
      },
      {
        title: 'Large Task',
        complexity: 'L',
        phase: 'polish',
        status: 'done',
        description: 'Large complexity',
        acceptance: 'Done',
      },
    ];

    render(<TaskBoard {...defaultProps} tasks={tasks} />);
    
    // All complexity badges should be visible
    expect(screen.getByText('S')).toBeInTheDocument();
    expect(screen.getByText('M')).toBeInTheDocument();
    expect(screen.getByText('L')).toBeInTheDocument();
  });

  it('displays task descriptions with line clamping', () => {
    const longDescription = 'a'.repeat(150); // 150 character description
    const tasks: Task[] = [
      {
        title: 'Task with Long Description',
        complexity: 'S',
        phase: 'foundation',
        status: 'backlog',
        description: longDescription,
        acceptance: 'Done',
      },
    ];

    const { container } = render(<TaskBoard {...defaultProps} tasks={tasks} />);
    
    // Description should use line-clamp-2 CSS class
    const descriptionElement = container.querySelector('.line-clamp-2');
    expect(descriptionElement).toBeInTheDocument();
    expect(descriptionElement?.textContent).toContain('aaaa');
  });

  it('renders done tasks correctly', () => {
    const tasks: Task[] = [
      {
        title: 'Done Task',
        complexity: 'M',
        phase: 'polish',
        status: 'done',
        description: 'This task is done',
        acceptance: 'Verified',
      },
    ];

    render(<TaskBoard {...defaultProps} tasks={tasks} />);
    
    expect(screen.getByText('Done Task')).toBeInTheDocument();
    const doneColumn = screen.getByLabelText('Done column');
    expect(doneColumn).toHaveTextContent('Done Task');
  });

  it('shows acceptance criteria in expandable details', async () => {
    const user = userEvent.setup();
    const tasks: Task[] = [
      {
        title: 'Task with Acceptance',
        complexity: 'S',
        phase: 'foundation',
        status: 'backlog',
        description: 'A task with criteria',
        acceptance: 'Task is complete when all tests pass and code is reviewed',
      },
    ];

    render(<TaskBoard {...defaultProps} tasks={tasks} />);
    
    // Click the More button to expand details
    const moreButton = screen.getByText('▼ More');
    await user.click(moreButton);
    
    // Should show "Acceptance" label and full text
    expect(screen.getByText('Acceptance')).toBeInTheDocument();
    expect(screen.getByText(/Task is complete when all tests pass/)).toBeInTheDocument();
  });

  it('does not show acceptance section when acceptance is undefined', () => {
    const tasks: Task[] = [
      {
        title: 'Task without Acceptance',
        complexity: 'S',
        phase: 'foundation',
        status: 'backlog',
        description: 'No acceptance criteria',
      },
    ];

    render(<TaskBoard {...defaultProps} tasks={tasks} />);
    
    expect(screen.queryByText('Acceptance')).not.toBeInTheDocument();
  });

  it('handles multiple tasks in the same column', () => {
    const tasks: Task[] = [
      {
        title: 'Task A',
        complexity: 'S',
        phase: 'foundation',
        status: 'backlog',
        description: 'First task',
        acceptance: 'Done',
      },
      {
        title: 'Task B',
        complexity: 'M',
        phase: 'core-ui',
        status: 'backlog',
        description: 'Second task',
        acceptance: 'Done',
      },
      {
        title: 'Task C',
        complexity: 'L',
        phase: 'polish',
        status: 'backlog',
        description: 'Third task',
        acceptance: 'Done',
      },
    ];

    render(<TaskBoard {...defaultProps} tasks={tasks} />);
    
    const backlogSection = screen.getByLabelText('Backlog column');
    expect(backlogSection).toHaveTextContent('3'); // Count badge
    expect(backlogSection).toHaveTextContent('Task A');
    expect(backlogSection).toHaveTextContent('Task B');
    expect(backlogSection).toHaveTextContent('Task C');
  });
});
