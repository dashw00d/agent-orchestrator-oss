import { useState, useMemo } from 'react';
import { TurnLogEntry, BuildRole } from '../types/state';

interface BuildTimelineProps {
  turnLog: TurnLogEntry[];
}

interface TimelineSegment {
  turn: number;
  role: BuildRole;
  phase: string;
  timestamp: string;
  duration?: number; // Duration since previous turn in minutes
  outcome: string;
  linesAdded?: number;
  cost?: number;
}

export function BuildTimeline({ turnLog }: BuildTimelineProps) {
  const [selectedRole, setSelectedRole] = useState<BuildRole | 'all'>('all');
  const [selectedPhase, setSelectedPhase] = useState<string | 'all'>('all');
  const [hoveredTurn, setHoveredTurn] = useState<number | null>(null);

  // Process turn log into timeline segments with durations
  const timelineSegments = useMemo<TimelineSegment[]>(() => {
    const sorted = [...turnLog].sort((a, b) => a.turn - b.turn);
    
    return sorted.map((entry, idx) => {
      let duration: number | undefined;
      
      if (idx > 0) {
        const prev = sorted[idx - 1];
        const currTime = new Date(entry.timestamp).getTime();
        const prevTime = new Date(prev.timestamp).getTime();
        duration = Math.round((currTime - prevTime) / 1000 / 60); // minutes
      }
      
      return {
        turn: entry.turn,
        role: entry.role,
        phase: entry.phase,
        timestamp: entry.timestamp,
        duration,
        outcome: entry.outcome,
        linesAdded: entry.linesAdded,
        cost: entry.cost,
      };
    });
  }, [turnLog]);

  // Filter segments
  const filteredSegments = useMemo(() => {
    return timelineSegments.filter(seg => {
      if (selectedRole !== 'all' && seg.role !== selectedRole) return false;
      if (selectedPhase !== 'all' && seg.phase !== selectedPhase) return false;
      return true;
    });
  }, [timelineSegments, selectedRole, selectedPhase]);

  // Get unique phases for filter dropdown
  const phases = useMemo(() => {
    const phaseSet = new Set(timelineSegments.map(s => s.phase));
    return Array.from(phaseSet).sort();
  }, [timelineSegments]);

  // Calculate stats
  const stats = useMemo(() => {
    const totalTurns = filteredSegments.length;
    const totalLines = filteredSegments.reduce((sum, s) => sum + (s.linesAdded || 0), 0);
    const totalCost = filteredSegments.reduce((sum, s) => sum + (s.cost || 0), 0);
    const avgDuration = filteredSegments.reduce((sum, s) => sum + (s.duration || 0), 0) / (totalTurns - 1 || 1);
    
    return {
      totalTurns,
      totalLines,
      totalCost,
      avgDuration: Math.round(avgDuration),
    };
  }, [filteredSegments]);

  if (turnLog.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400">
        No turn log data available
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header with filters and stats */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 flex-wrap">
          {/* Role filter */}
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value as BuildRole | 'all')}
            className="px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
          >
            <option value="all">All Roles</option>
            <option value="planner">Planner</option>
            <option value="task_creator">Task Creator</option>
            <option value="implementer">Implementer</option>
            <option value="reviewer">Reviewer</option>
            <option value="evolver">Evolver</option>
            <option value="human">Human</option>
          </select>

          {/* Phase filter */}
          <select
            value={selectedPhase}
            onChange={(e) => setSelectedPhase(e.target.value)}
            className="px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
          >
            <option value="all">All Phases</option>
            {phases.map(phase => (
              <option key={phase} value={phase}>{phase}</option>
            ))}
          </select>
        </div>

        {/* Stats summary */}
        <div className="flex gap-4 text-sm text-gray-400">
          <span><strong className="text-white">{stats.totalTurns}</strong> turns</span>
          <span><strong className="text-white">{stats.totalLines.toLocaleString()}</strong> lines</span>
          {stats.totalCost > 0 && (
            <span><strong className="text-white">${stats.totalCost.toFixed(4)}</strong> cost</span>
          )}
          <span><strong className="text-white">{stats.avgDuration}</strong> min/turn</span>
        </div>
      </div>

      {/* Timeline visualization */}
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-4 overflow-x-auto">
        <div className="min-w-max">
          {/* Timeline scale */}
          <div className="flex items-center mb-6 relative">
            <div className="absolute left-0 right-0 h-1 bg-gray-700 top-1/2 -translate-y-1/2" />
            
            {filteredSegments.map((segment, idx) => {
              const isHovered = hoveredTurn === segment.turn;
              const roleColors = {
                planner: 'bg-purple-500',
                task_creator: 'bg-blue-500',
                implementer: 'bg-green-500',
                reviewer: 'bg-yellow-500',
                evolver: 'bg-cyan-500',
                human: 'bg-pink-500',
              };
              
              return (
                <div
                  key={segment.turn}
                  className="relative flex-1 flex flex-col items-center group cursor-pointer"
                  onMouseEnter={() => setHoveredTurn(segment.turn)}
                  onMouseLeave={() => setHoveredTurn(null)}
                >
                  {/* Turn marker */}
                  <div
                    className={`w-4 h-4 rounded-full border-2 border-gray-900 relative z-10 transition-all ${
                      roleColors[segment.role]
                    } ${isHovered ? 'scale-150 shadow-lg' : 'scale-100'}`}
                  />
                  
                  {/* Turn number label */}
                  <div className={`text-xs mt-2 transition-all ${
                    isHovered ? 'text-white font-semibold' : 'text-gray-400'
                  }`}>
                    T{segment.turn}
                  </div>
                  
                  {/* Duration indicator (arrow between turns) */}
                  {idx > 0 && segment.duration && (
                    <div className="absolute -left-1/2 top-8 text-xs text-gray-500 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
                      +{segment.duration}m
                    </div>
                  )}
                  
                  {/* Hover popup with details */}
                  {isHovered && (
                    <div className="absolute top-12 left-1/2 -translate-x-1/2 bg-gray-900 border border-gray-700 rounded-lg p-3 shadow-xl z-20 w-64">
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white">Turn {segment.turn}</span>
                          <RoleBadge role={segment.role} />
                        </div>
                        
                        <div className="text-gray-400 text-xs">
                          {new Date(segment.timestamp).toLocaleString()}
                        </div>
                        
                        <div className="text-gray-300 border-t border-gray-700 pt-2">
                          <div className="font-medium mb-1">Phase: <span className="text-cyan-400">{segment.phase}</span></div>
                          <div className="text-xs text-gray-400 line-clamp-3">{segment.outcome}</div>
                        </div>
                        
                        <div className="flex gap-3 text-xs text-gray-400 border-t border-gray-700 pt-2">
                          {segment.linesAdded !== undefined && (
                            <span className="text-green-400">+{segment.linesAdded} lines</span>
                          )}
                          {segment.cost !== undefined && (
                            <span className="text-yellow-400">${segment.cost.toFixed(4)}</span>
                          )}
                          {segment.duration !== undefined && (
                            <span className="text-blue-400">{segment.duration}m</span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Role legend */}
          <div className="flex flex-wrap gap-3 justify-center mt-8 pt-4 border-t border-gray-700">
            <LegendItem color="bg-purple-500" label="Planner" />
            <LegendItem color="bg-blue-500" label="Task Creator" />
            <LegendItem color="bg-green-500" label="Implementer" />
            <LegendItem color="bg-yellow-500" label="Reviewer" />
            <LegendItem color="bg-cyan-500" label="Evolver" />
            <LegendItem color="bg-pink-500" label="Human" />
          </div>
        </div>
      </div>

      {/* Phase breakdown */}
      <PhaseBreakdown segments={filteredSegments} />
    </div>
  );
}

function RoleBadge({ role }: { role: BuildRole }) {
  const roleColors = {
    planner: 'bg-purple-500/20 text-purple-300 border-purple-500',
    task_creator: 'bg-blue-500/20 text-blue-300 border-blue-500',
    implementer: 'bg-green-500/20 text-green-300 border-green-500',
    reviewer: 'bg-yellow-500/20 text-yellow-300 border-yellow-500',
    evolver: 'bg-cyan-500/20 text-cyan-300 border-cyan-500',
    human: 'bg-pink-500/20 text-pink-300 border-pink-500',
  };

  const roleLabels = {
    planner: 'Planner',
    task_creator: 'Task Creator',
    implementer: 'Implementer',
    reviewer: 'Reviewer',
    evolver: 'Evolver',
    human: 'Human',
  };

  return (
    <span className={`px-2 py-0.5 rounded text-xs border ${roleColors[role]}`}>
      {roleLabels[role]}
    </span>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className={`w-3 h-3 rounded-full ${color}`} />
      <span className="text-xs text-gray-400">{label}</span>
    </div>
  );
}

function PhaseBreakdown({ segments }: { segments: TimelineSegment[] }) {
  const phaseStats = useMemo(() => {
    const stats = new Map<string, { count: number; lines: number; cost: number }>();
    
    segments.forEach(seg => {
      const existing = stats.get(seg.phase) || { count: 0, lines: 0, cost: 0 };
      stats.set(seg.phase, {
        count: existing.count + 1,
        lines: existing.lines + (seg.linesAdded || 0),
        cost: existing.cost + (seg.cost || 0),
      });
    });
    
    return Array.from(stats.entries())
      .map(([phase, data]) => ({ phase, ...data }))
      .sort((a, b) => b.count - a.count);
  }, [segments]);

  return (
    <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
      <h3 className="text-sm font-semibold text-white mb-3">Phase Breakdown</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {phaseStats.map(({ phase, count, lines, cost }) => (
          <div key={phase} className="bg-gray-900 border border-gray-700 rounded p-3">
            <div className="text-cyan-400 font-medium mb-2">{phase}</div>
            <div className="space-y-1 text-xs text-gray-400">
              <div><span className="text-white font-semibold">{count}</span> turns</div>
              <div><span className="text-white font-semibold">{lines.toLocaleString()}</span> lines</div>
              {cost > 0 && (
                <div><span className="text-white font-semibold">${cost.toFixed(4)}</span> cost</div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
