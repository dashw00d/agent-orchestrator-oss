import { useState, useMemo, memo } from 'react';
import { List } from 'react-window';
import type { AuditEvent } from '../types/autonomy';

interface AuditLogPanelProps {
  auditEvents: AuditEvent[];
  virtualScrolling?: boolean;
}

export const AuditLogPanel = memo(function AuditLogPanel({ 
  auditEvents,
  virtualScrolling = false 
}: AuditLogPanelProps) {
  const [showAll, setShowAll] = useState(false);
  
  const sorted = useMemo(() => {
    return [...auditEvents].sort((a, b) => {
      const aTime = new Date(a.createdAt).getTime();
      const bTime = new Date(b.createdAt).getTime();
      return bTime - aTime;
    });
  }, [auditEvents]);

  if (auditEvents.length === 0) {
    return (
      <div className="bg-gray-800 rounded-lg border border-gray-700 p-4">
        <h3 className="text-lg font-semibold text-white mb-2">Audit Log</h3>
        <p className="text-sm text-gray-400">No audit events recorded.</p>
      </div>
    );
  }

  const maxItems = 10;
  const useVirtualization = virtualScrolling && sorted.length >= 50;
  const displayedEvents = showAll ? sorted : sorted.slice(0, maxItems);

  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 p-4 space-y-3">
      <h3 className="text-lg font-semibold text-white">Audit Log ({sorted.length} events)</h3>
      
      {useVirtualization ? (
        <List
          defaultHeight={600}
          rowComponent={({ index, style }) => {
            const event = displayedEvents[index];
            return (
              <div style={style} className="pb-2">
                <div className="bg-gray-900 border border-gray-700 rounded-lg p-3">
                  <div className="flex items-center justify-between text-xs text-gray-400">
                    <span>{event.type}</span>
                    <span>{formatTime(event.createdAt)}</span>
                  </div>
                  <div className="text-sm text-gray-200 mt-1">{event.message || 'No message'}</div>
                  {event.taskId && <div className="text-xs text-gray-400 mt-1">Task: {event.taskId}</div>}
                </div>
              </div>
            );
          }}
          rowCount={displayedEvents.length}
          rowHeight={100}
          rowProps={{}}
          overscanCount={5}
        />
      ) : (
        <div className="space-y-2">
          {displayedEvents.map((event) => (
            <div key={event.id} className="bg-gray-900 border border-gray-700 rounded-lg p-3">
              <div className="flex items-center justify-between text-xs text-gray-400">
                <span>{event.type}</span>
                <span>{formatTime(event.createdAt)}</span>
              </div>
              <div className="text-sm text-gray-200 mt-1">{event.message || 'No message'}</div>
              {event.taskId && <div className="text-xs text-gray-400 mt-1">Task: {event.taskId}</div>}
            </div>
          ))}
        </div>
      )}

      {sorted.length > maxItems && !useVirtualization && (
        <button
          onClick={() => setShowAll((prev) => !prev)}
          className="text-xs text-cyan-300 hover:text-cyan-200"
        >
          {showAll ? 'Show Less' : 'Show All'}
        </button>
      )}
    </div>
  );
});

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}
