export interface ProjectConfig {
  id: string;
  name: string;
  description?: string;
  workspacePath?: string;
  objective?: string;
  currentPhase?: string;
  currentRole?: string;
  defaultPhase?: string;
  defaultRole?: string;
  phasesPath?: string;
  rolesPath?: string;
  specialistPromptsPath?: string;
  autonomy?: {
    enabled?: boolean;
    dispatchIntervalMs?: number;
    maxConcurrentSessions?: number;
    escalationRulesPath?: string;
    standupEnabled?: boolean;
    standupIntervalMs?: number;
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface PhaseDefinition {
  id?: string;
  name: string;
  description?: string;
  order?: number;
}

export interface RoleDefinition {
  id?: string;
  name: string;
  description?: string;
  promptKey?: string;
}

export interface SpecialistPrompt {
  key: string;
  role?: string;
  label?: string;
  model?: string;
  prompt: string;
}
