import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { TaskCard } from '../TaskCard';
import { Task } from '../../types/state';

const mockTask: Task = {
  id: 'test-task-1',
  title: 'Test Task',
  complexity: 'M',
  phase: 'foundation',
  status: 'backlog',
  description: 'This is a test task description',
  acceptance: 'Task is complete when tests pass',
};

const defaultProps = {
  task: mockTask,
  onEdit: vi.fn(),
  onUpdateTask: vi.fn(),
  onAddNote: vi.fn(),
};

describe('TaskCard', () => {
  it('renders task title and description', () => {
    render(<TaskCard {...defaultProps} />);
    
    expect(screen.getByText('Test Task')).toBeInTheDocument();
    expect(screen.getByText(/This is a test task description/)).toBeInTheDocument();
  });

  it('renders complexity badge', () => {
    render(<TaskCard {...defaultProps} />);
    
    expect(screen.getByText('M')).toBeInTheDocument();
  });

  it('renders phase badge when present', () => {
    render(<TaskCard {...defaultProps} />);
    
    expect(screen.getByText('foundation')).toBeInTheDocument();
  });

  it('renders status dropdown', () => {
    render(<TaskCard {...defaultProps} />);
    
    const statusSelect = screen.getByLabelText('Change task status');
    expect(statusSelect).toBeInTheDocument();
    expect(statusSelect).toHaveValue('backlog');
  });

  it('calls onEdit when title is clicked', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    
    render(<TaskCard {...defaultProps} onEdit={onEdit} />);
    
    const titleButton = screen.getByText('Test Task');
    await user.click(titleButton);
    
    expect(onEdit).toHaveBeenCalledWith(mockTask);
  });

  it('calls onEdit when Edit button is clicked', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    
    render(<TaskCard {...defaultProps} onEdit={onEdit} />);
    
    const editButton = screen.getByLabelText('Edit task');
    await user.click(editButton);
    
    expect(onEdit).toHaveBeenCalledWith(mockTask);
  });

  it('calls onDeleteTask when delete button is clicked', async () => {
    const user = userEvent.setup();
    const onDeleteTask = vi.fn();
    
    render(<TaskCard {...defaultProps} onDeleteTask={onDeleteTask} />);
    
    const deleteButton = screen.getByLabelText('Delete task');
    await user.click(deleteButton);
    
    expect(onDeleteTask).toHaveBeenCalledWith('test-task-1');
  });

  it('does not render delete button when onDeleteTask is not provided', () => {
    render(<TaskCard {...defaultProps} />);
    
    expect(screen.queryByLabelText('Delete task')).not.toBeInTheDocument();
  });

  it('renders dispatch button when onDispatchTask is provided', () => {
    const onDispatchTask = vi.fn();
    
    render(<TaskCard {...defaultProps} onDispatchTask={onDispatchTask} />);
    
    expect(screen.getByLabelText('Dispatch task')).toBeInTheDocument();
  });

  it('calls onDispatchTask when dispatch button is clicked', async () => {
    const user = userEvent.setup();
    const onDispatchTask = vi.fn();
    
    render(<TaskCard {...defaultProps} onDispatchTask={onDispatchTask} />);
    
    const dispatchButton = screen.getByLabelText('Dispatch task');
    await user.click(dispatchButton);
    
    expect(onDispatchTask).toHaveBeenCalledWith(mockTask, mockTask.assignedRole);
  });

  it('calls onUpdateTask when status is changed', async () => {
    const user = userEvent.setup();
    const onUpdateTask = vi.fn();
    
    render(<TaskCard {...defaultProps} onUpdateTask={onUpdateTask} />);
    
    const statusSelect = screen.getByLabelText('Change task status');
    await user.selectOptions(statusSelect, 'in-progress');
    
    expect(onUpdateTask).toHaveBeenCalledWith('test-task-1', { status: 'in-progress' });
  });

  it('shows notes count', () => {
    const taskWithNotes: Task = {
      ...mockTask,
      notes: [
        { id: '1', text: 'Note 1', createdAt: new Date().toISOString(), createdBy: 'user' },
        { id: '2', text: 'Note 2', createdAt: new Date().toISOString(), createdBy: 'agent' },
      ],
    };
    
    render(<TaskCard {...defaultProps} task={taskWithNotes} />);
    
    expect(screen.getByText(/💬 2/)).toBeInTheDocument();
  });

  it('expands to show acceptance when More button is clicked', async () => {
    const user = userEvent.setup();
    
    render(<TaskCard {...defaultProps} />);
    
    // Acceptance should not be visible initially
    expect(screen.queryByText('Acceptance')).not.toBeInTheDocument();
    
    // Click More button
    const moreButton = screen.getByLabelText('Expand details');
    await user.click(moreButton);
    
    // Acceptance should now be visible
    expect(screen.getByText('Acceptance')).toBeInTheDocument();
    expect(screen.getByText(/Task is complete when tests pass/)).toBeInTheDocument();
  });

  it('toggles notes section when notes button is clicked', async () => {
    const user = userEvent.setup();
    const taskWithNotes: Task = {
      ...mockTask,
      notes: [
        { id: '1', text: 'Test note', createdAt: new Date().toISOString(), createdBy: 'user' },
      ],
    };
    
    render(<TaskCard {...defaultProps} task={taskWithNotes} />);
    
    // Notes should not be fully visible initially
    expect(screen.queryByPlaceholderText('Add a note...')).not.toBeInTheDocument();
    
    // Click notes button
    const notesButton = screen.getByLabelText('Show notes');
    await user.click(notesButton);
    
    // Notes input should now be visible
    expect(screen.getByPlaceholderText('Add a note...')).toBeInTheDocument();
  });

  it('renders confidence percentage when present', () => {
    const taskWithConfidence: Task = {
      ...mockTask,
      confidence: 0.85,
    };
    
    render(<TaskCard {...defaultProps} task={taskWithConfidence} />);
    
    expect(screen.getByText('85%')).toBeInTheDocument();
  });

  it('renders assigned role badge when present', () => {
    const taskWithRole: Task = {
      ...mockTask,
      assignedRole: 'implementer',
    };
    
    render(<TaskCard {...defaultProps} task={taskWithRole} />);
    
    expect(screen.getByText('implementer')).toBeInTheDocument();
  });
});
