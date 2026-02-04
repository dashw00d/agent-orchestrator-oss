import React, { memo, useMemo, useState } from 'react';
import { List } from 'react-window';
import { Task, TaskNote } from '../types/state';
import type { PhaseDefinition, RoleDefinition } from '../types/projects';
import type { AgentInfo } from '../types/agents';
import { TaskEditorModal } from './TaskEditorModal';
import { AddBlockerModal } from './AddBlockerModal';
import { TaskCard } from './TaskCard';

interface TaskBoardProps {
  tasks: Task[];
  phases: PhaseDefinition[];
  roles: RoleDefinition[];
  agents?: AgentInfo[];
  projectId?: string | null;
  loading?: boolean;
  virtualScrolling?: boolean;
  onCreateTask: (values: Partial<Task>) => void;
  onUpdateTask: (id: string, patch: Partial<Task>) => void;
  onDeleteTask?: (id: string) => void;
  onAddNote: (id: string, note: TaskNote) => void;
  onCreateBlocker: (values: { title: string; description: string; severity: 'low' | 'medium' | 'high' | 'critical'; taskId?: string }) => void;
  onDispatchTask?: (task: Task, role?: string, model?: string) => void;
}

const STATUS_COLUMNS: Array<{ key: Task['status']; label: string; bg: string }> = [
  { key: 'backlog', label: 'Backlog', bg: 'bg-slate-800' },
  { key: 'ready', label: 'Ready', bg: 'bg-slate-800/60' },
  { key: 'in-progress', label: 'In Progress', bg: 'bg-blue-900/30' },
  { key: 'review', label: 'Review', bg: 'bg-purple-900/30' },
  { key: 'done', label: 'Done', bg: 'bg-green-900/30' },
];

function normalizeStatus(status: Task['status']): Task['status'] {
  if (status === 'pending') return 'backlog';
  if (status === 'completed') return 'done';
  if (status === 'archived') return 'done';
  return status;
}

const TaskBoard: React.FC<TaskBoardProps> = memo(({
  tasks,
  phases,
  roles,
  agents,
  projectId,
  loading,
  virtualScrolling = false,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onAddNote,
  onCreateBlocker,
  onDispatchTask,
}) => {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [isBlockerOpen, setIsBlockerOpen] = useState(false);

  const tasksByStatus = useMemo(() => {
    const grouped: Record<string, Task[]> = {};
    STATUS_COLUMNS.forEach((column) => {
      grouped[column.key] = [];
    });
    tasks.forEach((task) => {
      const key = normalizeStatus(task.status);
      grouped[key] = grouped[key] || [];
      grouped[key].push(task);
    });
    Object.values(grouped).forEach((items) => {
      items.sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
    });
    return grouped;
  }, [tasks]);

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-white">Project Tasks</h3>
          <p className="text-xs text-gray-400">
            {projectId ? `Project: ${projectId}` : 'Select a project to manage tasks.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsBlockerOpen(true)}
            className="px-3 py-2 rounded bg-yellow-600 text-white text-sm hover:bg-yellow-500 disabled:opacity-50"
            disabled={!projectId}
          >
            + Add Blocker
          </button>
          <button
            onClick={() => setIsCreateOpen(true)}
            className="px-3 py-2 rounded bg-cyan-600 text-white text-sm hover:bg-cyan-500 disabled:opacity-50"
            disabled={!projectId}
          >
            + New Task
          </button>
        </div>
      </div>

      {loading && (
        <div className="text-sm text-gray-400">Loading project tasks...</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4" role="region" aria-label="Task board">
        {STATUS_COLUMNS.map((column) => (
          <TaskColumn
            key={column.key}
            title={column.label}
            tasks={tasksByStatus[column.key] || []}
            bgColor={column.bg}
            virtualScrolling={virtualScrolling}
            onEdit={setEditTask}
            onUpdateTask={onUpdateTask}
            onDeleteTask={onDeleteTask}
            onAddNote={onAddNote}
            onDispatchTask={onDispatchTask}
          />
        ))}
      </div>

      <TaskEditorModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSave={onCreateTask}
        phases={phases}
        roles={roles}
        agents={agents}
        projectId={projectId}
      />
      <AddBlockerModal
        isOpen={isBlockerOpen}
        onClose={() => setIsBlockerOpen(false)}
        onCreate={(values) => {
          onCreateBlocker(values);
          setIsBlockerOpen(false);
        }}
      />
      <TaskEditorModal
        isOpen={Boolean(editTask)}
        onClose={() => setEditTask(null)}
        onSave={(values) => {
          if (!editTask) return;
          onUpdateTask(editTask.id, values);
        }}
        task={editTask}
        phases={phases}
        roles={roles}
        agents={agents}
        projectId={projectId}
      />
    </div>
  );
});

TaskBoard.displayName = 'TaskBoard';

interface TaskColumnProps {
  title: string;
  tasks: Task[];
  bgColor: string;
  onEdit: (task: Task) => void;
  onUpdateTask: (id: string, patch: Partial<Task>) => void;
  onDeleteTask?: (id: string) => void;
  onAddNote: (id: string, note: TaskNote) => void;
  onDispatchTask?: (task: Task, role?: string, model?: string) => void;
  virtualScrolling?: boolean;
}

const TaskColumn: React.FC<TaskColumnProps> = memo(({
  title,
  tasks,
  bgColor,
  onEdit,
  onUpdateTask,
  onDeleteTask,
  onAddNote,
  onDispatchTask,
  virtualScrolling = false,
}) => {
  // Use virtualization for columns with 20+ tasks
  const useVirtualization = virtualScrolling && tasks.length >= 20;

  return (
    <div className={`${bgColor} rounded-lg p-4 border border-slate-700`} role="region" aria-label={`${title} column`}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-white uppercase tracking-wide">{title}</h3>
        <span className="text-xs text-slate-400 bg-slate-700 px-2 py-1 rounded">
          {tasks.length}
        </span>
      </div>
      <div>
        {tasks.length === 0 ? (
          <p className="text-slate-500 text-xs text-center py-6">No tasks</p>
        ) : useVirtualization ? (
          <List
            defaultHeight={600}
            rowComponent={({ index, style }) => (
              <div style={style}>
                <TaskCard
                  task={tasks[index]}
                  onEdit={onEdit}
                  onUpdateTask={onUpdateTask}
                  onDeleteTask={onDeleteTask}
                  onAddNote={onAddNote}
                  onDispatchTask={onDispatchTask}
                />
              </div>
            )}
            rowCount={tasks.length}
            rowHeight={140}
            rowProps={{}}
            overscanCount={3}
          />
        ) : (
          <div className="space-y-3">
            {tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                onEdit={onEdit}
                onUpdateTask={onUpdateTask}
                onDeleteTask={onDeleteTask}
                onAddNote={onAddNote}
                onDispatchTask={onDispatchTask}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

TaskColumn.displayName = 'TaskColumn';

export default TaskBoard;
