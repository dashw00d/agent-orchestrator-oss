import React, { memo, useState } from 'react';
import type { Task, TaskNote } from '../types/state';
import { TaskCardActions } from './TaskCardActions';

interface TaskCardProps {
  task: Task;
  onEdit: (task: Task) => void;
  onUpdateTask: (id: string, patch: Partial<Task>) => void;
  onDeleteTask?: (id: string) => void;
  onAddNote: (id: string, note: TaskNote) => void;
  onDispatchTask?: (task: Task, role?: string, model?: string) => void;
}

const STATUS_COLUMNS: Array<{ key: Task['status']; label: string }> = [
  { key: 'backlog', label: 'Backlog' },
  { key: 'ready', label: 'Ready' },
  { key: 'in-progress', label: 'In Progress' },
  { key: 'review', label: 'Review' },
  { key: 'done', label: 'Done' },
];

function normalizeStatus(status: Task['status']): Task['status'] {
  if (status === 'pending') return 'backlog';
  if (status === 'completed') return 'done';
  if (status === 'archived') return 'done';
  return status;
}

export const TaskCard: React.FC<TaskCardProps> = memo(({
  task,
  onEdit,
  onUpdateTask,
  onDeleteTask,
  onAddNote,
  onDispatchTask,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');

  const statusValue = normalizeStatus(task.status);
  const latestNote = task.notes && task.notes.length > 0 ? task.notes[task.notes.length - 1] : null;
  const hasDetails = Boolean(task.description || task.acceptance || task.result?.summary);

  const handleAddNote = () => {
    const trimmed = noteDraft.trim();
    if (!trimmed) return;
    onAddNote(task.id, {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text: trimmed,
      createdAt: new Date().toISOString(),
      createdBy: 'human',
    });
    setNoteDraft('');
    setShowNotes(true);
  };

  return (
    <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-3 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <button
            className="text-sm font-semibold text-white text-left hover:text-cyan-300 transition-colors"
            onClick={() => onEdit(task)}
            title="Click to edit"
          >
            {task.title}
          </button>
        </div>
        <TaskCardActions
          task={task}
          onEdit={onEdit}
          onDelete={onDeleteTask}
          onDispatch={onDispatchTask}
        />
      </div>

      <div className="flex flex-wrap gap-1.5 text-xs">
        <span className={`px-1.5 py-0.5 rounded text-white ${
          task.complexity === 'S' ? 'bg-green-600' :
          task.complexity === 'L' ? 'bg-red-600' :
          'bg-yellow-600'
        }`}>
          {task.complexity || 'M'}
        </span>
        {task.phase && <span className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-300">{task.phase}</span>}
        {task.assignedRole && (
          <span className="px-1.5 py-0.5 rounded bg-indigo-600/70 text-white">{task.assignedRole}</span>
        )}
        {typeof task.confidence === 'number' && (
          <span className="px-1.5 py-0.5 rounded bg-amber-700/70 text-white">
            {Math.round(task.confidence * 100)}%
          </span>
        )}
      </div>

      {/* Truncated description — 2 lines max */}
      {task.description && (
        <p className="text-xs text-slate-400 line-clamp-2">{task.description}</p>
      )}

      {/* Latest note snippet */}
      {latestNote && !showNotes && (
        <div className="text-xs text-slate-300 bg-slate-800/40 rounded px-2 py-1.5 line-clamp-1">
          <span className="text-slate-500">{latestNote.createdBy}:</span> {latestNote.text}
        </div>
      )}

      {/* Expanded details */}
      {expanded && (
        <div className="space-y-2 border-t border-slate-700/50 pt-2">
          {task.description && (
            <div className="text-xs text-slate-200 bg-slate-800/60 rounded p-2">
              <div className="text-[10px] text-slate-400 mb-1 font-medium">Description</div>
              <div className="whitespace-pre-wrap">{task.description}</div>
            </div>
          )}
          {task.acceptance && (
            <div className="text-xs text-slate-200 bg-slate-800/60 rounded p-2">
              <div className="text-[10px] text-slate-400 mb-1 font-medium">Acceptance</div>
              <div className="whitespace-pre-wrap">{task.acceptance}</div>
            </div>
          )}
          {task.result?.summary && (
            <div className="text-xs text-slate-200 bg-slate-800/60 rounded p-2">
              <div className="text-[10px] text-slate-400 mb-1 font-medium">Result</div>
              <div className="whitespace-pre-wrap">{task.result.summary}</div>
            </div>
          )}
        </div>
      )}

      {/* Action row */}
      <div className="flex items-center justify-between text-xs pt-1">
        <div className="flex items-center gap-2">
          <select
            value={statusValue}
            onChange={(event) => onUpdateTask(task.id, { status: event.target.value as Task['status'] })}
            className="bg-slate-800 border border-slate-700 text-slate-200 rounded px-1.5 py-0.5 text-xs"
            aria-label="Change task status"
          >
            {STATUS_COLUMNS.map((column) => (
              <option key={column.key} value={column.key}>
                {column.label}
              </option>
            ))}
          </select>
          <button
            className="text-slate-400 hover:text-white"
            onClick={() => setShowNotes(!showNotes)}
            aria-label={`${showNotes ? 'Hide' : 'Show'} notes`}
          >
            💬 {task.notes?.length ?? 0}
          </button>
          {hasDetails && (
            <button
              className="text-slate-400 hover:text-white"
              onClick={() => setExpanded(!expanded)}
              aria-label={`${expanded ? 'Collapse' : 'Expand'} details`}
            >
              {expanded ? '▲ Less' : '▼ More'}
            </button>
          )}
        </div>
      </div>

      {showNotes && (
        <div className="space-y-2 border-t border-slate-700/50 pt-2">
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {(task.notes || []).map((note) => (
              <div key={note.id} className="text-xs text-slate-200 bg-slate-800/60 rounded p-2">
                <div className="text-[10px] text-slate-400 mb-1">
                  {note.createdBy} · {new Date(note.createdAt).toLocaleString()}
                </div>
                {note.text}
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={noteDraft}
              onChange={(event) => setNoteDraft(event.target.value)}
              placeholder="Add a note..."
              className="flex-1 px-2 py-1 rounded bg-slate-800 border border-slate-700 text-slate-100 text-xs"
              aria-label="Note text"
            />
            <button
              className="px-2 py-1 rounded bg-slate-700 text-slate-100 hover:bg-slate-600 text-xs"
              onClick={handleAddNote}
              aria-label="Add note"
            >
              Add
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

TaskCard.displayName = 'TaskCard';
