import { useEffect, useState } from 'react';
import type { Task } from '../types/state';
import type { PhaseDefinition, RoleDefinition } from '../types/projects';
import type { AgentInfo } from '../types/agents';

interface TaskEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (values: Partial<Task>) => void;
  task?: Task | null;
  projectId?: string | null;
  phases?: PhaseDefinition[];
  roles?: RoleDefinition[];
  agents?: AgentInfo[];
}

const STATUS_OPTIONS: Array<{ value: Task['status']; label: string }> = [
  { value: 'backlog', label: 'Backlog' },
  { value: 'ready', label: 'Ready' },
  { value: 'in-progress', label: 'In Progress' },
  { value: 'review', label: 'Review' },
  { value: 'done', label: 'Done' },
];

export function TaskEditorModal({
  isOpen,
  onClose,
  onSave,
  task,
  projectId,
  phases = [],
  roles = [],
  agents = [],
}: TaskEditorModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [acceptance, setAcceptance] = useState('');
  const [status, setStatus] = useState<Task['status']>('backlog');
  const [phase, setPhase] = useState('');
  const [assignedRole, setAssignedRole] = useState('');
  const [assignedAgent, setAssignedAgent] = useState('');
  const [complexity, setComplexity] = useState<Task['complexity']>('M');
  const [priority, setPriority] = useState(0);
  const [confidence, setConfidence] = useState<string>('');
  const [resultSummary, setResultSummary] = useState('');
  const [resultArtifacts, setResultArtifacts] = useState('');

  // Only reset form when the modal opens or the task ID changes — NOT on every parent re-render.
  // phases/roles are used for defaults but should not trigger a reset while editing.
  const taskId = task?.id ?? null;
  const [prevOpenState, setPrevOpenState] = useState(false);
  const [prevTaskId, setPrevTaskId] = useState<string | null>(null);

  useEffect(() => {
    const shouldReset = (isOpen && !prevOpenState) || (isOpen && taskId !== prevTaskId);
    setPrevOpenState(isOpen);
    setPrevTaskId(taskId);
    if (!shouldReset) return;
    setTitle(task?.title ?? '');
    setDescription(task?.description ?? '');
    setAcceptance(task?.acceptance ?? '');
    setStatus(task?.status ?? 'backlog');
    setPhase(task?.phase ?? phases[0]?.name ?? '');
    setAssignedRole(task?.assignedRole ?? roles[0]?.name ?? '');
    setAssignedAgent(task?.assignedAgent ?? '');
    setComplexity(task?.complexity ?? 'M');
    setPriority(task?.priority ?? 0);
    setConfidence(task?.confidence !== undefined ? String(task.confidence) : '');
    setResultSummary(task?.result?.summary ?? '');
    setResultArtifacts(task?.result?.artifacts?.join(', ') ?? '');
  }, [isOpen, taskId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen) return null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    const artifacts = resultArtifacts
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    const hasResult = resultSummary.trim() || artifacts.length > 0;
    const parsedConfidence = confidence.trim() === '' ? undefined : Number(confidence);
    onSave({
      id: task?.id,
      projectId: task?.projectId ?? projectId ?? undefined,
      title: trimmed,
      description,
      acceptance,
      status,
      phase: phase || task?.phase || 'foundation',
      assignedRole: assignedRole || task?.assignedRole,
      assignedAgent: assignedAgent || task?.assignedAgent,
      complexity,
      priority,
      confidence: Number.isNaN(parsedConfidence as number) ? undefined : parsedConfidence,
      result: hasResult
        ? {
            summary: resultSummary.trim() || undefined,
            artifacts: artifacts.length ? artifacts : undefined,
            completedAt: task?.result?.completedAt,
            sessionKey: task?.result?.sessionKey,
          }
        : undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-gray-900 border border-gray-700 rounded-xl shadow-2xl p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">
            {task ? 'Edit Task' : 'New Task'}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-800 rounded"
          >
            ✕
          </button>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="text-sm text-gray-300">Title</label>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="mt-1 w-full px-3 py-2 rounded bg-gray-800 border border-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
              placeholder="Task title"
              required
            />
          </div>

          <div>
            <label className="text-sm text-gray-300">Description</label>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="mt-1 w-full px-3 py-2 rounded bg-gray-800 border border-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-cyan-400 min-h-[120px]"
              placeholder="What should happen?"
            />
          </div>

          <div>
            <label className="text-sm text-gray-300">Acceptance Criteria</label>
            <textarea
              value={acceptance}
              onChange={(event) => setAcceptance(event.target.value)}
              className="mt-1 w-full px-3 py-2 rounded bg-gray-800 border border-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-cyan-400 min-h-[80px]"
              placeholder="How do we know it's done?"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-gray-300">Status</label>
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as Task['status'])}
                className="mt-1 w-full px-3 py-2 rounded bg-gray-800 border border-gray-700 text-white"
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm text-gray-300">Phase</label>
              <input
                value={phase}
                onChange={(event) => setPhase(event.target.value)}
                className="mt-1 w-full px-3 py-2 rounded bg-gray-800 border border-gray-700 text-white"
                list="phase-options"
                placeholder="Phase"
              />
              {phases.length > 0 && (
                <datalist id="phase-options">
                  {phases.map((entry) => (
                    <option key={entry.name} value={entry.name} />
                  ))}
                </datalist>
              )}
            </div>

            <div>
              <label className="text-sm text-gray-300">Assigned Role</label>
              <input
                value={assignedRole}
                onChange={(event) => setAssignedRole(event.target.value)}
                className="mt-1 w-full px-3 py-2 rounded bg-gray-800 border border-gray-700 text-white"
                list="role-options"
                placeholder="Role"
              />
              {roles.length > 0 && (
                <datalist id="role-options">
                  {roles.map((entry) => (
                    <option key={entry.name} value={entry.name} />
                  ))}
                </datalist>
              )}
            </div>

            <div>
              <label className="text-sm text-gray-300">Assigned Agent</label>
              <input
                value={assignedAgent}
                onChange={(event) => setAssignedAgent(event.target.value)}
                className="mt-1 w-full px-3 py-2 rounded bg-gray-800 border border-gray-700 text-white"
                list="agent-options"
                placeholder="Agent id"
              />
              {agents && agents.length > 0 && (
                <datalist id="agent-options">
                  {agents.map((agent) => (
                    <option key={agent.id} value={agent.id} />
                  ))}
                </datalist>
              )}
            </div>

            <div>
              <label className="text-sm text-gray-300">Complexity</label>
              <select
                value={complexity}
                onChange={(event) => setComplexity(event.target.value as Task['complexity'])}
                className="mt-1 w-full px-3 py-2 rounded bg-gray-800 border border-gray-700 text-white"
              >
                <option value="S">Small</option>
                <option value="M">Medium</option>
                <option value="L">Large</option>
              </select>
            </div>

            <div>
              <label className="text-sm text-gray-300">Priority</label>
              <input
                type="number"
                value={priority}
                onChange={(event) => setPriority(Number(event.target.value))}
                className="mt-1 w-full px-3 py-2 rounded bg-gray-800 border border-gray-700 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-gray-300">Confidence (0-1)</label>
              <input
                type="number"
                min={0}
                max={1}
                step={0.01}
                value={confidence}
                onChange={(event) => setConfidence(event.target.value)}
                className="mt-1 w-full px-3 py-2 rounded bg-gray-800 border border-gray-700 text-white"
              />
            </div>
            <div>
              <label className="text-sm text-gray-300">Result Artifacts (comma-separated)</label>
              <input
                value={resultArtifacts}
                onChange={(event) => setResultArtifacts(event.target.value)}
                className="mt-1 w-full px-3 py-2 rounded bg-gray-800 border border-gray-700 text-white"
                placeholder="src/App.tsx, workspace/tasks/task-123.json"
              />
            </div>
          </div>

          <div>
            <label className="text-sm text-gray-300">Result Summary</label>
            <textarea
              value={resultSummary}
              onChange={(event) => setResultSummary(event.target.value)}
              className="mt-1 w-full px-3 py-2 rounded bg-gray-800 border border-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-cyan-400 min-h-[80px]"
              placeholder="What was completed?"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded bg-gray-700 text-gray-200 hover:bg-gray-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-cyan-600 text-white hover:bg-cyan-500"
            >
              Save Task
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
