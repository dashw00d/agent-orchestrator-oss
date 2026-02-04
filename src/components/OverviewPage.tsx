import { memo, useMemo } from 'react';
import type { Task, Blocker } from '../types/state';
import type { AgentInfo } from '../types/agents';
import type { SessionInfo } from '../utils/apiClient';
import type { EscalationEvent } from '../types/autonomy';
import type { NavSection } from './Sidebar';
import type { PhaseDefinition, ProjectConfig } from '../types/projects';
import { PhaseProgressBar } from './PhaseProgressBar';

interface OverviewPageProps {
  tasks: Task[];
  sessions: SessionInfo[];
  agents: AgentInfo[];
  blockers: Blocker[];
  escalations: EscalationEvent[];
  gatewayStatus: 'unknown' | 'healthy' | 'offline';
  onNavigate: (section: NavSection) => void;
  activeProject?: ProjectConfig | null;
  phases?: PhaseDefinition[];
}

export const OverviewPage = memo<OverviewPageProps>(({
  tasks,
  sessions,
  agents,
  blockers,
  escalations,
  gatewayStatus,
  onNavigate,
  activeProject,
  phases = [],
}) => {
  const taskStats = useMemo(() => {
    const total = tasks.length;
    const inProgress = tasks.filter(t => t.status === 'in-progress').length;
    const review = tasks.filter(t => t.status === 'review').length;
    const done = tasks.filter(t => t.status === 'done' || t.status === 'completed').length;
    const ready = tasks.filter(t => t.status === 'ready').length;
    const backlog = tasks.filter(t => t.status === 'backlog' || t.status === 'pending').length;
    return { total, inProgress, review, done, ready, backlog };
  }, [tasks]);

  const activeSessions = useMemo(() => {
    const fiveMinAgo = Date.now() - 5 * 60 * 1000;
    return sessions.filter(s => s.updatedAt && new Date(s.updatedAt).getTime() > fiveMinAgo);
  }, [sessions]);

  const activeEscalations = useMemo(() => {
    return escalations.filter(e => e.status !== 'resolved');
  }, [escalations]);

  const recentTasks = useMemo(() => {
    return [...tasks]
      .filter(t => t.status === 'in-progress' || t.status === 'review')
      .sort((a, b) => {
        const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        return bTime - aTime;
      })
      .slice(0, 5);
  }, [tasks]);

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="text-sm text-gray-400 mt-1">Overview of your orchestration workspace</p>
      </div>

      {/* Blocker alert banner */}
      {blockers.length > 0 && (
        <button
          onClick={() => onNavigate('autonomy')}
          className="w-full bg-yellow-500/10 border border-yellow-500/40 rounded-xl p-5 flex items-center gap-4 hover:bg-yellow-500/15 transition-colors text-left group"
        >
          <div className="flex-shrink-0 w-12 h-12 bg-yellow-500/20 rounded-full flex items-center justify-center">
            <span className="text-2xl">⚠️</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-yellow-400 text-lg">
              {blockers.length} {blockers.length === 1 ? 'Blocker' : 'Blockers'} Need Attention
            </div>
            <div className="text-yellow-200/70 text-sm mt-0.5 truncate">
              {blockers[0]?.title || 'Agent blocked — requires human input'}
            </div>
          </div>
          <svg className="w-5 h-5 text-yellow-500/60 group-hover:text-yellow-400 transition-colors flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
        <StatCard
          label="Active Tasks"
          value={taskStats.inProgress}
          subtext={`${taskStats.ready} ready`}
          color="blue"
          onClick={() => onNavigate('tasks')}
        />
        <StatCard
          label="In Review"
          value={taskStats.review}
          subtext={`${taskStats.done} completed`}
          color="purple"
          onClick={() => onNavigate('tasks')}
        />
        <StatCard
          label="Sessions"
          value={activeSessions.length}
          subtext={`${sessions.length} total`}
          color="green"
          onClick={() => onNavigate('sessions')}
        />
        <StatCard
          label="Agents"
          value={agents.length}
          subtext={gatewayStatus === 'healthy' ? 'Gateway online' : gatewayStatus === 'offline' ? 'Gateway offline' : 'Checking...'}
          color={gatewayStatus === 'healthy' ? 'cyan' : gatewayStatus === 'offline' ? 'red' : 'gray'}
        />
      </div>

      {/* Phase progression */}
      {activeProject && phases.length > 0 && (
        <PhaseProgressBar
          phases={phases}
          currentPhase={activeProject.currentPhase}
          tasks={tasks.filter(t => t.projectId === activeProject.id)}
          projectId={activeProject.id}
        />
      )}

      {/* Multi-column layout for active work */}
      <div className={`grid grid-cols-1 lg:grid-cols-2 ${activeEscalations.length > 0 ? 'xl:grid-cols-3' : ''} gap-6`}>
        {/* Active Tasks */}
        <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-700/50">
            <h2 className="font-semibold text-white">Active Work</h2>
            <button
              onClick={() => onNavigate('tasks')}
              className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
            >
              View all →
            </button>
          </div>
          <div className="p-3">
            {recentTasks.length === 0 ? (
              <EmptyState
                icon="📋"
                title="No active tasks"
                description="Create a task to get started"
                action={{ label: 'Go to Tasks', onClick: () => onNavigate('tasks') }}
              />
            ) : (
              <div className="space-y-2">
                {recentTasks.map(task => (
                  <TaskSummaryCard key={task.id} task={task} onNavigate={() => onNavigate('tasks')} />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Sessions */}
        <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-700/50">
            <h2 className="font-semibold text-white">Recent Sessions</h2>
            <button
              onClick={() => onNavigate('sessions')}
              className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
            >
              View all →
            </button>
          </div>
          <div className="p-3">
            {sessions.length === 0 ? (
              <EmptyState
                icon="🖥️"
                title="No sessions"
                description="Sessions appear when agents are dispatched"
              />
            ) : (
              <div className="space-y-2">
                {sessions.slice(0, 4).map(session => (
                  <SessionSummaryCard key={session.sessionKey} session={session} />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Escalations — shown in 3rd column on xl, or below sessions on lg */}
        {activeEscalations.length > 0 && (
          <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-700/50">
              <h2 className="font-semibold text-white flex items-center gap-2">
                Escalations
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-500 text-white">
                  {activeEscalations.length}
                </span>
              </h2>
              <button
                onClick={() => onNavigate('autonomy')}
                className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
              >
                View all →
              </button>
            </div>
            <div className="p-3 space-y-2">
              {activeEscalations.slice(0, 3).map(esc => (
                <div key={esc.escalationId} className="bg-gray-900/50 rounded-lg p-3 border border-gray-700/30">
                  <div className="flex items-center gap-2">
                    <SeverityDot severity={esc.severity} />
                    <span className="text-sm text-gray-200 truncate">{esc.summary || esc.reason}</span>
                  </div>
                  <div className="text-xs text-gray-500 mt-1">{esc.taskId}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Progress bar for overall completion */}
      {taskStats.total > 0 && (
        <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-white">Project Progress</h2>
            <span className="text-sm text-gray-400">
              {taskStats.done} / {taskStats.total} tasks complete
            </span>
          </div>
          <div className="w-full h-3 bg-gray-700/50 rounded-full overflow-hidden">
            <div className="h-full flex">
              <div
                className="bg-emerald-500 transition-all duration-500"
                style={{ width: `${(taskStats.done / taskStats.total) * 100}%` }}
              />
              <div
                className="bg-purple-500 transition-all duration-500"
                style={{ width: `${(taskStats.review / taskStats.total) * 100}%` }}
              />
              <div
                className="bg-blue-500 transition-all duration-500"
                style={{ width: `${(taskStats.inProgress / taskStats.total) * 100}%` }}
              />
            </div>
          </div>
          <div className="flex gap-4 mt-3 text-xs text-gray-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Done ({taskStats.done})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-500" /> Review ({taskStats.review})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> In Progress ({taskStats.inProgress})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-gray-600" /> Remaining ({taskStats.ready + taskStats.backlog})
            </span>
          </div>
        </div>
      )}
    </div>
  );
});

OverviewPage.displayName = 'OverviewPage';


/* ─── Sub-components ────────────────────────────────────── */

const COLOR_MAP = {
  blue: { bg: 'bg-blue-500/10', border: 'border-blue-500/20', text: 'text-blue-400', value: 'text-blue-300' },
  purple: { bg: 'bg-purple-500/10', border: 'border-purple-500/20', text: 'text-purple-400', value: 'text-purple-300' },
  green: { bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', text: 'text-emerald-400', value: 'text-emerald-300' },
  cyan: { bg: 'bg-cyan-500/10', border: 'border-cyan-500/20', text: 'text-cyan-400', value: 'text-cyan-300' },
  red: { bg: 'bg-red-500/10', border: 'border-red-500/20', text: 'text-red-400', value: 'text-red-300' },
  gray: { bg: 'bg-gray-500/10', border: 'border-gray-500/20', text: 'text-gray-400', value: 'text-gray-300' },
};

function StatCard({ label, value, subtext, color, onClick }: {
  label: string;
  value: number;
  subtext: string;
  color: keyof typeof COLOR_MAP;
  onClick?: () => void;
}) {
  const colors = COLOR_MAP[color];
  const Component = onClick ? 'button' : 'div';
  return (
    <Component
      onClick={onClick}
      className={`${colors.bg} border ${colors.border} rounded-xl p-5 text-left transition-all duration-150 ${onClick ? 'hover:scale-[1.02] hover:shadow-lg cursor-pointer' : ''}`}
    >
      <div className={`text-xs font-medium ${colors.text} uppercase tracking-wide`}>{label}</div>
      <div className={`text-3xl font-bold ${colors.value} mt-2`}>{value}</div>
      <div className="text-xs text-gray-500 mt-1">{subtext}</div>
    </Component>
  );
}

function TaskSummaryCard({ task, onNavigate }: { task: Task; onNavigate: () => void }) {
  const statusStyles: Record<string, string> = {
    'in-progress': 'bg-blue-500/20 text-blue-300 border-blue-500/30',
    'review': 'bg-purple-500/20 text-purple-300 border-purple-500/30',
    'ready': 'bg-gray-500/20 text-gray-300 border-gray-500/30',
    'done': 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  };

  const style = statusStyles[task.status] || statusStyles['ready'];

  return (
    <button
      onClick={onNavigate}
      className="w-full bg-gray-900/40 hover:bg-gray-900/60 rounded-lg p-3.5 text-left transition-colors border border-transparent hover:border-gray-700/50"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-gray-200 truncate">{task.title}</div>
          <div className="text-xs text-gray-500 mt-1">
            {task.assignedRole && <span className="capitalize">{task.assignedRole}</span>}
            {task.assignedRole && task.complexity && <span className="mx-1">·</span>}
            {task.complexity && <span>Size {task.complexity}</span>}
          </div>
        </div>
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border flex-shrink-0 ${style}`}>
          {task.status}
        </span>
      </div>
      {typeof task.confidence === 'number' && (
        <div className="mt-2 flex items-center gap-2">
          <div className="flex-1 h-1.5 bg-gray-700/50 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${task.confidence >= 0.7 ? 'bg-emerald-500' : task.confidence >= 0.4 ? 'bg-amber-500' : 'bg-red-500'}`}
              style={{ width: `${task.confidence * 100}%` }}
            />
          </div>
          <span className="text-[10px] text-gray-500 font-mono">{(task.confidence * 100).toFixed(0)}%</span>
        </div>
      )}
    </button>
  );
}

function SessionSummaryCard({ session }: { session: SessionInfo }) {
  const parts = session.sessionKey.split(':');
  const agentId = parts[1] || parts[0] || 'session';
  const sessionType = parts.slice(2).join(':') || 'main';
  const lastActive = session.updatedAt ? new Date(session.updatedAt) : null;
  const isRecent = lastActive && (Date.now() - lastActive.getTime()) < 5 * 60 * 1000;

  const timeAgo = lastActive ? formatTimeAgo(lastActive) : 'Unknown';

  return (
    <div className="bg-gray-900/40 rounded-lg p-3.5 border border-transparent hover:border-gray-700/50 transition-colors">
      <div className="flex items-center gap-3">
        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${isRecent ? 'bg-emerald-400' : 'bg-gray-500'}`} />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-gray-200 capitalize truncate">{agentId}</div>
          <div className="text-xs text-gray-500 truncate">{sessionType}</div>
        </div>
        <div className="text-xs text-gray-500 flex-shrink-0">{timeAgo}</div>
      </div>
    </div>
  );
}

function SeverityDot({ severity }: { severity: string }) {
  const color = severity === 'critical' ? 'bg-red-500'
    : severity === 'high' ? 'bg-orange-500'
    : severity === 'medium' ? 'bg-yellow-500'
    : 'bg-gray-500';

  return <span className={`w-2 h-2 rounded-full flex-shrink-0 ${color}`} />;
}

function EmptyState({ icon, title, description, action }: {
  icon: string;
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <span className="text-3xl mb-3 opacity-50">{icon}</span>
      <div className="text-sm font-medium text-gray-400">{title}</div>
      <div className="text-xs text-gray-500 mt-1">{description}</div>
      {action && (
        <button
          onClick={action.onClick}
          className="mt-3 text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
        >
          {action.label} →
        </button>
      )}
    </div>
  );
}

function formatTimeAgo(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString();
}
