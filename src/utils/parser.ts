/**
 * parser.ts - Parse markdown state files into typed objects
 */

import type {
  ProgressEntry,
  BuildState,
  BuildRole,
  Blocker
} from '../types/state';

/**
 * Parse PROGRESS.md into ProgressEntry[]
 */
export function parseProgress(markdown: string): ProgressEntry[] {
  const entries: ProgressEntry[] = [];
  const lines = markdown.split('\n');
  
  let currentEntry: Partial<ProgressEntry> | null = null;
  let contentLines: string[] = [];
  
  for (const line of lines) {
    // Match turn header: ### Turn X - Title (timestamp)
    const turnMatch = line.match(/^### Turn (\d+) - (.+?) \((.+?)\)$/);
    
    if (turnMatch) {
      // Save previous entry
      if (currentEntry && currentEntry.turnNumber !== undefined) {
        entries.push(currentEntry as ProgressEntry);
      }
      
      // Start new entry
      const [, turnStr, , timestamp] = turnMatch;
      currentEntry = {
        turnNumber: parseInt(turnStr, 10),
        timestamp,
        role: 'implementer' as BuildRole, // Default, will be overwritten
        action: '',
        outcome: ''
      };
      contentLines = [];
    } else if (currentEntry && line.trim() && !line.startsWith('#')) {
      // Accumulate content
      contentLines.push(line);
      
      // Extract role from content
      if (line.includes('**Role:**')) {
        const roleMatch = line.match(/\*\*Role:\*\* (.+)/);
        if (roleMatch) {
          currentEntry.role = roleMatch[1].trim().toLowerCase() as BuildRole;
        }
      }
    }
  }
  
  // Save last entry
  if (currentEntry && currentEntry.turnNumber !== undefined) {
    entries.push(currentEntry as ProgressEntry);
  }
  
  return entries; // Keep file order (file already has newest first)
}

/**
 * Parse STATE.md into BuildState object
 */
export function parseState(markdown: string): BuildState {
  const lines = markdown.split('\n');
  
  const state: Partial<BuildState> = {
    buildStats: {
      turnsCompleted: 0,
      tasksCompleted: 0,
      linesOfCode: 0,
      lastHumanInput: ''
    }
  };
  
  let currentSection: string = '';
  
  for (const line of lines) {
    const trimmed = line.trim();
    
    // Track current section
    if (trimmed.startsWith('## ')) {
      currentSection = trimmed;
    }
    
    // Current Phase - only in the Current Phase section
    if (currentSection.includes('Current Phase') && trimmed.startsWith('`') && !state.currentPhase) {
      const phaseMatch = trimmed.match(/`([\w-]+)`/);
      if (phaseMatch) {
        state.currentPhase = phaseMatch[1];
      }
    }
    
    // Current Role - only in the Current Role section
    if (currentSection.includes('Current Role') && trimmed.startsWith('`') && !state.currentRole) {
      const roleMatch = trimmed.match(/`([\w_]+)`/);
      if (roleMatch) {
        state.currentRole = roleMatch[1] as BuildRole;
      }
    }
    
    // Last Turn section
    if (trimmed.startsWith('- **Time:**')) {
      const timeMatch = trimmed.match(/\*\*Time:\*\* (.+)/);
      if (timeMatch) {
        if (!state.lastTurn) state.lastTurn = {} as any;
        state.lastTurn!.time = timeMatch[1];
      }
    }
    if (trimmed.startsWith('- **Role:**')) {
      const roleMatch = trimmed.match(/\*\*Role:\*\* (.+)/);
      if (roleMatch) {
        if (!state.lastTurn) state.lastTurn = {} as any;
        state.lastTurn!.role = roleMatch[1] as BuildRole;
      }
    }
    if (trimmed.startsWith('- **Outcome:**')) {
      const outcomeMatch = trimmed.match(/\*\*Outcome:\*\* (.+)/);
      if (outcomeMatch) {
        if (!state.lastTurn) state.lastTurn = {} as any;
        state.lastTurn!.outcome = outcomeMatch[1];
      }
    }
    
    // Build Stats
    if (trimmed.startsWith('- **Turns Completed:**')) {
      const match = trimmed.match(/(\d+)/);
      if (match) state.buildStats!.turnsCompleted = parseInt(match[1], 10);
    }
    if (trimmed.startsWith('- **Tasks Completed:**')) {
      const match = trimmed.match(/(\d+)/);
      if (match) state.buildStats!.tasksCompleted = parseInt(match[1], 10);
    }
    if (trimmed.startsWith('- **Lines of Code:**')) {
      const match = trimmed.match(/~?(\d+)/);
      if (match) state.buildStats!.linesOfCode = parseInt(match[1], 10);
    }
    if (trimmed.startsWith('- **Last Human Input:**')) {
      const match = trimmed.match(/\*\*Last Human Input:\*\* (.+)/);
      if (match) state.buildStats!.lastHumanInput = match[1];
    }
  }
  
  return state as BuildState;
}

/**
 * Parse BLOCKERS.md into Blocker[]
 */
export function parseBlockers(markdown: string): Blocker[] {
  const blockers: Blocker[] = [];
  const lines = markdown.split('\n');
  
  let inActiveSection = false;
  let currentBlocker: Partial<Blocker> | null = null;
  let descriptionLines: string[] = [];
  
  for (const line of lines) {
    if (line.includes('## Active Blockers')) {
      inActiveSection = true;
      continue;
    }
    if (line.includes('## Resolved Blockers')) {
      inActiveSection = false;
      // Save last active blocker if exists
      if (currentBlocker && currentBlocker.title) {
        blockers.push({
          ...currentBlocker,
          description: descriptionLines.join('\n').trim()
        } as Blocker);
        currentBlocker = null; // Mark as saved
      }
      break;
    }
    
    if (inActiveSection) {
      // Match blocker header: ### Title (timestamp)
      const blockerMatch = line.match(/^### (.+?) \((.+?)\)$/);
      
      if (blockerMatch) {
        // Save previous blocker
        if (currentBlocker && currentBlocker.title) {
          blockers.push({
            ...currentBlocker,
            description: descriptionLines.join('\n').trim()
          } as Blocker);
        }
        
        // Start new blocker
        const [, title, createdAt] = blockerMatch;
        currentBlocker = {
          id: title.toLowerCase().replace(/\s+/g, '-'),
          title,
          description: '',
          createdAt
        };
        descriptionLines = [];
      } else if (currentBlocker && line.trim() && !line.startsWith('##')) {
        descriptionLines.push(line.trim());
      }
    }
  }
  
  // Save last blocker if exists (in case file ends without Resolved Blockers section)
  if (currentBlocker && currentBlocker.title) {
    blockers.push({
      ...currentBlocker,
      description: descriptionLines.join('\n').trim()
    } as Blocker);
  }
  
  return blockers;
}
