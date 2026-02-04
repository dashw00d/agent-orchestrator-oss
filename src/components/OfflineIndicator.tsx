/**
 * Offline Indicator Component
 * 
 * Shows offline status and pending operations count
 */

import { useEffect, useState } from 'react';
import { subscribeToQueue, type QueueStats } from '../utils/offlineQueue';

interface OfflineIndicatorProps {
  isOnline: boolean;
  onShowPending?: () => void;
}

export function OfflineIndicator({ isOnline, onShowPending }: OfflineIndicatorProps) {
  const [queueStats, setQueueStats] = useState<QueueStats>({
    pending: 0,
    processing: 0,
    failed: 0,
    total: 0,
  });

  useEffect(() => {
    const unsubscribe = subscribeToQueue(setQueueStats);
    return unsubscribe;
  }, []);

  const hasPending = queueStats.total > 0;
  const hasFailures = queueStats.failed > 0;

  if (isOnline && !hasPending) {
    return null; // Hide when online with no pending operations
  }

  return (
    <div
      className={`fixed bottom-4 left-4 z-50 rounded-lg shadow-lg border transition-all ${
        !isOnline
          ? 'bg-orange-500/10 border-orange-500/30'
          : hasFailures
          ? 'bg-red-500/10 border-red-500/30'
          : 'bg-blue-500/10 border-blue-500/30'
      }`}
    >
      <div className="px-4 py-3">
        <div className="flex items-center gap-3">
          {/* Status Icon */}
          <div
            className={`flex-shrink-0 w-2 h-2 rounded-full ${
              !isOnline
                ? 'bg-orange-500 animate-pulse'
                : hasFailures
                ? 'bg-red-500'
                : 'bg-blue-500 animate-pulse'
            }`}
          />

          {/* Status Message */}
          <div className="flex-1">
            <div className="text-sm font-medium text-slate-200">
              {!isOnline ? (
                'Offline Mode'
              ) : hasFailures ? (
                <span className="text-red-400">Sync Failed</span>
              ) : queueStats.processing > 0 ? (
                'Syncing...'
              ) : (
                'Pending Sync'
              )}
            </div>
            
            {hasPending && (
              <div className="text-xs text-slate-400 mt-0.5">
                {queueStats.processing > 0 && (
                  <span>{queueStats.processing} syncing</span>
                )}
                {queueStats.processing > 0 && queueStats.pending > 0 && <span>, </span>}
                {queueStats.pending > 0 && (
                  <span>{queueStats.pending} pending</span>
                )}
                {queueStats.failed > 0 && (
                  <>
                    {(queueStats.processing > 0 || queueStats.pending > 0) && <span>, </span>}
                    <span className="text-red-400">{queueStats.failed} failed</span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Show Details Button */}
          {hasPending && onShowPending && (
            <button
              onClick={onShowPending}
              className="px-3 py-1 text-xs font-medium text-slate-300 hover:text-slate-100 
                         bg-slate-700/50 hover:bg-slate-700 rounded transition-colors"
            >
              Details
            </button>
          )}
        </div>

        {/* Offline Notice */}
        {!isOnline && (
          <div className="mt-2 pt-2 border-t border-orange-500/20">
            <p className="text-xs text-slate-400">
              Changes will sync automatically when connection is restored
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
