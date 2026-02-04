/**
 * Pending Operations Panel
 * 
 * Shows list of queued operations with retry controls
 */

import { useEffect, useState } from 'react';
import {
  listOperations,
  retryOperation,
  retryAllFailed,
  removeOperation,
  clearQueue,
  subscribeToQueue,
  type QueuedOperation,
  type QueueStats,
} from '../utils/offlineQueue';

interface PendingOperationsProps {
  onClose: () => void;
  onProcessQueue?: () => void;
}

export function PendingOperations({ onClose, onProcessQueue }: PendingOperationsProps) {
  const [operations, setOperations] = useState<QueuedOperation[]>([]);
  const [stats, setStats] = useState<QueueStats>({
    pending: 0,
    processing: 0,
    failed: 0,
    total: 0,
  });
  const [loading, setLoading] = useState(true);

  const loadOperations = async () => {
    try {
      const ops = await listOperations();
      setOperations(ops.sort((a, b) => b.timestamp - a.timestamp));
    } catch (error) {
      console.error('Failed to load operations:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOperations();
    const unsubscribe = subscribeToQueue((newStats) => {
      setStats(newStats);
      loadOperations();
    });
    return unsubscribe;
  }, []);

  const handleRetry = async (id: string) => {
    try {
      await retryOperation(id);
      if (onProcessQueue) {
        onProcessQueue();
      }
    } catch (error) {
      console.error('Failed to retry operation:', error);
    }
  };

  const handleRetryAll = async () => {
    try {
      await retryAllFailed();
      if (onProcessQueue) {
        onProcessQueue();
      }
    } catch (error) {
      console.error('Failed to retry all:', error);
    }
  };

  const handleRemove = async (id: string) => {
    try {
      await removeOperation(id);
    } catch (error) {
      console.error('Failed to remove operation:', error);
    }
  };

  const handleClearAll = async () => {
    if (!confirm('Clear all pending operations? This cannot be undone.')) {
      return;
    }
    try {
      await clearQueue();
    } catch (error) {
      console.error('Failed to clear queue:', error);
    }
  };

  const formatTimestamp = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = Date.now();
    const diff = now - timestamp;

    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return date.toLocaleString();
  };

  const getStatusColor = (status: QueuedOperation['status']) => {
    switch (status) {
      case 'pending':
        return 'text-blue-400 bg-blue-500/10';
      case 'processing':
        return 'text-yellow-400 bg-yellow-500/10';
      case 'failed':
        return 'text-red-400 bg-red-500/10';
      default:
        return 'text-slate-400 bg-slate-500/10';
    }
  };

  const getTypeIcon = (type: QueuedOperation['type']) => {
    switch (type) {
      case 'create':
        return '➕';
      case 'update':
        return '✏️';
      case 'delete':
        return '🗑️';
      default:
        return '📝';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-slate-800 rounded-lg shadow-xl border border-slate-700 w-full max-w-3xl max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
          <div>
            <h2 className="text-xl font-semibold text-slate-200">Pending Operations</h2>
            <p className="text-sm text-slate-400 mt-1">
              {stats.total} total • {stats.pending} pending • {stats.processing} syncing •{' '}
              {stats.failed} failed
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-300 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Actions */}
        {stats.total > 0 && (
          <div className="px-6 py-3 border-b border-slate-700/50 flex gap-2">
            {stats.failed > 0 && (
              <button
                onClick={handleRetryAll}
                className="px-3 py-1.5 text-sm font-medium text-blue-400 hover:text-blue-300 
                         bg-blue-500/10 hover:bg-blue-500/20 rounded transition-colors"
              >
                Retry All Failed
              </button>
            )}
            {onProcessQueue && stats.pending > 0 && (
              <button
                onClick={onProcessQueue}
                className="px-3 py-1.5 text-sm font-medium text-green-400 hover:text-green-300 
                         bg-green-500/10 hover:bg-green-500/20 rounded transition-colors"
              >
                Process Queue Now
              </button>
            )}
            <button
              onClick={handleClearAll}
              className="px-3 py-1.5 text-sm font-medium text-red-400 hover:text-red-300 
                       bg-red-500/10 hover:bg-red-500/20 rounded transition-colors ml-auto"
            >
              Clear All
            </button>
          </div>
        )}

        {/* Operations List */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-slate-400">Loading operations...</div>
            </div>
          ) : operations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="text-slate-400 text-center">
                <div className="text-4xl mb-3">✅</div>
                <div className="text-lg font-medium">No Pending Operations</div>
                <div className="text-sm mt-1">All changes have been synced</div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {operations.map((op) => (
                <div
                  key={op.id}
                  className="bg-slate-900/50 rounded-lg border border-slate-700/50 p-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      {/* Operation Type & Resource */}
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xl">{getTypeIcon(op.type)}</span>
                        <span className="text-sm font-medium text-slate-300 capitalize">
                          {op.type} {op.resource}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-xs font-medium rounded ${getStatusColor(
                            op.status
                          )}`}
                        >
                          {op.status}
                        </span>
                      </div>

                      {/* Path */}
                      <div className="text-sm text-slate-400 font-mono truncate mb-1">
                        {op.path}
                      </div>

                      {/* Metadata */}
                      <div className="flex items-center gap-4 text-xs text-slate-500">
                        <span>{formatTimestamp(op.timestamp)}</span>
                        {op.retries > 0 && <span>Retry {op.retries}/5</span>}
                      </div>

                      {/* Error Message */}
                      {op.lastError && (
                        <div className="mt-2 text-xs text-red-400 bg-red-500/10 rounded px-2 py-1">
                          {op.lastError}
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2">
                      {op.status === 'failed' && (
                        <button
                          onClick={() => handleRetry(op.id)}
                          className="px-2 py-1 text-xs font-medium text-blue-400 hover:text-blue-300 
                                   bg-blue-500/10 hover:bg-blue-500/20 rounded transition-colors"
                          title="Retry this operation"
                        >
                          Retry
                        </button>
                      )}
                      <button
                        onClick={() => handleRemove(op.id)}
                        className="px-2 py-1 text-xs font-medium text-red-400 hover:text-red-300 
                                 bg-red-500/10 hover:bg-red-500/20 rounded transition-colors"
                        title="Remove from queue"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
