import { memo } from 'react';
import type { Task, TaskNote } from '../types/state';
import type { PhaseDefinition, RoleDefinition, ProjectConfig } from '../types/projects';
import type { AgentInfo } from '../types/agents';
import TaskBoard from './TaskBoard';
import { ApprovalQueue } from './ApprovalQueue';
import { ProjectContextBar } from './ProjectContextBar';
import { PhaseProgressBar } from './PhaseProgressBar';
import type { SpecialistPrompt } from '../types/projects';

interface TasksPageProps {
  tasks: Task[];
  projects: ProjectConfig[];
  activeProjectId: string | null;
  activeProject: ProjectConfig | null;
  phases: PhaseDefinition[];
  roles: RoleDefinition[];
  prompts: SpecialistPrompt[];
  agents: AgentInfo[];
  projectLoading: boolean;
  virtualScrolling?: boolean;
  onSelectProject: (projectId: string) => void;
  onCreateProject: (values: Partial<ProjectConfig>) => void;
  onEditProject: () => void;
  onCreateTask: (values: Partial<Task>) => void;
  onUpdateTask: (id: string, patch: Partial<Task>) => void;
  onDeleteTask: (id: string) => void;
  onAddNote: (id: string, note: TaskNote) => void;
  onCreateBlocker: (values: { title: string; description: string; severity: 'low' | 'medium' | 'high' | 'critical'; taskId?: string }) => void;
  onDispatchTask: (task: Task, role?: string, model?: string) => void;
  onApproveTask: (id: string) => void;
  onRequestChanges: (id: string, note: string) => void;
}

export const TasksPage = memo<TasksPageProps>(({
  tasks,
  projects,
  activeProjectId,
  activeProject,
  phases,
  roles,
  prompts,
  agents,
  projectLoading,
  virtualScrolling = false,
  onSelectProject,
  onCreateProject,
  onEditProject,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onAddNote,
  onCreateBlocker,
  onDispatchTask,
  onApproveTask,
  onRequestChanges,
}) => {
  const reviewTasks = tasks.filter(t => t.status === 'review');
  const completedTaskCount = tasks.filter(t => t.status === 'completed' || t.status === 'done').length;

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Tasks</h1>
          <p className="text-sm text-gray-400 mt-1">
            {completedTaskCount} of {tasks.length} complete
          </p>
        </div>
      </div>

      {/* Project context */}
      <ProjectContextBar
        projects={projects}
        activeProjectId={activeProjectId}
        project={activeProject}
        phases={phases}
        roles={roles}
        prompts={prompts}
        onSelectProject={onSelectProject}
        onCreateProject={onCreateProject}
        onEditProject={onEditProject}
      />

      {/* Phase progression */}
      {activeProject && phases.length > 0 && (
        <PhaseProgressBar
          phases={phases}
          currentPhase={activeProject.currentPhase}
          tasks={tasks.filter(t => t.projectId === activeProject.id)}
          projectId={activeProject.id}
        />
      )}

      {/* Approval Queue (only if items exist) */}
      {reviewTasks.length > 0 && (
        <div className="bg-purple-500/5 border border-purple-500/20 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <h2 className="text-lg font-semibold text-white">Approval Queue</h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500 text-white">
              {reviewTasks.length}
            </span>
          </div>
          <ApprovalQueue
            tasks={tasks}
            onApprove={onApproveTask}
            onRequestChanges={onRequestChanges}
          />
        </div>
      )}

      {/* Task Board */}
      <TaskBoard
        tasks={tasks}
        phases={phases}
        roles={roles}
        agents={agents}
        projectId={activeProjectId}
        loading={projectLoading}
        virtualScrolling={virtualScrolling}
        onCreateTask={onCreateTask}
        onUpdateTask={onUpdateTask}
        onDeleteTask={onDeleteTask}
        onAddNote={onAddNote}
        onCreateBlocker={onCreateBlocker}
        onDispatchTask={onDispatchTask}
      />
    </div>
  );
});

TasksPage.displayName = 'TasksPage';
