import { useState, useEffect, memo } from 'react';
import { fetchCronJobs } from '../utils/apiClient';
import type { CronJob } from '../types/state';

/**
 * Props for the CronJobStatus component
 */
interface CronJobStatusProps {
  /** Optional: Pass cron jobs as prop, or component will fetch from API/file */
  jobs?: CronJob[];
}

/**
 * CronJobStatus Component
 * 
 * Displays active cron jobs with schedule details and status.
 * Can accept jobs as prop or automatically fetch from API/file.
 * 
 * Features:
 * - Handles three schedule types: cron expressions, intervals (everyMs), one-time (atMs)
 * - Displays last run and next run timestamps when available
 * - Status badges (Active/Paused)
 * - Expandable details showing: job ID, session target, payload type and content
 * - Graceful empty state when no cron jobs configured
 * - Loading state while fetching config
 * - Uses Gateway cron API via apiClient
 * 
 * Schedule formatting:
 * - Cron: "Cron: 0 9 * * 1 (America/Chicago)"
 * - Interval: "Every 30 minutes" / "Every 2 hours" / "Every 3 days"
 * - One-time: "One-time at 2/1/2026, 9:00 AM"
 * 
 * @param jobs - Optional array of CronJob objects (if not provided, will fetch)
 * @returns A styled panel showing all cron jobs or empty state
 * 
 * @example
 * ```tsx
 * // Auto-fetch mode
 * <CronJobStatus />
 * 
 * // Prop mode
 * <CronJobStatus jobs={cronJobs} />
 * ```
 */
export const CronJobStatus = memo(function CronJobStatus({ jobs: propJobs }: CronJobStatusProps) {
  const [jobs, setJobs] = useState<CronJob[]>(propJobs || []);
  const [loading, setLoading] = useState(!propJobs);

  useEffect(() => {
    // Only fetch if jobs weren't passed as prop
    if (propJobs) return;

    const loadCronJobs = async () => {
      try {
        // Use API client to fetch Gateway cron jobs
        const fetchedJobs = await fetchCronJobs();
        setJobs(fetchedJobs);
        setLoading(false);
      } catch (err) {
        // File doesn't exist or can't be parsed - not a critical error
        setJobs([]);
        setLoading(false);
      }
    };

    loadCronJobs();
  }, [propJobs]);

  const formatSchedule = (schedule: CronJob['schedule']): string => {
    switch (schedule.kind) {
      case 'cron':
        return `Cron: ${schedule.expr}${schedule.tz ? ` (${schedule.tz})` : ''}`;
      case 'every':
        if (!schedule.everyMs) return 'Invalid schedule';
        const minutes = Math.floor(schedule.everyMs / 60000);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);
        
        if (days > 0) return `Every ${days} day${days > 1 ? 's' : ''}`;
        if (hours > 0) return `Every ${hours} hour${hours > 1 ? 's' : ''}`;
        return `Every ${minutes} minute${minutes > 1 ? 's' : ''}`;
      case 'at':
        if (!schedule.atMs) return 'Invalid schedule';
        return `One-time at ${new Date(schedule.atMs).toLocaleString()}`;
      default:
        return 'Unknown schedule';
    }
  };

  const formatTimestamp = (timestamp?: string): string => {
    if (!timestamp) return 'Never';
    return new Date(timestamp).toLocaleString();
  };

  if (loading) {
    return (
      <div className="bg-gray-800 rounded-lg border border-gray-700 p-4">
        <h2 className="text-xl font-semibold text-white mb-4">Cron Jobs</h2>
        <div className="text-gray-400 text-sm">Loading cron jobs...</div>
      </div>
    );
  }

  if (jobs.length === 0) {
    return (
      <div className="bg-gray-800 rounded-lg border border-gray-700 p-4">
        <h2 className="text-xl font-semibold text-white mb-4">Cron Jobs</h2>
        <div className="text-gray-400 text-sm space-y-2">
          <p>No cron jobs configured for this agent orchestrator.</p>
          <p className="text-xs">
            Cron jobs enable scheduled autonomous builds. Configure them in your OpenClaw gateway.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 p-4">
      <h2 className="text-xl font-semibold text-white mb-4">
        Cron Jobs
        <span className="ml-2 text-sm font-normal text-gray-400">
          ({jobs.length})
        </span>
      </h2>

      <div className="space-y-3">
        {jobs.map((job) => (
          <CronJobCard key={job.id} job={job} formatSchedule={formatSchedule} formatTimestamp={formatTimestamp} />
        ))}
      </div>
    </div>
  );
});

interface CronJobCardProps {
  job: CronJob;
  formatSchedule: (schedule: CronJob['schedule']) => string;
  formatTimestamp: (timestamp?: string) => string;
}

const CronJobCard = memo(function CronJobCard({ job, formatSchedule, formatTimestamp }: CronJobCardProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="bg-gray-900 rounded border border-gray-700 p-3 space-y-2">
      {/* Job Header */}
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="text-white font-medium truncate">{job.name || 'Unnamed Job'}</h3>
            <StatusBadge enabled={job.enabled} />
          </div>
          <p className="text-xs text-gray-400">{formatSchedule(job.schedule)}</p>
        </div>

        <button
          onClick={() => setExpanded(!expanded)}
          className="text-gray-400 hover:text-white text-xs ml-2 transition-colors"
        >
          {expanded ? 'Hide' : 'Details'}
        </button>
      </div>

      {/* Schedule Info */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div>
          <span className="text-gray-500">Last Run:</span>
          <span className="text-gray-300 ml-1">{formatTimestamp(job.lastRun)}</span>
        </div>
        <div>
          <span className="text-gray-500">Next Run:</span>
          <span className="text-gray-300 ml-1">{formatTimestamp(job.nextRun)}</span>
        </div>
      </div>

      {/* Expandable Details */}
      {expanded && (
        <div className="pt-2 border-t border-gray-700 space-y-2 text-xs">
          <div>
            <span className="text-gray-500">ID:</span>
            <span className="text-gray-400 ml-1 font-mono text-[10px]">{job.id}</span>
          </div>
          <div>
            <span className="text-gray-500">Target:</span>
            <span className="text-gray-300 ml-1">{job.sessionTarget}</span>
          </div>
          <div>
            <span className="text-gray-500">Payload:</span>
            <span className="text-gray-300 ml-1">{job.payload.kind}</span>
          </div>
          {job.payload.text && (
            <div className="bg-gray-800 rounded p-2 mt-1">
              <p className="text-gray-300 text-xs whitespace-pre-wrap">{job.payload.text}</p>
            </div>
          )}
          {job.payload.message && (
            <div className="bg-gray-800 rounded p-2 mt-1">
              <p className="text-gray-300 text-xs whitespace-pre-wrap">{job.payload.message}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
});

const StatusBadge = memo(function StatusBadge({ enabled }: { enabled: boolean }) {
  if (enabled) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-green-900/50 text-green-300 border border-green-700">
        Active
      </span>
    );
  }

  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-gray-700/50 text-gray-400 border border-gray-600">
      Paused
    </span>
  );
});
