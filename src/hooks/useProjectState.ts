import { useState, useCallback, useEffect } from 'react'
import {
  listProjects,
  createProject,
  updateProject,
  listPhases,
  listRoles,
  readPrompts,
  writePhases,
  writeRoles,
  writePrompts,
} from '../utils/apiClient'
import type {
  ProjectConfig,
  PhaseDefinition,
  RoleDefinition,
  SpecialistPrompt,
} from '../types/projects'
import { useToast } from './useToast'

const ACTIVE_PROJECT_KEY = 'agent-orchestrator-active-project'

export interface ProjectState {
  projects: ProjectConfig[]
  activeProjectId: string | null
  activeProject: ProjectConfig | null
  projectPhases: PhaseDefinition[]
  projectRoles: RoleDefinition[]
  projectPrompts: SpecialistPrompt[]
  projectLoading: boolean
  setActiveProjectId: (id: string | null) => void
  refreshProjects: () => Promise<void>
  handleCreateProject: (values: Partial<ProjectConfig>) => Promise<void>
  handleUpdateProject: (patch: Partial<ProjectConfig>) => Promise<void>
  handleSavePhases: (phases: PhaseDefinition[]) => Promise<void>
  handleSaveRoles: (roles: RoleDefinition[]) => Promise<void>
  handleSavePrompts: (prompts: SpecialistPrompt[]) => Promise<void>
}

function loadActiveProjectId(): string | null {
  try {
    const saved = localStorage.getItem(ACTIVE_PROJECT_KEY)
    return saved || null
  } catch (err) {
    console.error('Failed to load active project from localStorage:', err)
  }
  return null
}

function persistActiveProjectId(projectId: string | null) {
  try {
    if (projectId) {
      localStorage.setItem(ACTIVE_PROJECT_KEY, projectId)
    } else {
      localStorage.removeItem(ACTIVE_PROJECT_KEY)
    }
  } catch (err) {
    console.error('Failed to persist active project:', err)
  }
}

/**
 * Custom hook for managing project state and operations
 * 
 * Responsibilities:
 * - Load and manage list of projects
 * - Track active project selection
 * - Manage project phases, roles, and specialist prompts
 * - Handle CRUD operations for projects and related data
 * - Persist active project selection to localStorage
 * 
 * @returns {ProjectState} Project state and management functions
 */
export function useProjectState(): ProjectState {
  const [projects, setProjects] = useState<ProjectConfig[]>([])
  const [activeProjectId, setActiveProjectIdState] = useState<string | null>(
    loadActiveProjectId()
  )
  const [projectPhases, setProjectPhases] = useState<PhaseDefinition[]>([])
  const [projectRoles, setProjectRoles] = useState<RoleDefinition[]>([])
  const [projectPrompts, setProjectPrompts] = useState<SpecialistPrompt[]>([])
  const [projectLoading, setProjectLoading] = useState(false)

  const toast = useToast()

  const activeProject =
    projects.find((project) => project.id === activeProjectId) ?? null

  /**
   * Set active project and persist to localStorage
   */
  const setActiveProjectId = useCallback((projectId: string | null) => {
    setActiveProjectIdState(projectId)
    persistActiveProjectId(projectId)
  }, [])

  /**
   * Refresh projects list and load associated data
   */
  const refreshProjects = useCallback(async (signal?: AbortSignal) => {
    setProjectLoading(true)
    try {
      const projectList = await listProjects(signal)
      if (signal?.aborted) return
      setProjects(projectList)

      let nextProjectId = activeProjectId
      if (
        !nextProjectId ||
        !projectList.find((project) => project.id === nextProjectId)
      ) {
        nextProjectId = projectList[0]?.id ?? null
        setActiveProjectId(nextProjectId)
        if (!nextProjectId) {
          setProjectPhases([])
          setProjectRoles([])
          setProjectPrompts([])
          return
        }
      }

      const activeProj =
        projectList.find((project) => project.id === nextProjectId) ?? null
      const [phases, roles, prompts] = await Promise.all([
        listPhases(activeProj, signal),
        listRoles(activeProj, signal),
        readPrompts(activeProj, signal),
      ])
      if (signal?.aborted) return
      setProjectPhases(phases)
      setProjectRoles(roles)
      setProjectPrompts(prompts)
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to load projects'
      toast.error(message, 4000)
    } finally {
      setProjectLoading(false)
    }
  }, [activeProjectId, toast, setActiveProjectId])

  /**
   * Create a new project
   */
  const handleCreateProject = useCallback(
    async (values: Partial<ProjectConfig>) => {
      const created = await createProject(values)
      if (!created) {
        toast.error('Failed to create project', 4000)
        return
      }
      toast.success('Project created', 2500)
      setProjects((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
      )
      setActiveProjectId(created.id)
      refreshProjects()
    },
    [refreshProjects, toast, setActiveProjectId]
  )

  /**
   * Update the active project
   */
  const handleUpdateProject = useCallback(
    async (patch: Partial<ProjectConfig>) => {
      if (!activeProject) return
      const updated = await updateProject(activeProject.id, {
        ...activeProject,
        ...patch,
      })
      if (!updated) {
        toast.error('Failed to update project', 4000)
        return
      }
      setProjects((prev) =>
        prev.map((project) => (project.id === updated.id ? updated : project))
      )
      toast.success('Project updated', 2000)
    },
    [activeProject, toast]
  )

  /**
   * Save project phases
   */
  const handleSavePhases = useCallback(
    async (next: PhaseDefinition[]) => {
      if (!activeProject) return
      const ok = await writePhases(activeProject, next)
      if (!ok) {
        toast.error('Failed to save phases', 4000)
        return
      }
      setProjectPhases(next)
      toast.success('Phases saved', 2000)
    },
    [activeProject, toast]
  )

  /**
   * Save project roles
   */
  const handleSaveRoles = useCallback(
    async (next: RoleDefinition[]) => {
      if (!activeProject) return
      const ok = await writeRoles(activeProject, next)
      if (!ok) {
        toast.error('Failed to save roles', 4000)
        return
      }
      setProjectRoles(next)
      toast.success('Roles saved', 2000)
    },
    [activeProject, toast]
  )

  /**
   * Save specialist prompts
   */
  const handleSavePrompts = useCallback(
    async (next: SpecialistPrompt[]) => {
      if (!activeProject) return
      const ok = await writePrompts(activeProject, next)
      if (!ok) {
        toast.error('Failed to save prompts', 4000)
        return
      }
      setProjectPrompts(next)
      toast.success('Prompts saved', 2000)
    },
    [activeProject, toast]
  )

  // Load projects on mount
  useEffect(() => {
    const controller = new AbortController()
    refreshProjects(controller.signal)
    return () => controller.abort()
  }, [refreshProjects])

  return {
    projects,
    activeProjectId,
    activeProject,
    projectPhases,
    projectRoles,
    projectPrompts,
    projectLoading,
    setActiveProjectId,
    refreshProjects,
    handleCreateProject,
    handleUpdateProject,
    handleSavePhases,
    handleSaveRoles,
    handleSavePrompts,
  }
}
