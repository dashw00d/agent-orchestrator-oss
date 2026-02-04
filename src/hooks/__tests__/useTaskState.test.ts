import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useTaskState } from '../useTaskState'
import * as apiClient from '../../utils/apiClient'
import type { Task } from '../../types/state'

// Mock the API client and toast hook
vi.mock('../../utils/apiClient')
vi.mock('../useToast', () => ({
  useToast: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    dismissToast: vi.fn(),
    toasts: [],
  }),
}))

const mockTask1: Task = {
  id: 'task-1',
  projectId: 'project-1',
  title: 'Test Task 1',
  description: 'First test task',
  status: 'ready',
  phase: 'foundation',
  complexity: 'M',
  priority: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

const mockTask2: Task = {
  id: 'task-2',
  projectId: 'project-1',
  title: 'Test Task 2',
  description: 'Second test task',
  status: 'in-progress',
  phase: 'foundation',
  complexity: 'L',
  priority: 2,
  createdAt: '2026-01-02T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
}

describe('useTaskState', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    
    // Default mocks
    vi.mocked(apiClient.listTasks).mockResolvedValue([mockTask1, mockTask2])
    vi.mocked(apiClient.createTask).mockResolvedValue(mockTask1)
    vi.mocked(apiClient.updateTask).mockResolvedValue(mockTask1)
    vi.mocked(apiClient.deleteTask).mockResolvedValue(true)
    vi.mocked(apiClient.spawnAgent).mockResolvedValue({ ok: true, sessionKey: 'test-session' })
    vi.mocked(apiClient.writeCheckpoint).mockResolvedValue(true)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Initial State', () => {
    it('initializes with empty tasks array', () => {
      const { result } = renderHook(() => useTaskState('project-1'))

      expect(result.current.tasks).toEqual([])
    })

    it('provides all required interface methods', () => {
      const { result } = renderHook(() => useTaskState('project-1'))

      expect(typeof result.current.setTasks).toBe('function')
      expect(typeof result.current.refreshTasks).toBe('function')
      expect(typeof result.current.handleCreateTask).toBe('function')
      expect(typeof result.current.handleUpdateTask).toBe('function')
      expect(typeof result.current.handleDeleteTask).toBe('function')
      expect(typeof result.current.handleAddNote).toBe('function')
      expect(typeof result.current.handleApproveTask).toBe('function')
      expect(typeof result.current.handleRequestChanges).toBe('function')
      expect(typeof result.current.handleDispatchTask).toBe('function')
    })
  })

  describe('Task Loading', () => {
    it('refreshes tasks for a project', async () => {
      const { result } = renderHook(() => useTaskState('project-1'))

      await act(async () => {
        await result.current.refreshTasks('project-1')
      })

      expect(apiClient.listTasks).toHaveBeenCalledWith('project-1')
      expect(result.current.tasks).toEqual([mockTask1, mockTask2])
    })

    it('handles task loading error', async () => {
      vi.mocked(apiClient.listTasks).mockRejectedValue(new Error('API Error'))

      const { result } = renderHook(() => useTaskState('project-1'))

      await act(async () => {
        await result.current.refreshTasks('project-1')
      })

      expect(result.current.tasks).toEqual([])
    })

    it('allows setting tasks directly', () => {
      const { result } = renderHook(() => useTaskState('project-1'))

      act(() => {
        result.current.setTasks([mockTask1])
      })

      expect(result.current.tasks).toEqual([mockTask1])
    })
  })

  describe('Task Creation', () => {
    it('creates a new task', async () => {
      const newTask = { ...mockTask1, id: 'task-3', title: 'New Task' }
      vi.mocked(apiClient.createTask).mockResolvedValue(newTask)

      const { result } = renderHook(() => useTaskState('project-1'))

      await act(async () => {
        await result.current.handleCreateTask({
          title: 'New Task',
          description: 'New description',
        })
      })

      expect(apiClient.createTask).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'New Task',
          description: 'New description',
          projectId: 'project-1',
        })
      )

      expect(result.current.tasks).toContainEqual(newTask)
    })

    it('uses provided projectId over active project', async () => {
      const newTask = { ...mockTask1, id: 'task-3', projectId: 'project-2' }
      vi.mocked(apiClient.createTask).mockResolvedValue(newTask)

      const { result } = renderHook(() => useTaskState('project-1'))

      await act(async () => {
        await result.current.handleCreateTask({
          title: 'New Task',
          projectId: 'project-2',
        })
      })

      expect(apiClient.createTask).toHaveBeenCalledWith(
        expect.objectContaining({ projectId: 'project-2' })
      )
    })

    it('handles create task failure', async () => {
      vi.mocked(apiClient.createTask).mockResolvedValue(null)

      const { result } = renderHook(() => useTaskState('project-1'))

      await act(async () => {
        await result.current.handleCreateTask({ title: 'New Task' })
      })

      expect(result.current.tasks).toEqual([])
    })

    it('shows error when no project selected', async () => {
      const { result } = renderHook(() => useTaskState(null))

      await act(async () => {
        await result.current.handleCreateTask({ title: 'New Task' })
      })

      expect(apiClient.createTask).not.toHaveBeenCalled()
    })
  })

  describe('Task Updates', () => {
    it('updates an existing task', async () => {
      const updatedTask = { ...mockTask1, title: 'Updated Title' }
      vi.mocked(apiClient.updateTask).mockResolvedValue(updatedTask)

      const { result } = renderHook(() => useTaskState('project-1'))

      act(() => {
        result.current.setTasks([mockTask1, mockTask2])
      })

      await act(async () => {
        await result.current.handleUpdateTask('task-1', { title: 'Updated Title' })
      })

      expect(apiClient.updateTask).toHaveBeenCalledWith('task-1', { title: 'Updated Title' })
      
      const updatedTasks = result.current.tasks
      expect(updatedTasks.find(t => t.id === 'task-1')?.title).toBe('Updated Title')
    })

    it('handles update task failure', async () => {
      vi.mocked(apiClient.updateTask).mockResolvedValue(null)

      const { result } = renderHook(() => useTaskState('project-1'))

      act(() => {
        result.current.setTasks([mockTask1, mockTask2])
      })

      const originalTitle = mockTask1.title

      await act(async () => {
        await result.current.handleUpdateTask('task-1', { title: 'Updated Title' })
      })

      expect(result.current.tasks.find(t => t.id === 'task-1')?.title).toBe(originalTitle)
    })
  })

  describe('Task Deletion', () => {
    it('deletes a task', async () => {
      vi.mocked(apiClient.deleteTask).mockResolvedValue(true)

      const { result } = renderHook(() => useTaskState('project-1'))

      act(() => {
        result.current.setTasks([mockTask1, mockTask2])
      })

      await act(async () => {
        await result.current.handleDeleteTask('task-1')
      })

      expect(apiClient.deleteTask).toHaveBeenCalledWith('task-1')
      expect(result.current.tasks).toEqual([mockTask2])
    })

    it('handles delete task failure', async () => {
      vi.mocked(apiClient.deleteTask).mockResolvedValue(false)

      const { result } = renderHook(() => useTaskState('project-1'))

      act(() => {
        result.current.setTasks([mockTask1, mockTask2])
      })

      await act(async () => {
        await result.current.handleDeleteTask('task-1')
      })

      expect(result.current.tasks).toEqual([mockTask1, mockTask2])
    })
  })

  describe('Task Notes', () => {
    it('adds a note to a task', async () => {
      const note = { text: 'Test note', createdAt: '2026-01-01T00:00:00.000Z', createdBy: 'user' }
      const taskWithNote = { ...mockTask1, notes: [note] }
      vi.mocked(apiClient.updateTask).mockResolvedValue(taskWithNote)

      const { result } = renderHook(() => useTaskState('project-1'))

      act(() => {
        result.current.setTasks([mockTask1])
      })

      await act(async () => {
        await result.current.handleAddNote('task-1', note)
      })

      expect(apiClient.updateTask).toHaveBeenCalledWith('task-1', {
        notes: [note],
      })
    })

    it('handles add note failure', async () => {
      vi.mocked(apiClient.updateTask).mockResolvedValue(null)

      const { result } = renderHook(() => useTaskState('project-1'))

      act(() => {
        result.current.setTasks([mockTask1])
      })

      const note = { text: 'Test note', createdAt: '2026-01-01T00:00:00.000Z', createdBy: 'user' }

      await act(async () => {
        await result.current.handleAddNote('task-1', note)
      })

      expect(result.current.tasks[0].notes).toBeUndefined()
    })
  })

  describe('Task Approval', () => {
    it('approves a task (sets status to done)', async () => {
      const approvedTask = { ...mockTask1, status: 'done' as const }
      vi.mocked(apiClient.updateTask).mockResolvedValue(approvedTask)

      const { result } = renderHook(() => useTaskState('project-1'))

      act(() => {
        result.current.setTasks([{ ...mockTask1, status: 'review' }])
      })

      await act(async () => {
        await result.current.handleApproveTask('task-1')
      })

      expect(apiClient.updateTask).toHaveBeenCalledWith('task-1', 
        expect.objectContaining({ status: 'done' })
      )
      expect(result.current.tasks[0].status).toBe('done')
    })

    it('handles approve task failure', async () => {
      vi.mocked(apiClient.updateTask).mockResolvedValue(null)

      const { result } = renderHook(() => useTaskState('project-1'))

      act(() => {
        result.current.setTasks([{ ...mockTask1, status: 'review' }])
      })

      await act(async () => {
        await result.current.handleApproveTask('task-1')
      })

      expect(result.current.tasks[0].status).toBe('review')
    })
  })

  describe('Request Changes', () => {
    it('requests changes on a task', async () => {
      const note = { id: '123', text: 'Please fix X', createdAt: '2026-01-01T00:00:00.000Z', createdBy: 'human' }
      const taskWithChanges = { ...mockTask1, status: 'ready' as const, notes: [note] }
      vi.mocked(apiClient.updateTask).mockResolvedValue(taskWithChanges)

      const { result } = renderHook(() => useTaskState('project-1'))

      act(() => {
        result.current.setTasks([{ ...mockTask1, status: 'review' }])
      })

      await act(async () => {
        await result.current.handleRequestChanges('task-1', 'Please fix X')
      })

      const callArgs = vi.mocked(apiClient.updateTask).mock.calls[0]
      expect(callArgs[0]).toBe('task-1')
      expect(callArgs[1]).toMatchObject({
        status: 'ready',
      })
      expect(callArgs[1].notes).toBeDefined()
      expect(Array.isArray(callArgs[1].notes)).toBe(true)
      expect(callArgs[1].notes[0]).toMatchObject({ text: 'Please fix X' })
    })

    it('handles request changes failure', async () => {
      vi.mocked(apiClient.updateTask).mockResolvedValue(null)

      const { result } = renderHook(() => useTaskState('project-1'))

      const taskInReview = { ...mockTask1, id: 'task-review', status: 'review' as const }
      act(() => {
        result.current.setTasks([taskInReview])
      })

      await act(async () => {
        await result.current.handleRequestChanges('task-review', 'Please fix X')
      })

      // Task should remain unchanged on failure
      expect(result.current.tasks[0].status).toBe('review')
    })
  })

  describe('Task Dispatch', () => {
    it('dispatches a task to an agent', async () => {
      const { result } = renderHook(() => useTaskState('project-1'))

      const mockProject = {
        id: 'project-1',
        name: 'Test Project',
        currentPhase: 'foundation',
        currentRole: 'implementer',
      }

      await act(async () => {
        await result.current.handleDispatchTask(mockTask1, 'implementer', 'gpt-4', {
          activeProject: mockProject as any,
          projectPrompts: [],
          agents: [],
        })
      })

      expect(apiClient.spawnAgent).toHaveBeenCalledWith(
        mockTask1,
        expect.objectContaining({
          role: 'implementer',
          model: 'gpt-4',
          project: mockProject,
        })
      )
    })

    it('creates checkpoint on successful dispatch', async () => {
      const mockCheckpointCreated = vi.fn()

      const { result } = renderHook(() => useTaskState('project-1'))

      await act(async () => {
        await result.current.handleDispatchTask(mockTask1, 'implementer', undefined, {
          onCheckpointCreated: mockCheckpointCreated,
        })
      })

      expect(apiClient.writeCheckpoint).toHaveBeenCalled()
      expect(mockCheckpointCreated).toHaveBeenCalledWith(
        expect.objectContaining({
          taskId: 'task-1',
          sessionKey: 'test-session',
          status: 'in_progress',
        })
      )
    })

    it('handles dispatch failure', async () => {
      vi.mocked(apiClient.spawnAgent).mockResolvedValue({ ok: false })

      const { result } = renderHook(() => useTaskState('project-1'))

      await act(async () => {
        await result.current.handleDispatchTask(mockTask1)
      })

      expect(apiClient.writeCheckpoint).not.toHaveBeenCalled()
    })
  })

  describe('Callback Stability', () => {
    it('callbacks are functions', () => {
      const { result } = renderHook(() => useTaskState('project-1'))

      // Verify all callbacks are callable functions
      expect(typeof result.current.refreshTasks).toBe('function')
      expect(typeof result.current.handleCreateTask).toBe('function')
      expect(typeof result.current.handleUpdateTask).toBe('function')
      expect(typeof result.current.handleDeleteTask).toBe('function')
      expect(typeof result.current.handleAddNote).toBe('function')
      expect(typeof result.current.handleApproveTask).toBe('function')
      expect(typeof result.current.handleRequestChanges).toBe('function')
      expect(typeof result.current.handleDispatchTask).toBe('function')
    })
  })
})
