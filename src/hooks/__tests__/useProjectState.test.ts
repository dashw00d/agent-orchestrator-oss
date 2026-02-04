import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useProjectState } from '../useProjectState'
import * as apiClient from '../../utils/apiClient'
import type { ProjectConfig, PhaseDefinition, RoleDefinition, SpecialistPrompt } from '../../types/projects'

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

const mockProject1: ProjectConfig = {
  id: 'project-1',
  name: 'Test Project 1',
  description: 'First test project',
  workspacePath: '/test/path1',
  currentPhase: 'foundation',
  currentRole: 'implementer',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

const mockProject2: ProjectConfig = {
  id: 'project-2',
  name: 'Test Project 2',
  description: 'Second test project',
  workspacePath: '/test/path2',
  currentPhase: 'evolution',
  currentRole: 'architect',
  createdAt: '2026-01-02T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
}

const mockPhases: PhaseDefinition[] = [
  { name: 'foundation', label: 'Foundation', allowedTasks: [] },
  { name: 'evolution', label: 'Evolution', allowedTasks: [] },
]

const mockRoles: RoleDefinition[] = [
  { name: 'implementer', description: 'Implementer role' },
  { name: 'architect', description: 'Architect role' },
]

const mockPrompts: SpecialistPrompt[] = [
  { role: 'implementer', label: 'Implementer', prompt: 'Test prompt', model: 'gpt-4' },
]

describe('useProjectState', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    
    // Default mocks
    vi.mocked(apiClient.listProjects).mockResolvedValue([mockProject1, mockProject2])
    vi.mocked(apiClient.listPhases).mockResolvedValue(mockPhases)
    vi.mocked(apiClient.listRoles).mockResolvedValue(mockRoles)
    vi.mocked(apiClient.readPrompts).mockResolvedValue(mockPrompts)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Initial State', () => {
    it('initializes with default empty values', () => {
      const { result } = renderHook(() => useProjectState())

      expect(result.current.projects).toEqual([])
      expect(result.current.activeProjectId).toBeNull()
      expect(result.current.activeProject).toBeNull()
      expect(result.current.projectPhases).toEqual([])
      expect(result.current.projectRoles).toEqual([])
      expect(result.current.projectPrompts).toEqual([])
      expect(result.current.projectLoading).toBe(false)
    })

    it('provides all required interface methods', () => {
      const { result } = renderHook(() => useProjectState())

      expect(typeof result.current.setActiveProjectId).toBe('function')
      expect(typeof result.current.refreshProjects).toBe('function')
      expect(typeof result.current.handleCreateProject).toBe('function')
      expect(typeof result.current.handleUpdateProject).toBe('function')
      expect(typeof result.current.handleSavePhases).toBe('function')
      expect(typeof result.current.handleSaveRoles).toBe('function')
      expect(typeof result.current.handleSavePrompts).toBe('function')
    })

    it('loads activeProjectId from localStorage on mount', async () => {
      localStorage.setItem('agent-orchestrator-active-project', 'project-1')

      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.activeProjectId).toBe('project-1')
      })
    })
  })

  describe('Project Loading', () => {
    it('loads projects on mount', async () => {
      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.projects).toEqual([mockProject1, mockProject2])
      })

      expect(apiClient.listProjects).toHaveBeenCalled()
    })

    it('sets loading state during project fetch', async () => {
      let resolveProjects: (value: ProjectConfig[]) => void
      vi.mocked(apiClient.listProjects).mockReturnValue(
        new Promise((resolve) => {
          resolveProjects = resolve
        })
      )

      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.projectLoading).toBe(true)
      })

      act(() => {
        resolveProjects!([mockProject1])
      })

      await waitFor(() => {
        expect(result.current.projectLoading).toBe(false)
      })
    })

    it('auto-selects first project if none selected', async () => {
      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.activeProjectId).toBe('project-1')
        expect(result.current.activeProject).toEqual(mockProject1)
      })
    })

    it('loads phases, roles, and prompts for active project', async () => {
      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.projectPhases).toEqual(mockPhases)
        expect(result.current.projectRoles).toEqual(mockRoles)
        expect(result.current.projectPrompts).toEqual(mockPrompts)
      })

      expect(apiClient.listPhases).toHaveBeenCalledWith(mockProject1, expect.anything())
      expect(apiClient.listRoles).toHaveBeenCalledWith(mockProject1, expect.anything())
      expect(apiClient.readPrompts).toHaveBeenCalledWith(mockProject1, expect.anything())
    })

    it('handles empty project list', async () => {
      vi.mocked(apiClient.listProjects).mockResolvedValue([])

      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.projects).toEqual([])
        expect(result.current.activeProjectId).toBeNull()
        expect(result.current.activeProject).toBeNull()
      })
    })

    it('handles API error during project load', async () => {
      vi.mocked(apiClient.listProjects).mockRejectedValue(new Error('API Error'))

      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.projectLoading).toBe(false)
        expect(result.current.projects).toEqual([])
      })
    })
  })

  describe('Active Project Selection', () => {
    it('allows changing active project', async () => {
      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.projects.length).toBe(2)
      })

      act(() => {
        result.current.setActiveProjectId('project-2')
      })

      expect(result.current.activeProjectId).toBe('project-2')
      expect(result.current.activeProject).toEqual(mockProject2)
    })

    it('persists active project to localStorage', async () => {
      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.projects.length).toBe(2)
      })

      act(() => {
        result.current.setActiveProjectId('project-2')
      })

      expect(localStorage.getItem('agent-orchestrator-active-project')).toBe('project-2')
    })

    it('clears active project when set to null', async () => {
      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.activeProjectId).toBe('project-1')
      })

      act(() => {
        result.current.setActiveProjectId(null)
      })

      expect(result.current.activeProjectId).toBeNull()
      expect(result.current.activeProject).toBeNull()
      expect(localStorage.getItem('agent-orchestrator-active-project')).toBeNull()
    })

    it('resets to first project if saved project no longer exists', async () => {
      localStorage.setItem('agent-orchestrator-active-project', 'non-existent')

      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.activeProjectId).toBe('project-1')
      })
    })
  })

  describe('Project CRUD Operations', () => {
    it('creates a new project', async () => {
      const newProject: ProjectConfig = {
        id: 'project-3',
        name: 'New Project',
        description: 'New test project',
        workspacePath: '/test/path3',
        currentPhase: 'foundation',
        currentRole: 'implementer',
        createdAt: '2026-01-03T00:00:00.000Z',
        updatedAt: '2026-01-03T00:00:00.000Z',
      }

      vi.mocked(apiClient.createProject).mockResolvedValue(newProject)

      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.projects.length).toBe(2)
      })

      await act(async () => {
        await result.current.handleCreateProject({
          name: 'New Project',
          description: 'New test project',
          workspacePath: '/test/path3',
        })
      })

      expect(apiClient.createProject).toHaveBeenCalled()
      
      // Should trigger refresh which will update the list
      await waitFor(() => {
        expect(apiClient.listProjects).toHaveBeenCalled()
      })
    })

    it('handles create project failure', async () => {
      vi.mocked(apiClient.createProject).mockResolvedValue(null)

      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.projects.length).toBe(2)
      })

      await act(async () => {
        await result.current.handleCreateProject({ name: 'New Project' })
      })

      // Projects list should not change on failure
      expect(result.current.projects.length).toBe(2)
    })

    it('updates an existing project', async () => {
      const updatedProject = { ...mockProject1, name: 'Updated Name' }
      vi.mocked(apiClient.updateProject).mockResolvedValue(updatedProject)

      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.activeProjectId).toBe('project-1')
      })

      await act(async () => {
        await result.current.handleUpdateProject({ name: 'Updated Name' })
      })

      await waitFor(() => {
        const project = result.current.projects.find(p => p.id === 'project-1')
        expect(project?.name).toBe('Updated Name')
      })
    })

    it('handles update project failure', async () => {
      vi.mocked(apiClient.updateProject).mockResolvedValue(null)

      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.activeProjectId).toBe('project-1')
      })

      const originalName = result.current.activeProject?.name

      await act(async () => {
        await result.current.handleUpdateProject({ name: 'Updated Name' })
      })

      // Project should not change on failure
      expect(result.current.activeProject?.name).toBe(originalName)
    })

    it('does not update if no active project', async () => {
      vi.mocked(apiClient.listProjects).mockResolvedValue([])

      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.activeProjectId).toBeNull()
      })

      await act(async () => {
        await result.current.handleUpdateProject({ name: 'Updated Name' })
      })

      expect(apiClient.updateProject).not.toHaveBeenCalled()
    })
  })

  describe('Phases, Roles, and Prompts Management', () => {
    it('saves project phases', async () => {
      vi.mocked(apiClient.writePhases).mockResolvedValue(true)

      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.activeProjectId).toBe('project-1')
      })

      const newPhases: PhaseDefinition[] = [
        { name: 'new-phase', label: 'New Phase', allowedTasks: [] },
      ]

      await act(async () => {
        await result.current.handleSavePhases(newPhases)
      })

      expect(apiClient.writePhases).toHaveBeenCalledWith(mockProject1, newPhases)
      expect(result.current.projectPhases).toEqual(newPhases)
    })

    it('handles save phases failure', async () => {
      vi.mocked(apiClient.writePhases).mockResolvedValue(false)

      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.projectPhases.length).toBeGreaterThan(0)
      })

      const originalPhases = result.current.projectPhases

      await act(async () => {
        await result.current.handleSavePhases([])
      })

      // Phases should not change on failure
      expect(result.current.projectPhases).toEqual(originalPhases)
    })

    it('saves project roles', async () => {
      vi.mocked(apiClient.writeRoles).mockResolvedValue(true)

      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.activeProjectId).toBe('project-1')
      })

      const newRoles: RoleDefinition[] = [
        { name: 'new-role', description: 'New role' },
      ]

      await act(async () => {
        await result.current.handleSaveRoles(newRoles)
      })

      expect(apiClient.writeRoles).toHaveBeenCalledWith(mockProject1, newRoles)
      expect(result.current.projectRoles).toEqual(newRoles)
    })

    it('handles save roles failure', async () => {
      vi.mocked(apiClient.writeRoles).mockResolvedValue(false)

      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.projectRoles.length).toBeGreaterThan(0)
      })

      const originalRoles = result.current.projectRoles

      await act(async () => {
        await result.current.handleSaveRoles([])
      })

      expect(result.current.projectRoles).toEqual(originalRoles)
    })

    it('saves specialist prompts', async () => {
      vi.mocked(apiClient.writePrompts).mockResolvedValue(true)

      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.activeProjectId).toBe('project-1')
      })

      const newPrompts: SpecialistPrompt[] = [
        { role: 'new-role', label: 'New Role', prompt: 'New prompt', model: 'gpt-4' },
      ]

      await act(async () => {
        await result.current.handleSavePrompts(newPrompts)
      })

      expect(apiClient.writePrompts).toHaveBeenCalledWith(mockProject1, newPrompts)
      expect(result.current.projectPrompts).toEqual(newPrompts)
    })

    it('handles save prompts failure', async () => {
      vi.mocked(apiClient.writePrompts).mockResolvedValue(false)

      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.projectPrompts.length).toBeGreaterThan(0)
      })

      const originalPrompts = result.current.projectPrompts

      await act(async () => {
        await result.current.handleSavePrompts([])
      })

      expect(result.current.projectPrompts).toEqual(originalPrompts)
    })

    it('does not save phases/roles/prompts if no active project', async () => {
      vi.mocked(apiClient.listProjects).mockResolvedValue([])

      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.activeProjectId).toBeNull()
      })

      await act(async () => {
        await result.current.handleSavePhases([])
        await result.current.handleSaveRoles([])
        await result.current.handleSavePrompts([])
      })

      expect(apiClient.writePhases).not.toHaveBeenCalled()
      expect(apiClient.writeRoles).not.toHaveBeenCalled()
      expect(apiClient.writePrompts).not.toHaveBeenCalled()
    })
  })

  describe('Refresh Projects', () => {
    it('manually refreshes projects', async () => {
      const { result } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.projects.length).toBe(2)
      })

      vi.mocked(apiClient.listProjects).mockClear()

      await act(async () => {
        await result.current.refreshProjects()
      })

      expect(apiClient.listProjects).toHaveBeenCalled()
    })

    it('handles abort signal', async () => {
      const { result, unmount } = renderHook(() => useProjectState())

      await waitFor(() => {
        expect(result.current.projects.length).toBe(2)
      })

      // Start a refresh and immediately unmount (which should abort)
      const refreshPromise = act(async () => {
        await result.current.refreshProjects()
      })

      unmount()

      await refreshPromise.catch(() => {
        // Expected to be aborted
      })
    })
  })

  describe('Callback Stability', () => {
    it('maintains stable callback references', () => {
      const { result, rerender } = renderHook(() => useProjectState())

      const firstSetActive = result.current.setActiveProjectId
      const firstRefresh = result.current.refreshProjects

      rerender()

      expect(result.current.setActiveProjectId).toBe(firstSetActive)
      expect(result.current.refreshProjects).toBe(firstRefresh)
    })
  })
})
