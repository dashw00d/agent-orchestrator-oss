import type { BuildState, Task, ProgressEntry, TurnLogEntry, Blocker, CronJob } from '../types/state'
import type { SessionInfo } from './apiClient'

/**
 * Generate a filename with current timestamp
 */
export function generateFilename(
  basename: string,
  extension: string,
  includeTimestamp: boolean = true
): string {
  if (!includeTimestamp) {
    return `${basename}.${extension}`
  }

  const now = new Date()
  const timestamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0'),
  ].join('-')

  return `${basename}-${timestamp}.${extension}`
}

/**
 * Trigger browser download for a file
 */
export function downloadFile(content: string, filename: string, contentType: string = 'text/plain') {
  const blob = new Blob([content], { type: contentType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Export formats supported by the export system
 */
export type ExportFormat = 'json' | 'csv' | 'markdown'

/**
 * Export options for customizing export behavior
 */
export interface ExportOptions {
  includeTimestamp?: boolean
  prettyPrint?: boolean
  includeMetadata?: boolean
}

export interface ExportBuildStats {
  totalTurns: number
  totalTasks: number
  linesOfCode: number
}

export interface ExportMetadata {
  exportedAt?: string
  version?: string
  phase?: string
  role?: string
  generator?: string
  hostname?: string
  buildStats?: ExportBuildStats
}

export interface DashboardExport {
  metadata?: ExportMetadata
  state: BuildState
  tasks: Task[]
  progress: ProgressEntry[]
  blockers: Blocker[]
  cronJobs: CronJob[]
  turnLog: TurnLogEntry[]
  version?: string
  exportedAt?: string
}

export function exportDashboardJSON(
  state: BuildState,
  tasks: Task[],
  progress: ProgressEntry[],
  blockers: Blocker[],
  cronJobs: CronJob[],
  turnLog: TurnLogEntry[],
  options: ExportOptions = {}
): string {
  const { includeMetadata = true, prettyPrint = true } = options

  const exportData: DashboardExport = {
    metadata: {
      exportedAt: new Date().toISOString(),
      version: '1.0.0',
      phase: state.currentPhase,
      role: state.currentRole,
      buildStats: {
        totalTurns: state.buildStats.turnsCompleted,
        totalTasks: state.buildStats.tasksCompleted,
        linesOfCode: state.buildStats.linesOfCode,
      },
    },
    state,
    tasks,
    progress,
    blockers,
    cronJobs,
    turnLog,
  }

  if (!includeMetadata) {
    delete exportData.metadata
  }

  return prettyPrint
    ? JSON.stringify(exportData, null, 2)
    : JSON.stringify(exportData)
}

export function exportTurnLogCSV(turnLog: TurnLogEntry[]): string {
  const headers = [
    'Turn',
    'Timestamp',
    'Role',
    'Phase',
    'Task',
    'Model',
    'Tokens',
    'Cost',
    'Lines Added',
    'Lines Changed',
    'Bug Fixes',
    'Outcome',
    'Deliverables',
    'Artifacts',
  ]

  const rows = turnLog.map(entry => [
    entry.turn?.toString() || '',
    entry.timestamp || '',
    entry.role || '',
    entry.phase || '',
    escapeCsvField(entry.task || ''),
    entry.model || '',
    entry.tokens?.toString() || '',
    entry.cost?.toString() || '',
    entry.linesAdded?.toString() || '',
    entry.linesChanged?.toString() || '',
    entry.bugsFixes?.toString() || '',
    escapeCsvField(entry.outcome || ''),
    escapeCsvField(entry.deliverables?.join('; ') || ''),
    escapeCsvField(entry.artifacts?.join('; ') || ''),
  ])

  return [headers.join(','), ...rows.map(row => row.join(','))].join('\n')
}

function escapeCsvField(field: string): string {
  if (field.includes(',') || field.includes('"') || field.includes('\n')) {
    return `"${field.replace(/"/g, '""')}"`
  }
  return field
}

export function generateMarkdownReport(
  state: BuildState,
  tasks: Task[],
  progress: ProgressEntry[],
  blockers: Blocker[],
  turnLog: TurnLogEntry[]
): string {
  const completedTasks = tasks.filter(t => t.status === 'completed' || t.status === 'done')
  const pendingTasks = tasks.filter(t => t.status !== 'completed' && t.status !== 'done')

  const totalCost = turnLog.reduce((sum, entry) => sum + (entry.cost || 0), 0)
  const totalTokens = turnLog.reduce((sum, entry) => sum + (entry.tokens || 0), 0)
  const totalLinesAdded = turnLog.reduce((sum, entry) => sum + (entry.linesAdded || 0), 0)
  const totalLinesChanged = turnLog.reduce((sum, entry) => sum + (entry.linesChanged || 0), 0)
  const avgCostPerTurn = state.buildStats.turnsCompleted > 0
    ? totalCost / state.buildStats.turnsCompleted
    : 0

  const sections = [
    '# Agent Orchestrator - Build Report',
    '',
    `**Generated:** ${new Date().toLocaleString()}`,
    '',
    '---',
    '',
    '## Current State',
    '',
    `- **Phase:** \`${state.currentPhase}\``,
    `- **Role:** \`${state.currentRole}\``,
    `- **Turns Completed:** ${state.buildStats.turnsCompleted}`,
    `- **Tasks Completed:** ${state.buildStats.tasksCompleted}`,
    `- **Lines of Code:** ${state.buildStats.linesOfCode.toLocaleString()}`,
    '',
    '## Task Summary',
    '',
    `- ✅ **Completed:** ${completedTasks.length} tasks`,
    `- 🔄 **Pending:** ${pendingTasks.length} tasks`,
    `- ⚠️ **Blockers:** ${blockers.length} active`,
    '',
    '## Build Metrics',
    '',
    `- **Total Cost:** $${totalCost.toFixed(4)}`,
    `- **Average Cost/Turn:** $${avgCostPerTurn.toFixed(4)}`,
    `- **Total Tokens:** ${totalTokens.toLocaleString()}`,
    `- **Lines Added:** ${totalLinesAdded.toLocaleString()}`,
    `- **Lines Changed:** ${totalLinesChanged.toLocaleString()}`,
    '',
  ]

  if (state.lastTurn) {
    sections.push(
      '## Last Turn',
      '',
      `- **Time:** ${state.lastTurn.time}`,
      `- **Role:** ${state.lastTurn.role}`,
      `- **Outcome:** ${state.lastTurn.outcome}`,
      ''
    )
  }

  if (blockers.length > 0) {
    sections.push(
      '## Active Blockers',
      '',
      ...blockers.map(b => `### ${b.title}\n\n${b.description}\n\n**Created:** ${b.createdAt}\n`)
    )
  }

  if (progress.length > 0) {
    const recentProgress = progress.slice(0, 5)
    sections.push(
      '## Recent Activity',
      '',
      ...recentProgress.map(p =>
        `### Turn ${p.turnNumber} - ${p.action} (${p.role})\n\n**Outcome:** ${p.outcome}\n`
      )
    )
  }

  if (pendingTasks.length > 0) {
    sections.push(
      '## Pending Tasks',
      '',
      ...pendingTasks.map(t =>
        `- [ ] **${t.title}** [${t.complexity}] [${t.phase}]\n  ${t.description}\n`
      )
    )
  }

  sections.push(
    '---',
    '',
    '*This report was generated automatically by Agent Orchestrator Dashboard.*'
  )

  return sections.join('\n')
}

/**
 * Export build state as JSON
 */
export function exportStateAsJSON(state: BuildState | null) {
  if (!state) {
    return
  }
  
  const json = JSON.stringify(state, null, 2)
  const filename = generateFilename('agent-orchestrator-state', 'json')
  downloadFile(json, filename, 'application/json')
}

/**
 * Export tasks as JSON
 */
export function exportTasksAsJSON(tasks: Task[]) {
  const json = JSON.stringify(tasks, null, 2)
  const filename = generateFilename('agent-orchestrator-tasks', 'json')
  downloadFile(json, filename, 'application/json')
}

/**
 * Export progress log as JSON
 */
export function exportProgressAsJSON(progress: ProgressEntry[]) {
  const json = JSON.stringify(progress, null, 2)
  const filename = generateFilename('agent-orchestrator-progress', 'json')
  downloadFile(json, filename, 'application/json')
}

/**
 * Export turn log as JSON
 */
export function exportTurnLogAsJSON(turnLog: TurnLogEntry[]) {
  const json = JSON.stringify(turnLog, null, 2)
  const filename = generateFilename('agent-orchestrator-turnlog', 'json')
  downloadFile(json, filename, 'application/json')
}

/**
 * Export blockers as JSON
 */
export function exportBlockersAsJSON(blockers: Blocker[]) {
  const json = JSON.stringify(blockers, null, 2)
  const filename = generateFilename('agent-orchestrator-blockers', 'json')
  downloadFile(json, filename, 'application/json')
}

/**
 * Export sessions list as JSON
 */
export function exportSessionsAsJSON(sessions: SessionInfo[]) {
  const json = JSON.stringify(sessions, null, 2)
  const filename = generateFilename('agent-orchestrator-sessions', 'json')
  downloadFile(json, filename, 'application/json')
}

/**
 * Export session history as JSON
 */
export function exportSessionHistoryAsJSON(sessionKey: string, messages: Array<{ role: string; content: string; timestamp?: string }>) {
  const json = JSON.stringify({ sessionKey, messages }, null, 2)
  const filename = generateFilename(`agent-orchestrator-session-${sanitizeFilename(sessionKey)}`, 'json')
  downloadFile(json, filename, 'application/json')
}

function sanitizeFilename(value: string): string {
  return value.replace(/[^a-z0-9-_]+/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')
}

/**
 * Export full dashboard snapshot as Markdown report
 */
export function exportFullReportAsMarkdown(
  state: BuildState | null,
  tasks: Task[],
  progress: ProgressEntry[],
  turnLog: TurnLogEntry[],
  blockers: Blocker[]
) {
  const timestamp = new Date().toLocaleString()
  
  let markdown = `# Agent Orchestrator Dashboard Report\n\n`
  markdown += `**Generated:** ${timestamp}\n\n`
  markdown += `---\n\n`
  
  // Build State Section
  markdown += `## Build State\n\n`
  if (state) {
    markdown += `- **Phase:** ${state.currentPhase}\n`
    markdown += `- **Role:** ${state.currentRole}\n`
    markdown += `- **Last Turn:** ${state.lastTurn.time}\n`
    markdown += `  - Role: ${state.lastTurn.role}\n`
    markdown += `  - Outcome: ${state.lastTurn.outcome}\n\n`
    
    if (state.buildStats) {
      markdown += `### Build Statistics\n\n`
      markdown += `- Turns Completed: ${state.buildStats.turnsCompleted?.toLocaleString() || 'N/A'}\n`
      markdown += `- Tasks Completed: ${state.buildStats.tasksCompleted?.toLocaleString() || 'N/A'}\n`
      markdown += `- Lines of Code: ${state.buildStats.linesOfCode?.toLocaleString() || 'N/A'}\n`
      if (state.buildStats.lastHumanInput) {
        markdown += `- Last Human Input: ${state.buildStats.lastHumanInput}\n`
      }
      markdown += `\n`
    }
  } else {
    markdown += `*No state data available*\n\n`
  }
  
  // Blockers Section
  markdown += `## Active Blockers\n\n`
  if (blockers.length > 0) {
    blockers.forEach((blocker, idx) => {
      markdown += `### ${idx + 1}. ${blocker.title}\n\n`
      markdown += `${blocker.description}\n\n`
      if (blocker.createdAt) {
        markdown += `*Added: ${blocker.createdAt}*\n\n`
      }
    })
  } else {
    markdown += `*No active blockers*\n\n`
  }
  
  // Tasks Section
  markdown += `## Tasks\n\n`
  
  const tasksByStatus = {
    pending: tasks.filter(t => t.status === 'pending' || t.status === 'backlog' || t.status === 'ready'),
    in_progress: tasks.filter(t => t.status === 'in-progress' || t.status === 'review'),
    completed: tasks.filter(t => t.status === 'completed' || t.status === 'done')
  }
  
  markdown += `### Queue (${tasksByStatus.pending.length})\n\n`
  if (tasksByStatus.pending.length > 0) {
    tasksByStatus.pending.forEach(task => {
      markdown += `- **${task.title}** [${task.complexity}] [${task.phase}]\n`
      markdown += `  ${task.description}\n`
    })
    markdown += `\n`
  } else {
    markdown += `*No pending tasks*\n\n`
  }
  
  markdown += `### In Progress (${tasksByStatus.in_progress.length})\n\n`
  if (tasksByStatus.in_progress.length > 0) {
    tasksByStatus.in_progress.forEach(task => {
      markdown += `- **${task.title}** [${task.complexity}] [${task.phase}]\n`
      markdown += `  ${task.description}\n`
    })
    markdown += `\n`
  } else {
    markdown += `*No tasks in progress*\n\n`
  }
  
  markdown += `### Completed (${tasksByStatus.completed.length})\n\n`
  if (tasksByStatus.completed.length > 0) {
    // Show last 10 completed tasks
    const recentCompleted = tasksByStatus.completed.slice(-10).reverse()
    recentCompleted.forEach(task => {
      markdown += `- **${task.title}** [${task.complexity}] [${task.phase}]`
      if (task.completedAt) {
        markdown += ` - ${task.completedAt}`
      }
      markdown += `\n`
    })
    if (tasksByStatus.completed.length > 10) {
      markdown += `\n*... and ${tasksByStatus.completed.length - 10} more completed tasks*\n`
    }
    markdown += `\n`
  } else {
    markdown += `*No completed tasks*\n\n`
  }
  
  // Recent Activity Section
  markdown += `## Recent Activity\n\n`
  const recentProgress = progress.slice(-10).reverse()
  if (recentProgress.length > 0) {
    recentProgress.forEach(entry => {
      markdown += `### Turn ${entry.turnNumber} - ${entry.role} (${entry.timestamp})\n\n`
      markdown += `**Action:** ${entry.action}\n\n`
      markdown += `**Outcome:** ${entry.outcome}\n\n`
      if (entry.deliverables && entry.deliverables.length > 0) {
        markdown += `**Deliverables:**\n`
        entry.deliverables.forEach(d => {
          markdown += `- ${d}\n`
        })
        markdown += `\n`
      }
      if (entry.next) {
        markdown += `**Next:** ${entry.next}\n\n`
      }
      markdown += `---\n\n`
    })
  } else {
    markdown += `*No activity recorded*\n\n`
  }
  
  // Turn Log Summary
  markdown += `## Turn Log Summary\n\n`
  if (turnLog.length > 0) {
    const totalTokens = turnLog.reduce((sum, entry) => sum + (entry.tokens || 0), 0)
    const totalCost = turnLog.reduce((sum, entry) => sum + (entry.cost || 0), 0)
    const totalLines = turnLog.reduce((sum, entry) => sum + (entry.linesAdded || 0), 0)
    
    markdown += `- **Total Turns:** ${turnLog.length}\n`
    markdown += `- **Total Tokens:** ${totalTokens.toLocaleString()}\n`
    if (totalCost > 0) {
      markdown += `- **Total Cost:** $${totalCost.toFixed(4)}\n`
      markdown += `- **Avg Cost/Turn:** $${(totalCost / turnLog.length).toFixed(4)}\n`
    }
    markdown += `- **Total Lines Added:** ${totalLines.toLocaleString()}\n`
    markdown += `\n`
    
    // Role breakdown
    const roleStats = turnLog.reduce((acc, entry) => {
      acc[entry.role] = (acc[entry.role] || 0) + 1
      return acc
    }, {} as Record<string, number>)
    
    markdown += `### Turns by Role\n\n`
    Object.entries(roleStats).forEach(([role, count]) => {
      markdown += `- **${role}:** ${count} turns\n`
    })
    markdown += `\n`
  } else {
    markdown += `*No turn log data available*\n\n`
  }
  
  markdown += `---\n\n`
  markdown += `*Report generated by Agent Orchestrator Dashboard*\n`
  
  const filename = generateFilename('agent-orchestrator-report', 'md')
  downloadFile(markdown, filename, 'text/markdown')
}

/**
 * Export all data as a single JSON bundle
 */
export function exportAllAsJSON(
  state: BuildState | null,
  tasks: Task[],
  progress: ProgressEntry[],
  turnLog: TurnLogEntry[],
  blockers: Blocker[]
) {
  const bundle = {
    timestamp: new Date().toISOString(),
    state,
    tasks,
    progress,
    turnLog,
    blockers
  }
  
  const json = JSON.stringify(bundle, null, 2)
  const filename = generateFilename('agent-orchestrator-full-export', 'json')
  downloadFile(json, filename, 'application/json')
}
