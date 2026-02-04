import { memo } from 'react';
import type { AgentInfo } from '../types/agents';

interface AgentRosterProps {
  agents: AgentInfo[];
  loading?: boolean;
}

export const AgentRoster = memo(function AgentRoster({ agents, loading }: AgentRosterProps) {

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8 gap-3">
        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-cyan-400" />
        <span className="text-sm text-gray-400">Loading agents…</span>
      </div>
    );
  }

  if (!agents.length) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <span className="text-3xl mb-3 opacity-40">🤖</span>
        <div className="text-sm font-medium text-gray-400">No agents found</div>
        <div className="text-xs text-gray-500 mt-1">Agents will appear here when registered with the Gateway</div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {agents.map((agent) => {
        const statusLabel = agent.default ? 'default' : 'ready';
        const statusClasses = agent.default
          ? 'bg-emerald-900/40 text-emerald-300 border-emerald-700'
          : 'bg-gray-800 text-gray-400 border-gray-700';
        return (
          <div key={agent.id} className="bg-gray-900/60 border border-gray-700 rounded-lg p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-lg">{agent.identity?.emoji || '🤖'}</span>
                <div>
                  <div className="text-sm font-semibold text-white">
                    {agent.identity?.name || agent.name || agent.id}
                  </div>
                  <div className="text-xs text-gray-500">{agent.id}</div>
                </div>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded border ${statusClasses}`}>
                {statusLabel}
              </span>
            </div>
            <div className="mt-2 text-xs text-gray-400 space-y-1">
              {agent.model && <div>Model: {agent.model}</div>}
              {agent.workspace && <div>Workspace: {agent.workspace}</div>}
              {agent.tools && agent.tools.length > 0 && <div>Tools: {agent.tools.length}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
});
