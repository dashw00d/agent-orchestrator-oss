import React from 'react';
import type { Task } from '../types/state';

interface TaskCardActionsProps {
  task: Task;
  onEdit: (task: Task) => void;
  onDelete?: (id: string) => void;
  onDispatch?: (task: Task, role?: string, model?: string) => void;
}

export const TaskCardActions: React.FC<TaskCardActionsProps> = ({
  task,
  onEdit,
  onDelete,
  onDispatch,
}) => {
  return (
    <div className="flex items-center gap-1 shrink-0">
      <button
        className="text-xs px-2 py-1 rounded bg-gray-700 text-gray-200 hover:bg-gray-600"
        onClick={() => onEdit(task)}
        aria-label="Edit task"
      >
        Edit
      </button>
      {onDelete && (
        <button
          className="text-xs px-2 py-1 rounded bg-red-700/80 text-white hover:bg-red-600"
          onClick={() => onDelete(task.id)}
          aria-label="Delete task"
        >
          ×
        </button>
      )}
      {onDispatch && (
        <button
          className="px-2 py-0.5 rounded bg-cyan-700/80 text-white hover:bg-cyan-600 text-xs"
          onClick={() => onDispatch(task, task.assignedRole)}
          aria-label="Dispatch task"
        >
          Dispatch
        </button>
      )}
    </div>
  );
};
