# The Orchestration Layer: Why I Stopped Building Apps and Started Building an Arsenal

I originally built an agent orchestration system because I wanted to ship code while I slept. But the real breakthrough wasn't the automation, but the realization that this system fundamentally changed the shape of every project I touch.

The old flow: CLI/API → refactor → UI → "Dear God, why won't Claude do what I ask?"

The new flow: CLI/API → custom agents and skills → arbitrary request on Discord (or orchestration dashboard).

Useful things now get pumped out in hours instead of days because the "make this easy for humans to use" layer vanishes.

## The Human Interface Tax

There's a recurring wall every developer hits when working with AI: the refactor nightmare.

When you're building a CLI or a raw API, agents are god-tier. The feedback loop is instant, you tell the agent to change the output format, it happens, and it works. But the moment you start building a UI around it like adding buttons, form validation, responsive layouts, the AI's performance plateaus or degrades.

The AI starts seeing your UI code as gospel. It gets bogged down in the complexity of the interface you built *for yourself*, not for the logic.

**AI agents don't need buttons.** By building for an orchestration layer instead of a human screen, you keep the AI in that high-velocity lane. You provide the skills (the APIs), and the orchestrator handles the execution. You stop fighting the UI and start scaling the capability.

## The Epiphany: Projects Are Just Skills

Tonight, the real click happened. I was setting up a new infrastructure node on a remote VM to handle a specialized project. My first instinct was to install a second orchestrator on that box so it could talk to the local services.

Then I realized: **I don't need a new orchestrator. I just need a new skill.**

The orchestrator I already have can hit those APIs. It can SSH into the box. It doesn't need to live *on* the infrastructure to drive it. Suddenly, this project stopped being "a standalone app I'm building" and became "a tool in my agent arsenal."

My infrastructure APIs, my processing pipelines, my databases, they're all just skills now. The orchestrator is the universal control plane, and every project I build from now on slots into it automatically.

## The Shift: Build for Agents, Not for Screens

Once you have a control plane, your thinking flips. You stop asking "how will a user interact with this?" and start asking "what API endpoints does an agent need to drive this?"

No frontend. No form validation. No "make the button bigger" feedback loops. Because it's a skill, any agent in any project can call it.

The arsenal grows with every project instead of every project being an island. The orchestrator itself is a simple state machine:

- A **cron job** that fires every 5 minutes
- A **folder of JSON** task files (the state store)
- **Role-specific prompts** for specialist agents

## How It Actually Works

### Projects

A project is a JSON file with metadata and concurrency limits:

```json
{
  "id": "my-project",
  "name": "My Project",
  "workspacePath": "~/projects/my-project",
  "autonomy": {
    "enabled": true,
    "maxConcurrentSessions": 2
  }
}
```

The concurrency cap prevents your API limits from getting nuked and keeps compute costs from spiraling if an agent goes on a productivity bender.

### Tasks

Each task is a JSON file with everything an agent needs:

```json
{
  "id": "task-implement-validator",
  "projectId": "my-project",
  "title": "Implement data validation module",
  "status": "ready",
  "priority": 2,
  "assignedRole": "implementer",
  "complexity": "M",
  "acceptance": "All edge cases handled, tests passing, works with existing pipeline"
}
```

Status flows: `backlog` → `ready` → `in-progress` → `review` → `done`. If review finds issues, it goes back to `ready` with feedback. The JSON file IS the source of truth so if you want to pause a task, just change its status. The next dispatch cycle obeys the new state.

### Roles

Each role gets a specialized system prompt stored in `prompts/specialists.json`. Here's the structure:

```json
[
  {
    "key": "planner",
    "role": "planner",
    "model": "anthropic/claude-sonnet-4-5",
    "prompt": "You are a project planning specialist. Break down objectives into discrete tasks with acceptance criteria, priorities, and dependencies..."
  },
  {
    "key": "implementer",
    "role": "implementer",
    "model": "anthropic/claude-sonnet-4-5",
    "prompt": "You are a software implementation specialist. Read the task spec, write production code, run tests, update the checkpoint when done..."
  },
  {
    "key": "reviewer",
    "role": "reviewer",
    "model": "anthropic/claude-sonnet-4-5",
    "prompt": "You are a code reviewer. Verify acceptance criteria, check for bugs and security issues. If you find problems, send it back with specific fixes..."
  }
]
```

The key insight: narrow, role-specific prompts beat one massive do-everything prompt. The implementer doesn't grade its own homework, the reviewer does. That split creates healthy friction.

### The Dispatch Loop

Every 5 minutes, the orchestrator fires an isolated agent session. Not a script, but an actual LLM session with one job: read the board and dispatch work.

**Phase 1: Self-heal.** Look for ghosts. If a task is `in-progress` but its agent session died (crash, timeout, server reboot), reset it to `ready`. This makes the system resilient, so if the power blinks, work doesn't stop forever; it just pauses until the next tick.

**Phase 2: Check concurrency.** Read `maxConcurrentSessions` from each project. If a project is at capacity, skip it.

**Phase 3: Dispatch.** Find the highest priority `ready` task. Write `status: "in-progress"` to the file. Spawn a sub-agent with the role prompt + task spec + project context. The sub-agent gets the project's `workspacePath`, its `BRAIN.md` (architecture docs), and access to all configured skills.

**Phase 4: Exit.** The dispatcher doesn't watch the work. It logs what it dispatched and terminates. The sub-agent does the heavy lifting. Next cycle handles the results.

Because the dispatcher is stateless it just reads and writes JSON and the system is remarkably robust. No complex database to get out of sync with your files.

## Proof: What Happened Overnight

I went to sleep. Left the orchestrator running on a feature build.

**Planned:** A planner agent broke down a high-level feature into 8 implementation tasks with priorities, dependencies, and acceptance criteria.

**Implemented:** DOM distiller, action executor, agent cortex, multi-objective parser, job handler, database migrations, CRUD module and all built by implementer agents.

**Reviewed:** Every task went through the reviewer. It caught an `nth-child` selector bug that would silently fail on mixed sibling elements, and a form data persistence leak where credentials could bleed between submissions. Both got sent back with specific fixes, fixed, and re-reviewed.

**Total time:** ~3 hours. **Human input:** Zero. **Model:** Claude Sonnet for all sub-agents.

Not perfect and still has edge cases to clean up, but functionally complete and actually working. 8 tasks, planned, built, reviewed, bugs caught and fixed. While I slept.

## The Compounding Effect

Here's the part that matters more than the overnight demo.

I have an infrastructure project with a REST API. Before the orchestrator, that was a standalone app. Now it's a skill where any agent can create jobs, monitor queues, check results, scale resources.

I didn't rewrite the project. I described its API endpoints in a skill file. Now the orchestrator can dispatch "process these 500 items and validate the output" as a task, and an ops agent drives the whole pipeline.

**Every project with an API becomes a weapon in the arsenal:**

- Infrastructure API → skill. Agents provision and tear down resources based on workload.
- Database with query endpoints → skill. Agents run quality checks and generate reports.
- SSH access to a server → skill. Agents deploy, restart services, check logs.

Each new project adds to what agents can do. The tools compound.

## What Actually Works (And What Doesn't)

**Works great:**
- Bounded, well-defined tasks with clear acceptance criteria
- Workflows where each step is mostly independent
- Repetitive work that follows a pattern
- Situations where 80% done in 3 hours beats 100% done in 3 days

**Still rough:**
- Tasks requiring deep cross-file understanding (agents lose context in large codebases)
- Highly interdependent work where step N needs nuanced judgment from step N-1
- Anything requiring human taste or subjective decisions
- Debugging when things go sideways (agent logs are... verbose)

**The honest truth:** This isn't AGI. It's a really good junior dev who never sleeps, follows instructions exactly, and doesn't mind repetitive work. Sometimes it misses stuff. But it's **way faster** than doing it yourself, and it works while you're in bed.

## How to Build Your Own

**1. Install OpenClaw**

```bash
npm install -g openclaw
openclaw setup
```

Docs at [openclaw.ai](https://openclaw.ai) / [github.com/openclaw/openclaw](https://github.com/openclaw/openclaw)

**2. Set up your workspace**

```
~/.openclaw/workspace/
  projects/my-project.json
  tasks/task-001.json
  roles/roles.json
  prompts/specialists.json
```

Projects, tasks, and roles are all just JSON files. No database, no migrations, no setup.

**3. Write role prompts**

Keep them focused. One clear job per role. Include what the agent should do when it's done like update the task status, write a checkpoint, log results.

**4. Set up a dispatch cron**

In OpenClaw, this is a cron job with `sessionTarget: "isolated"` and a prompt that reads the board and spawns sub-agents via `sessions_spawn`. No external scripts needed, the dispatch logic lives entirely in the prompt.

**5. Add skills for your domain**

Each skill is a `SKILL.md` with instructions plus optional scripts. The agent reads the skill when a matching task comes up. Whatever APIs your agents need, just wrap them as skills.

**6. Start small**

One project. 3-5 tasks. Get the loop working before you scale up. You'll learn more from watching 5 tasks flow through than from planning 50.

## How This Changes What You Build

Before the orchestrator, every project was an island. A CLI here, an API there, maybe a dashboard if I was feeling ambitious. Each one useful on its own, but nothing connecting them.

Now every project I start, I'm asking: what's the API surface? What would an agent need to drive this? A clean API with a skill wrapper means this tool joins the arsenal permanently.

Before: Build the thing → build UI for humans → build adapters for AI → hope it works

After: Build the thing → wrap it as a skill → it's orchestratable forever

It's not magic. It's just clear task definitions, role-specific prompts, tools that actually work, and a dispatch loop that never stops.

But the combination is weirdly powerful. And it compounds with every project you build.

## Bonus: The Fancy Stuff

The orchestrator is the core loop, but there's infrastructure around it that makes agents actually *good* at their jobs.

### Local Semantic Memory (ChromaDB + Ollama)

Every agent gets long-term memory via ChromaDB running locally, with embeddings generated by Ollama (`nomic-embed-text`). No cloud APIs, no tokens leaving the machine.

**847 indexed chunks**: workspace files, codebase documentation, session transcripts. Every turn, the system auto-recalls the 3 most relevant chunks based on what the agent is currently doing. The agent doesn't have to search.. context just appears.

```json
{
  "chromaUrl": "http://localhost:8100",
  "ollamaUrl": "http://localhost:11434",
  "embeddingModel": "nomic-embed-text",
  "autoRecall": true,
  "autoRecallResults": 3
}
```

This means an implementer agent working on the extraction pipeline automatically gets the relevant architecture docs, past decisions, and code patterns injected into its context. It doesn't start from zero.

### Project-Scoped Context

Each project gets its own memory directory with a `BRAIN.md` that includes architecture decisions, code index, patterns, known gotchas. ChromaDB documents are tagged with `projectId` metadata, so when an agent searches for context, it gets results scoped to the project it's working on. No bleed between projects.

The dispatch prompt tells agents: "Read `BRAIN.md` first. When searching memory, pass `projectId` to scope results." Simple file organization + prompt engineering, no code changes needed.

### Multi-Agent Architecture

Each role is a separate agent with its own identity and workspace:

```json
[
  { "id": "main",        "identity": { "name": "LeVar Burton", "emoji": "📚" } },
  { "id": "planner",     "identity": { "name": "Planner",      "emoji": "🗺️" }, "model": "sonnet" },
  { "id": "implementer", "identity": { "name": "Builder",       "emoji": "🔨" }, "model": "sonnet" },
  { "id": "reviewer",    "identity": { "name": "Reviewer",      "emoji": "🔍" }, "model": "sonnet" }
]
```

The main agent runs on Opus (the smart one). Sub-agents run on Sonnet (cheaper, still capable). Each has its own workspace so they can have separate `AGENTS.md` instructions, tool configurations, and behavioral rules. The main agent orchestrates; the workers execute.

### Built-in Memory System

Agents maintain continuity across sessions through layered memory:

- **Daily notes** (`memory/YYYY-MM-DD.md`): raw logs of what happened each day
- **Long-term memory** (`MEMORY.md`): curated insights, decisions, lessons learned
- **Heartbeat state**: tracks what's been checked recently so agents don't repeat work

During heartbeat polls (periodic check-ins), the main agent reviews recent daily files and distills significant events into long-term memory. Like a human reviewing their journal and updating their mental model.

### Self-Healing Dispatch

The dispatch loop doesn't just assign work, it cleans up after failures. Every cycle, it checks for "zombie" tasks: marked `in-progress` but with no active agent session (crashed, timed out, killed by a server reboot). Those get automatically reset to `ready` so the next cycle can re-dispatch them.

No human intervention needed. The system is resilient by default.

### Discord as a Control Surface

The whole system is accessible from Discord. Ask a question, assign a task, check on progress and all from your phone. The main agent lives in Discord alongside humans, participates in group chats, and can be directed to kick off orchestrated work on demand.

You don't need a dashboard to use this. You just need a chat window.

---

*Full orchestrator skeleton coming soon as an open source repo. If you want to see the actual dispatch logic, task schemas, and role prompts — follow along. In the meantime: [OpenClaw](https://openclaw.ai) / [Discord](https://discord.com/invite/clawd) / [GitHub](https://github.com/openclaw/openclaw).*
