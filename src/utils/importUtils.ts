/**
 * Import/Restore Utilities for Agent Orchestrator Dashboard
 * 
 * Provides functions to import and validate exported dashboard data.
 * Handles JSON parsing, data validation, and error reporting.
 */

import type { TaskStatus } from '../types/state';
import type { DashboardExport } from './export';

const VALID_TASK_STATUSES = new Set<string>([
  'pending',
  'backlog',
  'ready',
  'in-progress',
  'review',
  'done',
  'completed',
  'archived',
  'in_progress',
]);

/**
 * Validation result for imported data
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Import result containing validated data and any issues
 */
export interface ImportResult {
  success: boolean;
  data?: DashboardExport;
  errors: string[];
  warnings: string[];
}

/**
 * Validates that a value is a non-empty string
 */
function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Validates that a value is a valid ISO timestamp
 */
function isValidTimestamp(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const date = new Date(value);
  return !isNaN(date.getTime());
}

function normalizeTaskStatus(status: unknown): TaskStatus | null {
  if (status === 'in_progress') return 'in-progress';
  if (
    status === 'pending' ||
    status === 'backlog' ||
    status === 'ready' ||
    status === 'in-progress' ||
    status === 'review' ||
    status === 'completed' ||
    status === 'done'
  ) {
    return status;
  }
  return null;
}

function normalizeImportData(data: Record<string, unknown>): void {
  const tasks = data.tasks;
  if (!Array.isArray(tasks)) return;
  tasks.forEach(task => {
    if (!task || typeof task !== 'object') return;
    const t = task as Record<string, unknown>;
    const normalized = normalizeTaskStatus(t.status);
    if (normalized) {
      t.status = normalized;
    }
  });
}

function extractMetadataValue(
  exportData: Record<string, unknown>,
  key: 'version' | 'exportedAt'
): string | undefined {
  const metadata = exportData.metadata;
  if (metadata && typeof metadata === 'object') {
    const metaValue = (metadata as Record<string, unknown>)[key];
    if (isNonEmptyString(metaValue)) return metaValue;
  }
  const rootValue = exportData[key];
  if (isNonEmptyString(rootValue)) return rootValue;
  return undefined;
}

/**
 * Validates BuildState object
 */
function validateState(state: unknown): string[] {
  const errors: string[] = [];
  
  if (!state || typeof state !== 'object') {
    errors.push('Invalid state object');
    return errors;
  }
  
  const s = state as Record<string, unknown>;
  
  // Required fields
  if (!isNonEmptyString(s.currentPhase)) {
    errors.push('state.currentPhase must be a non-empty string');
  }
  
  if (!isNonEmptyString(s.currentRole)) {
    errors.push('state.currentRole must be a non-empty string');
  }
  
  // lastTurn should be an object with time, role, outcome
  if (s.lastTurn && typeof s.lastTurn === 'object') {
    const lt = s.lastTurn as Record<string, unknown>;
    if (!isNonEmptyString(lt.time)) {
      errors.push('state.lastTurn.time must be a non-empty string');
    }
  }
  
  return errors;
}

/**
 * Validates array of Task objects
 */
function validateTasks(tasks: unknown): string[] {
  const errors: string[] = [];
  
  if (!Array.isArray(tasks)) {
    errors.push('tasks must be an array');
    return errors;
  }
  
  tasks.forEach((task, index) => {
    if (!task || typeof task !== 'object') {
      errors.push(`tasks[${index}] is not an object`);
      return;
    }
    
    const t = task as Record<string, unknown>;
    
    if (!isNonEmptyString(t.title)) {
      errors.push(`tasks[${index}].title must be a non-empty string`);
    }
    
    if (!VALID_TASK_STATUSES.has(String(t.status))) {
      errors.push(`tasks[${index}].status must be pending/in-progress/completed`);
    }
  });
  
  return errors;
}

/**
 * Validates array of ProgressEntry objects
 */
function validateProgress(progress: unknown): string[] {
  const errors: string[] = [];
  
  if (!Array.isArray(progress)) {
    errors.push('progress must be an array');
    return errors;
  }
  
  progress.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object') {
      errors.push(`progress[${index}] is not an object`);
      return;
    }
    
    const e = entry as Record<string, unknown>;
    
    if (!isValidTimestamp(e.timestamp)) {
      errors.push(`progress[${index}].timestamp must be a valid ISO timestamp`);
    }
    
    if (!isNonEmptyString(e.role)) {
      errors.push(`progress[${index}].role must be a non-empty string`);
    }
  });
  
  return errors;
}

/**
 * Validates array of Blocker objects
 */
function validateBlockers(blockers: unknown): string[] {
  const errors: string[] = [];
  
  if (!Array.isArray(blockers)) {
    errors.push('blockers must be an array');
    return errors;
  }
  
  blockers.forEach((blocker, index) => {
    if (!blocker || typeof blocker !== 'object') {
      errors.push(`blockers[${index}] is not an object`);
      return;
    }
    
    const b = blocker as Record<string, unknown>;
    
    if (!isNonEmptyString(b.title)) {
      errors.push(`blockers[${index}].title must be a non-empty string`);
    }
    
    if (!isValidTimestamp(b.timestamp)) {
      errors.push(`blockers[${index}].timestamp must be a valid ISO timestamp`);
    }
  });
  
  return errors;
}

/**
 * Validates array of CronJob objects
 */
function validateCronJobs(cronJobs: unknown): string[] {
  const errors: string[] = [];
  
  if (!Array.isArray(cronJobs)) {
    errors.push('cronJobs must be an array');
    return errors;
  }
  
  cronJobs.forEach((job, index) => {
    if (!job || typeof job !== 'object') {
      errors.push(`cronJobs[${index}] is not an object`);
      return;
    }
    
    const j = job as Record<string, unknown>;
    
    if (!isNonEmptyString(j.id)) {
      errors.push(`cronJobs[${index}].id must be a non-empty string`);
    }
  });
  
  return errors;
}

/**
 * Validates array of TurnLogEntry objects
 */
function validateTurnLog(turnLog: unknown): string[] {
  const errors: string[] = [];
  
  if (!Array.isArray(turnLog)) {
    errors.push('turnLog must be an array');
    return errors;
  }
  
  turnLog.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object') {
      errors.push(`turnLog[${index}] is not an object`);
      return;
    }
    
    const e = entry as Record<string, unknown>;
    
    if (typeof e.turn !== 'number' || e.turn < 1) {
      errors.push(`turnLog[${index}].turn must be a positive number`);
    }
    
    if (!isValidTimestamp(e.timestamp)) {
      errors.push(`turnLog[${index}].timestamp must be a valid ISO timestamp`);
    }
  });
  
  return errors;
}

/**
 * Validates complete DashboardExport object structure
 * Returns validation result with errors and warnings
 */
export function validateImportData(data: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  // Check if data is an object
  if (!data || typeof data !== 'object') {
    return {
      valid: false,
      errors: ['Import data must be a valid JSON object'],
      warnings: []
    };
  }
  
  const exportData = data as Record<string, unknown>;
  
  // Check version field
  if (!extractMetadataValue(exportData, 'version')) {
    warnings.push('Missing or invalid version field');
  }
  
  // Check exportedAt timestamp
  const exportedAt = extractMetadataValue(exportData, 'exportedAt');
  if (!exportedAt || !isValidTimestamp(exportedAt)) {
    warnings.push('Missing or invalid exportedAt timestamp');
  }
  
  // Validate each data section
  if (exportData.state) {
    errors.push(...validateState(exportData.state));
  } else {
    errors.push('Missing required field: state');
  }
  
  if (exportData.tasks) {
    errors.push(...validateTasks(exportData.tasks));
  } else {
    errors.push('Missing required field: tasks');
  }
  
  if (exportData.progress) {
    errors.push(...validateProgress(exportData.progress));
  } else {
    errors.push('Missing required field: progress');
  }
  
  if (exportData.blockers) {
    errors.push(...validateBlockers(exportData.blockers));
  } else {
    errors.push('Missing required field: blockers');
  }
  
  // CronJobs and turnLog are optional
  if (exportData.cronJobs) {
    errors.push(...validateCronJobs(exportData.cronJobs));
  }
  
  if (exportData.turnLog) {
    errors.push(...validateTurnLog(exportData.turnLog));
  }
  
  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Parses and validates JSON file content for import
 * 
 * @param fileContent - Raw file content (JSON string)
 * @returns Import result with validated data or errors
 */
export function parseImportFile(fileContent: string): ImportResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  // Try to parse JSON
  let parsedData: unknown;
  try {
    parsedData = JSON.parse(fileContent);
  } catch (err) {
    return {
      success: false,
      errors: ['Invalid JSON format: ' + (err instanceof Error ? err.message : String(err))],
      warnings: []
    };
  }
  
  if (parsedData && typeof parsedData === 'object') {
    normalizeImportData(parsedData as Record<string, unknown>);
  }

  // Validate structure
  const validation = validateImportData(parsedData);
  errors.push(...validation.errors);
  warnings.push(...validation.warnings);
  
  if (!validation.valid) {
    return {
      success: false,
      errors,
      warnings
    };
  }
  
  return {
    success: true,
    data: parsedData as DashboardExport,
    errors: [],
    warnings
  };
}

/**
 * Reads and parses a File object (from file input)
 * 
 * @param file - File object from input element
 * @returns Promise resolving to import result
 */
export async function importFromFile(file: File): Promise<ImportResult> {
  try {
    const content = await file.text();
    return parseImportFile(content);
  } catch (err) {
    return {
      success: false,
      errors: ['Failed to read file: ' + (err instanceof Error ? err.message : String(err))],
      warnings: []
    };
  }
}

/**
 * Generates a summary of imported data for preview
 * 
 * @param data - Validated dashboard export data
 * @returns Human-readable summary string
 */
export function generateImportSummary(data: DashboardExport): string {
  const lines: string[] = [];

  const version = data.metadata?.version ?? data.version ?? 'Unknown';
  const exportedAt = data.metadata?.exportedAt ?? data.exportedAt;
  const exportedAtLabel = exportedAt && isValidTimestamp(exportedAt)
    ? new Date(exportedAt).toLocaleString()
    : 'Unknown';

  lines.push(`**Export Version:** ${version}`);
  lines.push(`**Exported At:** ${exportedAtLabel}`);
  lines.push('');
  lines.push('**Data Contents:**');
  lines.push(`- Current Phase: ${data.state.currentPhase}`);
  lines.push(`- Current Role: ${data.state.currentRole}`);
  lines.push(`- Tasks: ${data.tasks.length} total (${data.tasks.filter(t => t.status === 'completed' || t.status === 'done').length} completed)`);
  lines.push(`- Progress Entries: ${data.progress.length}`);
  lines.push(`- Active Blockers: ${data.blockers.length}`);
  lines.push(`- Cron Jobs: ${data.cronJobs?.length || 0}`);
  lines.push(`- Turn Log Entries: ${data.turnLog?.length || 0}`);
  
  if (data.metadata?.buildStats) {
    lines.push('');
    lines.push('**Build Statistics:**');
    lines.push(`- Total Turns: ${data.metadata.buildStats.totalTurns}`);
    lines.push(`- Total Tasks: ${data.metadata.buildStats.totalTasks}`);
    lines.push(`- Lines of Code: ${data.metadata.buildStats.linesOfCode}`);
  }
  
  return lines.join('\n');
}
