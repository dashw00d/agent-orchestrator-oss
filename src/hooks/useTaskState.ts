import { useState, useCallback, useEffect } from 'react'
import {
  listTasks,
  createTask,
  updateTask,
  deleteTask,
  spawnAgent,
  writeCheckpoint,
} from '../utils/apiClient'
import type { Task, TaskNote } from '../types/state'
import type { ProjectConfig, SpecialistPrompt } from '../types/projects'
import type { AgentInfo } from '../types/agents'
import type { Checkpoint } from '../types/autonomy'
import { useToast } from './useToast'

export interface TaskState {
  tasks: Task[]
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>
  refreshTasks: (projectId: string) => Promise<void>
  handleCreateTask: (values: Partial<Task>) => Promise<void>
  handleUpdateTask: (id: string, patch: Partial<Task>) => Promise<void>
  handleDeleteTask: (id: string) => Promise<void>
  handleAddNote: (id: string, note: TaskNote) => Promise<void>
  handleApproveTask: (id: string) => Promise<void>
  handleRequestChanges: (id: string, noteText: string) => Promise<void>
  handleDispatchTask: (
    task: Task,
    role?: string,
    model?: string,
    opts?: {
      activeProject?: ProjectConfig | null
      projectPrompts?: SpecialistPrompt[]
      agents?: AgentInfo[]
      onCheckpointCreated?: (checkpoint: Checkpoint) => void
    }
  ) => Promise<void>
}

/**
 * Custom hook for managing task state and operations
 * 
 * Responsibilities:
 * - Load and manage list of tasks for active project
 * - Handle CRUD operations for tasks
 * - Manage task notes and status transitions
 * - Handle task dispatch to agents
 * - Create checkpoints when tasks are dispatched
 * 
 * @returns {TaskState} Task state and management functions
 */
export function useTaskState(activeProjectId: string | null): TaskState {
  const [tasks, setTasks] = useState<Task[]>([])
  const toast = useToast()

  // Auto-load tasks when activeProjectId changes
  useEffect(() => {
    if (activeProjectId) {
      listTasks(activeProjectId).then(setTasks).catch(() => {})
    } else {
      setTasks([])
    }
  }, [activeProjectId])

  /**
   * Refresh tasks for a specific project
   */
  const refreshTasks = useCallback(
    async (projectId: string) => {
      try {
        const taskList = await listTasks(projectId)
        setTasks(taskList)
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to load tasks'
        toast.error(message, 4000)
      }
    },
    [toast]
  )

  /**
   * Create a new task
   */
  const handleCreateTask = useCallback(
    async (values: Partial<Task>) => {
      const projectId = values.projectId || activeProjectId
      if (!projectId) {
        toast.error('Select a project before creating tasks', 3000)
        return
      }
      const created = await createTask({ ...values, projectId })
      if (!created) {
        toast.error('Failed to create task', 4000)
        return
      }
      setTasks((prev) => [created, ...prev])
    },
    [activeProjectId, toast]
  )

  /**
   * Update an existing task
   */
  const handleUpdateTask = useCallback(
    async (id: string, patch: Partial<Task>) => {
      const updated = await updateTask(id, patch)
      if (!updated) {
        toast.error('Failed to update task', 4000)
        return
      }
      setTasks((prev) => prev.map((task) => (task.id === id ? updated : task)))
    },
    [toast]
  )

  /**
   * Delete a task
   */
  const handleDeleteTask = useCallback(
    async (id: string) => {
      const ok = await deleteTask(id)
      if (!ok) {
        toast.error('Failed to delete task', 4000)
        return
      }
      setTasks((prev) => prev.filter((task) => task.id !== id))
    },
    [toast]
  )

  /**
   * Add a note to a task
   */
  const handleAddNote = useCallback(
    async (id: string, note: TaskNote) => {
      const target = tasks.find((task) => task.id === id)
      if (!target) return
      const updatedNotes = [...(target.notes || []), note]
      const updated = await updateTask(id, { notes: updatedNotes })
      if (!updated) {
        toast.error('Failed to add note', 4000)
        return
      }
      setTasks((prev) => prev.map((task) => (task.id === id ? updated : task)))
    },
    [tasks, toast]
  )

  /**
   * Approve a task (move to done status)
   */
  const handleApproveTask = useCallback(
    async (id: string) => {
      const updated = await updateTask(id, {
        status: 'done',
        completedAt: new Date().toISOString(),
      })
      if (!updated) {
        toast.error('Failed to approve task', 4000)
        return
      }
      setTasks((prev) => prev.map((task) => (task.id === id ? updated : task)))
      toast.success('Task approved', 2000)
    },
    [toast]
  )

  /**
   * Request changes on a task (move back to ready with note)
   */
  const handleRequestChanges = useCallback(
    async (id: string, noteText: string) => {
      const target = tasks.find((task) => task.id === id)
      if (!target) return
      const updatedNotes: TaskNote[] = [
        ...(target.notes || []),
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          text: noteText || 'Requested changes',
          createdAt: new Date().toISOString(),
          createdBy: 'human',
        },
      ]
      const updated = await updateTask(id, {
        status: 'ready',
        notes: updatedNotes,
      })
      if (!updated) {
        toast.error('Failed to request changes', 4000)
        return
      }
      setTasks((prev) => prev.map((task) => (task.id === id ? updated : task)))
      toast.success('Changes requested', 2000)
    },
    [tasks, toast]
  )

  /**
   * Dispatch a task to an agent
   */
  const handleDispatchTask = useCallback(
    async (
      task: Task,
      role?: string,
      model?: string,
      opts?: {
        activeProject?: ProjectConfig | null
        projectPrompts?: SpecialistPrompt[]
        agents?: AgentInfo[]
        onCheckpointCreated?: (checkpoint: Checkpoint) => void
      }
    ) => {
      const { activeProject, projectPrompts = [], agents = [], onCheckpointCreated } = opts || {}

      const resolvedRole = role || task.assignedRole || activeProject?.currentRole
      const prompt = projectPrompts.find((entry) =>
        [entry.role, entry.key, entry.label]
          .filter(Boolean)
          .some(
            (value) =>
              String(value).toLowerCase() ===
              String(resolvedRole || '').toLowerCase()
          )
      )
      const agentMatch = task.assignedAgent
        ? agents.find((agent) => agent.id === task.assignedAgent)
        : agents.find((agent) =>
            [agent.id, agent.name, agent.identity?.name]
              .filter(Boolean)
              .some(
                (value) =>
                  String(value).toLowerCase() ===
                  String(resolvedRole || '').toLowerCase()
              )
          )

      const result = await spawnAgent(task, {
        role: resolvedRole,
        model: model || prompt?.model,
        prompt: prompt?.prompt,
        agentId: agentMatch?.id,
        project: activeProject ?? undefined,
      })

      if (!result.ok) {
        toast.error(result.error || 'Failed to dispatch agent', 4000)
        return
      }

      toast.success('Agent dispatched', 2500)

      // Create checkpoint
      const checkpoint: Checkpoint = {
        taskId: task.id,
        sessionKey: result.sessionKey || task.sessionKey || 'pending',
        status: 'in_progress',
        stepsCompleted: [],
        currentStep: {
          step: 1,
          description: 'Task dispatched',
          startedAt: new Date().toISOString(),
        },
        metadata: {
          createdAt: new Date().toISOString(),
          lastUpdated: new Date().toISOString(),
          totalSteps: 1,
          phase: task.phase || activeProject?.currentPhase || 'foundation',
          complexity: task.complexity || 'M',
          agentRole: resolvedRole || 'implementer',
          model: model || prompt?.model,
        },
        confidence: typeof task.confidence === 'number' ? task.confidence : 0.5,
        riskLevel: 'low',
      }

      writeCheckpoint(checkpoint).then((ok) => {
        if (ok && onCheckpointCreated) {
          onCheckpointCreated(checkpoint)
        }
      })

      // Update task status and assignment
      if (task.status !== 'in-progress') {
        handleUpdateTask(task.id, {
          status: 'in-progress',
          assignedRole: resolvedRole ?? task.assignedRole,
          assignedAgent: agentMatch?.id ?? task.assignedAgent,
          sessionKey: result.sessionKey ?? task.sessionKey,
        })
      } else if (result.sessionKey) {
        handleUpdateTask(task.id, { sessionKey: result.sessionKey })
      }
    },
    [handleUpdateTask, toast]
  )

  return {
    tasks,
    setTasks,
    refreshTasks,
    handleCreateTask,
    handleUpdateTask,
    handleDeleteTask,
    handleAddNote,
    handleApproveTask,
    handleRequestChanges,
    handleDispatchTask,
  }
}
