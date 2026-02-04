import { useEffect, useState } from 'react';
import type { ProjectConfig, PhaseDefinition, RoleDefinition, SpecialistPrompt } from '../types/projects';

interface ProjectConfigPanelProps {
  project: ProjectConfig | null;
  phases: PhaseDefinition[];
  roles: RoleDefinition[];
  prompts: SpecialistPrompt[];
  onSavePhases: (next: PhaseDefinition[]) => void;
  onSaveRoles: (next: RoleDefinition[]) => void;
  onSavePrompts: (next: SpecialistPrompt[]) => void;
  onUpdateProject: (patch: Partial<ProjectConfig>) => void;
}

export function ProjectConfigPanel({
  project,
  phases,
  roles,
  prompts,
  onSavePhases,
  onSaveRoles,
  onSavePrompts,
  onUpdateProject,
}: ProjectConfigPanelProps) {
  const [phaseText, setPhaseText] = useState('');
  const [roleText, setRoleText] = useState('');
  const [promptText, setPromptText] = useState('');

  const [autonomyEnabled, setAutonomyEnabled] = useState(false);
  const [dispatchInterval, setDispatchInterval] = useState(60000);
  const [maxConcurrent, setMaxConcurrent] = useState(2);
  const [standupEnabled, setStandupEnabled] = useState(false);
  const [standupInterval, setStandupInterval] = useState(24 * 60 * 60 * 1000);
  const [autonomyDirty, setAutonomyDirty] = useState(false);

  useEffect(() => {
    setPhaseText(JSON.stringify(phases, null, 2));
  }, [phases]);

  useEffect(() => {
    setRoleText(JSON.stringify(roles, null, 2));
  }, [roles]);

  useEffect(() => {
    setPromptText(JSON.stringify(prompts, null, 2));
  }, [prompts]);

  useEffect(() => {
    if (autonomyDirty) return;
    setAutonomyEnabled(Boolean(project?.autonomy?.enabled));
    setDispatchInterval(project?.autonomy?.dispatchIntervalMs ?? 60000);
    setMaxConcurrent(project?.autonomy?.maxConcurrentSessions ?? 2);
    setStandupEnabled(Boolean(project?.autonomy?.standupEnabled));
    setStandupInterval(project?.autonomy?.standupIntervalMs ?? 24 * 60 * 60 * 1000);
  }, [project?.id, project?.updatedAt, autonomyDirty]);

  const handleSavePhases = () => {
    try {
      const parsed = JSON.parse(phaseText) as PhaseDefinition[];
      onSavePhases(Array.isArray(parsed) ? parsed : []);
    } catch {
      // ignore invalid JSON
    }
  };

  const handleSaveRoles = () => {
    try {
      const parsed = JSON.parse(roleText) as RoleDefinition[];
      onSaveRoles(Array.isArray(parsed) ? parsed : []);
    } catch {
      // ignore invalid JSON
    }
  };

  const handleSavePrompts = () => {
    try {
      const parsed = JSON.parse(promptText) as SpecialistPrompt[];
      onSavePrompts(Array.isArray(parsed) ? parsed : []);
    } catch {
      // ignore invalid JSON
    }
  };

  const handleSaveAutonomy = () => {
    onUpdateProject({
      autonomy: {
        enabled: autonomyEnabled,
        dispatchIntervalMs: dispatchInterval,
        maxConcurrentSessions: maxConcurrent,
        escalationRulesPath: project?.autonomy?.escalationRulesPath,
        standupEnabled,
        standupIntervalMs: standupInterval,
      },
    });
    setAutonomyDirty(false);
  };

  if (!project) {
    return <div className="text-sm text-gray-400">Select a project to configure phases, roles, and prompts.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="bg-gray-900/60 border border-gray-700 rounded-lg p-4">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h3 className="text-lg font-semibold text-white">Autonomy Settings</h3>
            <p className="text-xs text-gray-400">Configure auto-dispatch for this project.</p>
          </div>
          <button
            onClick={handleSaveAutonomy}
            className="px-3 py-1.5 rounded bg-cyan-600 text-white text-xs hover:bg-cyan-500"
          >
            Save
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="text-xs text-gray-400 flex items-center gap-2">
            <input
              type="checkbox"
              checked={autonomyEnabled}
              onChange={(event) => {
                setAutonomyEnabled(event.target.checked);
                setAutonomyDirty(true);
              }}
            />
            Enable autonomy
          </label>
          <div>
            <label className="text-xs text-gray-400">Dispatch interval (ms)</label>
            <input
              type="number"
              value={dispatchInterval}
              onChange={(event) => {
                setDispatchInterval(Number(event.target.value));
                setAutonomyDirty(true);
              }}
              className="mt-1 w-full px-2 py-1 rounded bg-gray-800 border border-gray-700 text-white text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-gray-400">Max concurrent sessions</label>
            <input
              type="number"
              value={maxConcurrent}
              onChange={(event) => {
                setMaxConcurrent(Number(event.target.value));
                setAutonomyDirty(true);
              }}
              className="mt-1 w-full px-2 py-1 rounded bg-gray-800 border border-gray-700 text-white text-sm"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
          <label className="text-xs text-gray-400 flex items-center gap-2">
            <input
              type="checkbox"
              checked={standupEnabled}
              onChange={(event) => {
                setStandupEnabled(event.target.checked);
                setAutonomyDirty(true);
              }}
            />
            Enable daily standup
          </label>
          <div>
            <label className="text-xs text-gray-400">Standup interval (ms)</label>
            <input
              type="number"
              value={standupInterval}
              onChange={(event) => {
                setStandupInterval(Number(event.target.value));
                setAutonomyDirty(true);
              }}
              className="mt-1 w-full px-2 py-1 rounded bg-gray-800 border border-gray-700 text-white text-sm"
            />
          </div>
        </div>
      </div>

      <ConfigEditor
        title="Project Phases"
        description={`Editing ${project.phasesPath || 'phases/phases.json'}`}
        value={phaseText}
        onChange={setPhaseText}
        onSave={handleSavePhases}
      />

      <ConfigEditor
        title="Project Roles"
        description={`Editing ${project.rolesPath || 'roles/roles.json'}`}
        value={roleText}
        onChange={setRoleText}
        onSave={handleSaveRoles}
      />

      <ConfigEditor
        title="Specialist Prompts"
        description={`Editing ${project.specialistPromptsPath || 'prompts/specialists.json'}`}
        value={promptText}
        onChange={setPromptText}
        onSave={handleSavePrompts}
      />
    </div>
  );
}

function ConfigEditor({
  title,
  description,
  value,
  onChange,
  onSave,
}: {
  title: string;
  description: string;
  value: string;
  onChange: (next: string) => void;
  onSave: () => void;
}) {
  return (
    <div className="bg-gray-900/60 border border-gray-700 rounded-lg p-4 space-y-2">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-semibold text-white">{title}</h4>
          <p className="text-xs text-gray-500">{description}</p>
        </div>
        <button
          onClick={onSave}
          className="px-3 py-1.5 rounded bg-slate-700 text-white text-xs hover:bg-slate-600"
        >
          Save
        </button>
      </div>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full min-h-[160px] bg-gray-800 border border-gray-700 rounded p-2 text-xs text-gray-100 font-mono"
      />
    </div>
  );
}
