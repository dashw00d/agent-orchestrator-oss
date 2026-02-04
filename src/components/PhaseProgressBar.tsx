import type { PhaseDefinition } from '../types/projects';
import type { Task } from '../types/state';
import { getPhaseStats } from '../utils/phaseValidation';

interface PhaseProgressBarProps {
  phases: PhaseDefinition[];
  currentPhase: string | undefined;
  tasks: Task[];
  projectId: string;
}

export function PhaseProgressBar({
  phases,
  currentPhase,
  tasks,
  projectId,
}: PhaseProgressBarProps) {
  if (!phases.length || !currentPhase) return null;

  const sortedPhases = [...phases].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const currentPhaseOrder = phases.find(p => p.name === currentPhase)?.order ?? 0;

  return (
    <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-5 space-y-3">
      <div className="text-[10px] uppercase tracking-wider text-gray-500 font-medium">
        Phase Progression
      </div>
      
      <div className="space-y-2">
        {sortedPhases.map((phase) => {
          const stats = getPhaseStats(phase.name, tasks, projectId);
          const phaseOrder = phase.order ?? 0;
          const isCurrent = phase.name === currentPhase;
          const isPast = phaseOrder < currentPhaseOrder;
          const isFuture = phaseOrder > currentPhaseOrder;
          const isComplete = stats.percentComplete === 100;
          
          let statusColor = 'bg-gray-700/40 border-gray-700/30 text-gray-400';
          let progressColor = 'bg-gray-600';
          
          if (isPast || isComplete) {
            statusColor = 'bg-emerald-500/15 border-emerald-500/20 text-emerald-400';
            progressColor = 'bg-emerald-500';
          } else if (isCurrent) {
            statusColor = 'bg-blue-500/15 border-blue-500/20 text-blue-400';
            progressColor = 'bg-blue-500';
          } else if (isFuture) {
            statusColor = 'bg-gray-700/20 border-gray-700/20 text-gray-500';
            progressColor = 'bg-gray-600';
          }

          return (
            <div key={phase.name} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-medium border ${statusColor}`}>
                    {phase.order ?? '?'}
                  </span>
                  <span className={isCurrent ? 'font-semibold text-white' : 'text-gray-400'}>
                    {phase.name}
                  </span>
                  {isCurrent && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">
                      CURRENT
                    </span>
                  )}
                  {isComplete && !isCurrent && (
                    <span className="text-emerald-400 text-xs">✓</span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-[11px] text-gray-500">
                  {stats.total > 0 && (
                    <>
                      <span>{stats.done}/{stats.total} done</span>
                      <span>{stats.percentComplete}%</span>
                    </>
                  )}
                  {stats.total === 0 && (
                    <span className="text-gray-600">no tasks</span>
                  )}
                </div>
              </div>
              
              {stats.total > 0 && (
                <div className="w-full bg-gray-800/60 rounded-full h-1.5 overflow-hidden">
                  <div 
                    className={`h-full transition-all duration-300 ${progressColor}`}
                    style={{ width: `${stats.percentComplete}%` }}
                  />
                </div>
              )}
              
              {stats.total > 0 && (isCurrent || stats.inProgress > 0 || stats.ready > 0) && (
                <div className="flex gap-2 text-[10px]">
                  {stats.inProgress > 0 && (
                    <span className="text-blue-400">{stats.inProgress} in progress</span>
                  )}
                  {stats.ready > 0 && (
                    <span className="text-amber-400">{stats.ready} ready</span>
                  )}
                  {stats.backlog > 0 && (
                    <span className="text-gray-500">{stats.backlog} backlog</span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="pt-2 border-t border-gray-700/30 text-[10px] text-gray-500">
        Tasks can be dispatched from current phase or up to 1 phase ahead
      </div>
    </div>
  );
}
