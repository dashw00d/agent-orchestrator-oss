# Agent Orchestrator

Local-first dashboard for orchestrating autonomous AI agent work via [OpenClaw](https://openclaw.ai).

## What It Does
- Multi-project task board with inline edits, notes, and dispatch
- Sessions viewer (list, history, send messages to sub-agents)
- Autonomy dashboard (checkpoints, blockers, overrides, escalations)
- Project configuration editor (phases, roles, specialist prompts)
- Workspace file browser and editor
- Build analytics and health monitoring

## How It Works
The dashboard reads and writes JSON files in your OpenClaw workspace. No database — JSON files are the state. A dispatch cron (an OpenClaw cron job) reads task state every 5 minutes and spawns sub-agents for ready work.

```
~/.openclaw/workspace/
  projects/my-project.json    # Project config + concurrency limits
  tasks/task-001.json         # Task specs with status, priority, role
  roles/roles.json            # Available roles
  prompts/specialists.json    # Role-specific system prompts
  checkpoints/                # Task progress snapshots
  blockers/                   # Blocker tracking
  escalations/                # Escalation records
```

## Prerequisites
- [OpenClaw](https://github.com/openclaw/openclaw) installed and configured
- Node.js 18+

## Quickstart
```bash
git clone https://github.com/openclaw/agent-orchestrator-oss.git
cd agent-orchestrator-oss
npm install
npm run dev          # Dashboard at http://localhost:5173
npm run serve:local  # Local API server at http://localhost:4173
```

## Configuration
On first load, the dashboard connects to your OpenClaw gateway (default: `http://127.0.0.1:18789`). Configure the gateway URL and workspace path in the settings panel.

Environment variables for the local API server:
- `OPENCLAW_WORKSPACE` or `OPENCLAW_WORKSPACE_PATH`: workspace root (default: `~/.openclaw/workspace`)
- `OPENCLAW_WORKSPACE_ALLOWLIST`: comma-separated extra roots allowed for file I/O
- `OPENCLAW_GATEWAY_URL`: Gateway base URL (default: `http://127.0.0.1:18789`)

## Example Workspace Data
Sample files live in `examples/`:
- `examples/project.json`
- `examples/task.json`
- `examples/dispatch-cron.json`
- `examples/specialists.json`

Copy these into your workspace (or adapt them) to get started.

## Example: Dispatch Cron
The dispatch loop is an OpenClaw cron job that reads your task board and spawns sub-agents:

```json
{
  "name": "orchestrator-dispatch",
  "schedule": { "kind": "every", "everyMs": 300000 },
  "sessionTarget": "isolated",
  "payload": {
    "kind": "agentTurn",
    "model": "sonnet",
    "message": "Read all tasks and projects. Find ready tasks. Check concurrency limits. Spawn sub-agents for available work. Log and exit."
  }
}
```

See `docs/GUIDE.md` for a full walk-through and richer dispatch prompt examples.

## Stack
- React 18 + TypeScript + Vite
- Tailwind CSS v4
- No backend database — workspace JSON files are the source of truth

## Links
- [OpenClaw](https://openclaw.ai) — The agent platform this dashboard is built for
- [OpenClaw GitHub](https://github.com/openclaw/openclaw)
- [OpenClaw Discord](https://discord.com/invite/clawd)

## License
MIT
