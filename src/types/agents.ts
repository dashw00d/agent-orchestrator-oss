export interface AgentIdentity {
  name?: string;
  emoji?: string;
  avatar?: string;
}

export interface AgentInfo {
  id: string;
  name?: string;
  model?: string;
  workspace?: string;
  identity?: AgentIdentity;
  tools?: string[];
  default?: boolean;
}
