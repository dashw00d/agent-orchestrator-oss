# Agent Workspace Conventions

This dashboard treats the OpenClaw workspace as the source of truth. Agents should read/write JSON files under the workspace root so the dashboard can visualize and orchestrate work.

## Core Data Files

### Tasks
Path: `tasks/{taskId}.json`

Minimal fields the UI relies on:
```json
{
  "id": "task-001",
  "projectId": "my-project",
  "title": "Task title",
  "description": "What needs to be done",
  "acceptance": "How to verify completion",
  "status": "backlog",
  "phase": "foundation",
  "complexity": "M",
  "priority": 0,
  "assignedRole": "implementer",
  "assignedAgent": null,
  "sessionKey": null,
  "createdAt": "2026-02-04T00:00:00.000Z",
  "updatedAt": "2026-02-04T00:00:00.000Z"
}
```

**Recommended status values:**
- `backlog` — Not started, not yet ready
- `ready` — Ready to be picked up by an agent
- `in-progress` — Currently being worked on
- `review` — Awaiting review
- `done` — Complete

**Optional fields the UI displays:**
- `notes[]` — Array of note objects with `text` and `createdAt`
- `result.summary` — Completion summary
- `result.artifacts[]` — Array of file paths produced
- `confidence` — 0-100 confidence score
- `sessionKey` — Session working on this task
- `archivedAt` — When the task was archived

### Projects
Path: `projects/{projectId}.json`

Important fields:
- `id`, `name`, `description`
- `workspacePath` — Project folder on disk
- `currentPhase`, `currentRole` — Active phase and role for new tasks
- `defaultPhase`, `defaultRole` — Defaults for new tasks
- `phasesPath` — Path to phases.json (e.g., `phases/phases.json`)
- `rolesPath` — Path to roles.json (e.g., `roles/roles.json`)
- `specialistPromptsPath` — Path to specialist prompts (e.g., `prompts/specialists.json`)
- `autonomy.enabled` — Whether autonomous dispatch is enabled
- `autonomy.dispatchIntervalMs` — How often dispatch runs (e.g., 300000 = 5 min)
- `autonomy.maxConcurrentSessions` — Max agents working on this project at once

### Phases
Path: `phases/phases.json` (or project-specified path)

```json
[
  { "name": "planning", "order": 1 },
  { "name": "foundation", "order": 2 },
  { "name": "implementation", "order": 3 },
  { "name": "polish", "order": 4 }
]
```

### Roles
Path: `roles/roles.json` (or project-specified path)

```json
[
  { "name": "planner" },
  { "name": "implementer" },
  { "name": "reviewer" }
]
```

### Specialist Prompts
Path: `prompts/specialists.json` (or project-specified path)

```json
[
  {
    "role": "planner",
    "systemPrompt": "You are a strategic planner. Break down objectives into concrete tasks."
  },
  {
    "role": "implementer",
    "systemPrompt": "You are a skilled implementer. Execute tasks with precision and clarity."
  },
  {
    "role": "reviewer",
    "systemPrompt": "You are a thorough reviewer. Verify work meets acceptance criteria."
  }
]
```

## Autonomy Data Files

### Checkpoints
Path: `checkpoints/{taskId}.json`

Agents write checkpoints to track progress and enable recovery after interruptions.

```json
{
  "taskId": "task-001",
  "sessionKey": "agent:main:task-001",
  "status": "in_progress",
  "stepsCompleted": [
    { "step": 1, "description": "Read requirements", "completedAt": "2026-02-04T10:00:00.000Z" }
  ],
  "currentStep": { "step": 2, "description": "Implement feature" },
  "metadata": {
    "createdAt": "2026-02-04T10:00:00.000Z",
    "lastUpdated": "2026-02-04T10:05:00.000Z",
    "totalSteps": 4,
    "phase": "implementation",
    "complexity": "M",
    "agentRole": "implementer"
  },
  "confidence": 75,
  "riskLevel": "low"
}
```

### Blockers
Path: `blockers/{blockerId}.json`

Agents log blockers when stuck or needing human input.

```json
{
  "blockerId": "blocker-001",
  "taskId": "task-001",
  "sessionKey": "agent:main:task-001",
  "status": "active",
  "blockerType": "requirements",
  "severity": "high",
  "detectedAt": "2026-02-04T10:15:00.000Z",
  "context": {
    "currentStep": "Awaiting API design decision",
    "error": "Missing specification for authentication flow",
    "attempts": 2,
    "timeSpent": 900,
    "confidence": 30
  }
}
```

**Blocker severities:** `low`, `medium`, `high`, `critical`

**Blocker types:** `requirements`, `technical`, `external`, `resource`

### Overrides
Path: `overrides/{taskId}.json`

Human directives to override agent behavior on a specific task.

```json
{
  "taskId": "task-001",
  "instructions": "Use REST API instead of GraphQL",
  "constraints": ["Max response time: 200ms"],
  "createdAt": "2026-02-04T10:20:00.000Z"
}
```

### Escalations
Path: `escalations/{escalationId}.json`

High-priority issues requiring human attention.

```json
{
  "escalationId": "escalation-001",
  "taskId": "task-001",
  "severity": "high",
  "status": "queued",
  "reason": "Blocked for over 2 hours",
  "summary": "Cannot proceed without authentication spec",
  "detectedAt": "2026-02-04T12:30:00.000Z"
}
```

### Audit Events
Path: `audit/{eventId}.json`

Logs of autonomous actions for transparency and review.

```json
{
  "id": "audit-001",
  "timestamp": "2026-02-04T10:00:00.000Z",
  "eventType": "task_started",
  "agentId": "agent:main:worker",
  "taskId": "task-001",
  "details": {
    "role": "implementer",
    "sessionKey": "agent:main:task-001"
  }
}
```

### Recovery Strategies
Path: `recovery-strategies.json`

Global rules for how agents should recover from common failures.

```json
[
  {
    "blockerType": "requirements",
    "severity": "high",
    "strategy": "escalate",
    "timeoutMinutes": 30
  }
]
```

### Escalation Rules
Path: `escalation-rules.json` (or project-specified path)

Project-specific rules for when and how to escalate.

```json
{
  "maxBlockedTime": 7200,
  "confidenceThreshold": 40,
  "severityEscalation": {
    "critical": "immediate",
    "high": "within_30_min",
    "medium": "within_2_hours"
  }
}
```

## Recommended Agent Workflow

### Starting a Task
1. Read the task JSON from `tasks/{taskId}.json`
2. Create an initial checkpoint with status `in_progress`
3. Update task JSON with `status: "in-progress"` and `sessionKey`
4. Load specialist prompt for the assigned role

### During Execution
5. Update checkpoint as steps complete
6. Adjust confidence score based on progress and certainty
7. If blocked, write blocker JSON and update checkpoint status to `blocked`
8. If critical blocker, create escalation event

### Completing a Task
9. Write final checkpoint with status `completed`
10. Update task JSON:
    - `status: "done"`
    - `result.summary` with what was accomplished
    - `result.artifacts[]` with files created/modified
    - `confidence` with final score (0-100)
11. Clear `sessionKey` if done

### Error Handling
- Check for overrides before starting
- Log significant decisions to audit trail
- Escalate when confidence drops below project threshold
- Follow recovery strategies from `recovery-strategies.json`

## Integration with Dispatch Cron

The dispatch cron (an OpenClaw cron job) reads task state and spawns agents:
1. Scan `projects/` and `tasks/` directories
2. Filter tasks by status (`ready`) and project autonomy settings
3. Check concurrency limits (`autonomy.maxConcurrentSessions`)
4. Spawn sub-agents for available work
5. Assign sessionKey and update task status to `in-progress`

See the [full guide](docs/GUIDE.md) for dispatch prompt examples.
