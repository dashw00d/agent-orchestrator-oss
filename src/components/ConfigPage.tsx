import { memo, useState } from 'react';
import type { ProjectConfig, PhaseDefinition, RoleDefinition, SpecialistPrompt } from '../types/projects';
import type { SessionInfo } from '../utils/apiClient';
import { ProjectConfigPanel } from './ProjectConfigPanel';
import { WorkspaceBrowser } from './WorkspaceBrowser';
import { CronJobStatus } from './CronJobStatus';
import { MemorySearchPanel } from './MemorySearchPanel';
import { AgentRoster } from './AgentRoster';
import type { AgentInfo } from '../types/agents';

type ConfigSubTab = 'project' | 'agents' | 'workspace' | 'cron' | 'memory';

interface ConfigPageProps {
  activeProject: ProjectConfig | null;
  phases: PhaseDefinition[];
  roles: RoleDefinition[];
  prompts: SpecialistPrompt[];
  agents: AgentInfo[];
  agentsLoading: boolean;
  sessions: SessionInfo[];
  onSavePhases: (phases: PhaseDefinition[]) => void;
  onSaveRoles: (roles: RoleDefinition[]) => void;
  onSavePrompts: (prompts: SpecialistPrompt[]) => void;
  onUpdateProject: (patch: Partial<ProjectConfig>) => void;
  onViewHistory: (session: SessionInfo) => void;
}

const SUB_TABS: Array<{ id: ConfigSubTab; label: string; icon: string }> = [
  { id: 'project', label: 'Project', icon: '📦' },
  { id: 'agents', label: 'Agents', icon: '🤖' },
  { id: 'workspace', label: 'Workspace', icon: '📁' },
  { id: 'cron', label: 'Cron Jobs', icon: '⏰' },
  { id: 'memory', label: 'Memory', icon: '🧠' },
];

export const ConfigPage = memo<ConfigPageProps>(({
  activeProject,
  phases,
  roles,
  prompts,
  agents,
  agentsLoading,
  sessions,
  onSavePhases,
  onSaveRoles,
  onSavePrompts,
  onUpdateProject,
  onViewHistory,
}) => {
  const [subTab, setSubTab] = useState<ConfigSubTab>('project');

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Configuration</h1>
        <p className="text-sm text-gray-400 mt-1">
          Project settings, agents, workspace, and tools
        </p>
      </div>

      {/* Sub-tabs */}
      <div className="inline-flex flex-wrap gap-1 bg-gray-800/50 rounded-lg p-1 border border-gray-700/30">
        {SUB_TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`
              flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-md transition-all duration-150
              ${subTab === tab.id
                ? 'bg-gray-700 text-white shadow-sm'
                : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800/50'
              }
            `}
          >
            <span className="text-xs">{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="min-h-[400px]">
        {subTab === 'project' && (
          <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-5">
            {!activeProject ? (
              <EmptyState
                icon="📦"
                title="No project selected"
                description="Select or create a project from the Tasks page to configure it."
              />
            ) : (
              <ProjectConfigPanel
                project={activeProject}
                phases={phases}
                roles={roles}
                prompts={prompts}
                onSavePhases={onSavePhases}
                onSaveRoles={onSaveRoles}
                onSavePrompts={onSavePrompts}
                onUpdateProject={onUpdateProject}
              />
            )}
          </div>
        )}

        {subTab === 'agents' && (
          <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-5">
            <AgentRoster agents={agents} loading={agentsLoading} />
          </div>
        )}

        {subTab === 'workspace' && (
          <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-5">
            <WorkspaceBrowser />
          </div>
        )}

        {subTab === 'cron' && (
          <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-5">
            <CronJobStatus />
          </div>
        )}

        {subTab === 'memory' && (
          <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-5">
            <MemorySearchPanel sessions={sessions} onViewHistory={onViewHistory} />
          </div>
        )}
      </div>
    </div>
  );
});

ConfigPage.displayName = 'ConfigPage';


function EmptyState({ icon, title, description }: { icon: string; title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <span className="text-4xl mb-4 opacity-40">{icon}</span>
      <div className="text-sm font-medium text-gray-400">{title}</div>
      <div className="text-xs text-gray-500 mt-1 max-w-sm">{description}</div>
    </div>
  );
}
