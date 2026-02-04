/**
 * Export Panel Component
 * 
 * Provides UI for exporting dashboard data in various formats.
 * Supports full state export (JSON), turn log export (CSV), and markdown reports.
 */

import { useState } from 'react';
import type { BuildState, Task, ProgressEntry, Blocker, CronJob, TurnLogEntry } from '../types/state';
import {
  exportDashboardJSON,
  exportTurnLogCSV,
  generateMarkdownReport,
  downloadFile,
  generateFilename,
  type ExportFormat,
} from '../utils/export';

export interface ExportPanelProps {
  state: BuildState;
  tasks: Task[];
  progress: ProgressEntry[];
  blockers: Blocker[];
  cronJobs: CronJob[];
  turnLog: TurnLogEntry[];
  onExportComplete?: (format: ExportFormat, filename: string) => void;
}

/**
 * Export panel with multiple export format options
 */
export function ExportPanel({
  state,
  tasks,
  progress,
  blockers,
  cronJobs,
  turnLog,
  onExportComplete,
}: ExportPanelProps) {
  const [includeTimestamp, setIncludeTimestamp] = useState(true);
  const [lastExport, setLastExport] = useState<{ format: ExportFormat; filename: string } | null>(null);

  /**
   * Export full dashboard state as JSON
   */
  const handleExportJSON = () => {
    const json = exportDashboardJSON(state, tasks, progress, blockers, cronJobs, turnLog, {
      includeTimestamp,
      prettyPrint: true,
      includeMetadata: true,
    });
    
    const filename = generateFilename('dashboard-export', 'json', includeTimestamp);
    downloadFile(json, filename, 'application/json');
    
    setLastExport({ format: 'json', filename });
    onExportComplete?.('json', filename);
  };

  /**
   * Export turn log as CSV
   */
  const handleExportTurnLogCSV = () => {
    const csv = exportTurnLogCSV(turnLog);
    const filename = generateFilename('turn-log', 'csv', includeTimestamp);
    downloadFile(csv, filename, 'text/csv');
    
    setLastExport({ format: 'csv', filename });
    onExportComplete?.('csv', filename);
  };

  /**
   * Export markdown report
   */
  const handleExportMarkdown = () => {
    const markdown = generateMarkdownReport(state, tasks, progress, blockers, turnLog);
    const filename = generateFilename('build-report', 'md', includeTimestamp);
    downloadFile(markdown, filename, 'text/markdown');
    
    setLastExport({ format: 'markdown', filename });
    onExportComplete?.('markdown', filename);
  };

  /**
   * Calculate export data sizes
   */
  const getDataSizes = () => {
    const jsonSize = new Blob([exportDashboardJSON(state, tasks, progress, blockers, cronJobs, turnLog)]).size;
    const csvSize = new Blob([exportTurnLogCSV(turnLog)]).size;
    const mdSize = new Blob([generateMarkdownReport(state, tasks, progress, blockers, turnLog)]).size;
    
    return {
      json: formatBytes(jsonSize),
      csv: formatBytes(csvSize),
      markdown: formatBytes(mdSize),
    };
  };

  const sizes = getDataSizes();

  return (
    <div className="space-y-4">
      {/* Export Options */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="include-timestamp"
            checked={includeTimestamp}
            onChange={(e) => setIncludeTimestamp(e.target.checked)}
            className="w-4 h-4 text-cyan-500 bg-gray-700 border-gray-600 rounded focus:ring-cyan-500"
          />
          <label htmlFor="include-timestamp" className="text-sm text-gray-300">
            Include timestamp in filename
          </label>
        </div>
      </div>

      {/* Export Buttons */}
      <div className="space-y-3">
        {/* Full State JSON Export */}
        <ExportButton
          icon="📦"
          title="Full State (JSON)"
          description={`Complete dashboard state • ${sizes.json}`}
          onClick={handleExportJSON}
          color="cyan"
        />

        {/* Turn Log CSV Export */}
        <ExportButton
          icon="📊"
          title="Turn Log (CSV)"
          description={`${turnLog.length} entries • ${sizes.csv}`}
          onClick={handleExportTurnLogCSV}
          color="purple"
        />

        {/* Markdown Report Export */}
        <ExportButton
          icon="📝"
          title="Build Report (Markdown)"
          description={`Human-readable summary • ${sizes.markdown}`}
          onClick={handleExportMarkdown}
          color="green"
        />
      </div>

      {/* Last Export Info */}
      {lastExport && (
        <div className="mt-4 p-3 bg-gray-800/50 rounded-lg border border-gray-700">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-green-400">✓</span>
            <span className="text-gray-300">
              Exported <span className="font-medium text-white">{lastExport.filename}</span>
            </span>
          </div>
        </div>
      )}

      {/* Info Box */}
      <div className="mt-4 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
        <div className="flex gap-2">
          <span className="text-blue-400 flex-shrink-0">ℹ️</span>
          <div className="text-sm text-blue-200">
            <p className="font-medium mb-1">About Exports</p>
            <ul className="space-y-1 text-blue-300/80 text-xs">
              <li>• <strong>JSON:</strong> Full state backup for archiving or migration</li>
              <li>• <strong>CSV:</strong> Turn log data for spreadsheet analysis</li>
              <li>• <strong>Markdown:</strong> Formatted report for sharing or documentation</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Export Button Component
 */
interface ExportButtonProps {
  icon: string;
  title: string;
  description: string;
  onClick: () => void;
  color: 'cyan' | 'purple' | 'green';
}

function ExportButton({ icon, title, description, onClick, color }: ExportButtonProps) {
  const colorClasses = {
    cyan: 'hover:bg-cyan-500/10 border-cyan-500/30 hover:border-cyan-500/50',
    purple: 'hover:bg-purple-500/10 border-purple-500/30 hover:border-purple-500/50',
    green: 'hover:bg-green-500/10 border-green-500/30 hover:border-green-500/50',
  };

  const iconColorClasses = {
    cyan: 'text-cyan-400',
    purple: 'text-purple-400',
    green: 'text-green-400',
  };

  return (
    <button
      onClick={onClick}
      className={`w-full p-4 bg-gray-800/50 border rounded-lg transition-all text-left ${colorClasses[color]}`}
    >
      <div className="flex items-start gap-3">
        <span className={`text-2xl ${iconColorClasses[color]}`}>{icon}</span>
        <div className="flex-1 min-w-0">
          <div className="font-medium text-white mb-1">{title}</div>
          <div className="text-sm text-gray-400">{description}</div>
        </div>
        <span className="text-gray-500">→</span>
      </div>
    </button>
  );
}

/**
 * Format bytes to human-readable size
 */
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}
