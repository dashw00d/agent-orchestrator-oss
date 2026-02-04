import type { ProjectConfig, PhaseDefinition, RoleDefinition, SpecialistPrompt } from '../types/projects';
import { ProjectSwitcher } from './ProjectSwitcher';

interface ProjectContextBarProps {
  projects: ProjectConfig[];
  activeProjectId: string | null;
  project: ProjectConfig | null;
  phases: PhaseDefinition[];
  roles: RoleDefinition[];
  prompts: SpecialistPrompt[];
  onSelectProject: (projectId: string) => void;
  onCreateProject: (values: Partial<ProjectConfig>) => void;
  onEditProject?: () => void;
}

export function ProjectContextBar({
  projects,
  activeProjectId,
  project,
  phases,
  roles,
  prompts,
  onSelectProject,
  onCreateProject,
  onEditProject,
}: ProjectContextBarProps) {
  const projectName = project?.name || 'No project selected';
  const workspaceLabel = project?.workspacePath ? `Workspace: ${project.workspacePath}` : 'Workspace: not set';
  const phaseLabel = project?.currentPhase ? `Phase: ${project.currentPhase}` : 'Phase: —';
  const roleLabel = project?.currentRole ? `Role: ${project.currentRole}` : 'Role: —';

  return (
    <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-[10px] uppercase tracking-wider text-gray-500 font-medium">Active Project</div>
          <div className="text-lg font-semibold text-white">{projectName}</div>
          <div className="text-xs text-gray-500">{workspaceLabel}</div>
          <div className="text-xs text-gray-500">{phaseLabel} · {roleLabel}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ProjectSwitcher
            projects={projects}
            activeProjectId={activeProjectId}
            onSelect={onSelectProject}
            onCreate={onCreateProject}
          />
          <button
            type="button"
            onClick={onEditProject}
            disabled={!project || !onEditProject}
            className="px-3 py-1.5 rounded-lg bg-gray-700/60 text-gray-300 text-xs hover:bg-gray-700 hover:text-white disabled:opacity-40 transition-colors border border-gray-600/30"
          >
            Edit Project
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <span className="px-2.5 py-1 rounded-md bg-gray-700/40 text-gray-400 border border-gray-700/30">
          {phases.length} Phases
        </span>
        <span className="px-2.5 py-1 rounded-md bg-gray-700/40 text-gray-400 border border-gray-700/30">
          {roles.length} Roles
        </span>
        <span className="px-2.5 py-1 rounded-md bg-gray-700/40 text-gray-400 border border-gray-700/30">
          {prompts.length} Prompts
        </span>
        {project?.autonomy?.enabled && (
          <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
            ✓ Autonomy
          </span>
        )}
      </div>
    </div>
  );
}
