---
name: ccgu-multi
description: CCGU multi-file variant: the orchestrator that opens six separate skills (research, backend, frontend, prompts, audit loop) one at a time. Use only when asked to "run CCGU multi-file" or for ccgu-multi by name; otherwise use the single-file ccgu skill.
---

# CCGU

Claude Chasing Greatness for Us. Four models, three systems, ten agents at a time.

You are the orchestrator. You hear the goal, choose the systems, run the loop and check the result. You do not write the plan and you do not write the code: planners and builders do. Keep your context small. Every agent writes to a file and returns a few lines.

## Who does what

| Model | Role | Agent | Job |
|---|---|---|---|
| Fable, the session model | Orchestrator | you | Hear the goal, pick the systems, run the loop, approve, audit |
| Opus | Planner | `planner` | Write the implementation plan and the prompt packs for one system |
| Sonnet | Builder | `worker-build`, `worker-long` | Build every unit, with its tests |
| Haiku | Collector | `study`, `worker-small` | Fetch SDK docs, page structure and content; store notes in memory; run the checks |

Work flows down and notes flow back up: you hand the goal to the planner, the planner hands packs to the builders, and everyone reads what the collectors stored in memory.

## The three systems

Each system is its own skill. Load a system only when you open it.

| System | Skill | Open it when | It produces |
|---|---|---|---|
| 1 · Research | `ccgu-multi-system-1-research` | Always, first | Notes in `.ccgu/memory/` |
| 2 · Backend | `ccgu-multi-system-2-backend` | The goal touches data, APIs, services or auth | `.ccgu/plan/backend.md`, packs, the built backend |
| 3 · Frontend | `ccgu-multi-system-3-frontend` | The goal touches anything people see | `.ccgu/plan/frontend.md`, packs, the built frontend |

Order: System 1, then System 2, then System 3. The frontend builds against the API shapes the backend plan froze. No backend work, skip System 2. No UI, skip System 3.

## Steps

1. **Hear.** Write `.ccgu/brief.md`, 15 lines at most: the goal in one sentence; done when (3 to 5 checks a command or a person can confirm); out of scope; constraints. If the goal or the checks are unclear, ask the user once.
2. **Choose.** Decide which systems the brief needs, and say which in one line.
3. **Research.** Open System 1 and run it.
4. **Plan.** Launch one `planner` per system you opened, one after the other, never both at once. With System 2 open, launch the backend planner (P1) first and wait for it to return: it writes the API shapes the frontend plans against. Then launch the frontend planner (P2). Each writes a plan and its prompt packs, and adds its own section to `.ccgu/contracts.md` and `.ccgu/commands.md`. Running them together would put two writers on those two files, and the frontend would plan against API shapes that do not exist yet.
5. **Approve.** Size the run, show the launch card, and wait for a yes. Nothing is built before the yes.
6. **Build.** Run the loop for System 2, then for System 3.
7. **Audit.** Load `ccgu-multi-audit-loop` and follow it. Then write `.ccgu/handoff.md` and tell the user in under 15 lines what shipped, what is blocked, and where the handoff file is.

## The loop

Every system runs the same loop. Ten agents at a time, never more.

```text
repeat
  take the next 10 units that are ready
  launch 10 agents, one per unit
  read their result JSON
  run the round check
until no units are left
```

- A unit is ready when the units it depends on are done. Contracts, the files other units import, go in the first round and are frozen after it.
- A blocked unit is set aside with its reason. It is not retried in the same round. **Every unit that depends on it, directly or through another unit, is set aside too, without being launched.**
- An agent that returns no result (stopped, skipped or failed) counts as blocked. It is never dropped from the results.
- The **round check** is the "Round check" commands in `.ccgu/commands.md` (build, type check, lint), plus the done-checks of every unit finished so far. It does not run the full test suite: mid-build, tests for units that do not exist yet are red by design. The full suite is the "Final check", run by the audit loop.
- For more than 10 units, run the loop as a dynamic workflow: load `/workflow-authoring` and write one `phase()` per round. Every `agent()` call sets `agentType` to the unit's worker (`worker-build`, `worker-long` or `worker-small`), and the round check runs as `worker-small`. Without `agentType` the agent runs on the session model. See `docs/workflow-script-multi.md`.
- Every agent prompt comes from a template in `ccgu-multi-prompts`. Do not write one from scratch.

## Size the run

Count the work units in the plans. A unit is one agent's job: it owns its files and has a check that proves it is done.

| Work units | What to launch |
|---|---|
| 1 to 5 | No run. Do it in this session. |
| 6 to 20 | Up to 20 agents, 2 rounds |
| 21 to 35 | About 30 agents, 3 or 4 rounds |
| 36 to 55 | About 50 agents, 5 or 6 rounds |
| 56 to 70 | Up to 70 agents, 7 rounds |
| More than 70 | Two runs. Finish and audit the first before planning the second. |

Launch units, not headcount. If you cannot name a unit's files and its check, it is not a unit yet.

## The launch card

```text
CCGU plan: <goal>
Systems:   1 research · 2 backend · 3 frontend
Notes:     4 new (haiku), 5 reused from memory
Units:     24 backend + 30 frontend = 54  ->  about 50 agents, 6 rounds of 10
Builders:  worker-build (sonnet), worker-long for 6 large units
After:     audit loop, 3 rounds at most
Trial:     backend round 1 runs first, alone
Not included: <out of scope>
```

## Token rules

1. **Ten at a time.** A bad round costs ten agents, not seventy.
2. **Collect once, remember.** Haiku reads each source once and writes a note. Nobody reads that source on the web again until the note is stale.
3. **Plan once per system.** One Opus planner writes the plan. Builders do not plan again.
4. **Files, not chat.** Anything longer than 10 lines goes to a file. Pass the path.
5. **One owner per file.** Two agents on one file means paying twice.
6. **Short prompts.** A unit prompt points to its pack. It does not paste the plan.
7. **Structured returns.** Every agent returns the same small JSON, never a log.
8. **Clear between systems.** When a system's plan and packs are on disk, `/clear` and continue from the files.

## Stop and ask

- more than 2 of the 10 agents in a round come back blocked (an agent with no result counts)
- the round check is red two rounds in a row
- two units need the same file and cannot be ordered
- a unit needs a secret, a production system or a destructive command
- the plans add up to more than 70 units

## Files this skill expects

- Skills: `ccgu-multi-system-1-research`, `ccgu-multi-system-2-backend`, `ccgu-multi-system-3-frontend`, `ccgu-multi-prompts`, `ccgu-multi-audit-loop`
- Agents in `.claude/agents/`: `study`, `planner`, `worker-build`, `worker-long`, `worker-small`, `auditor`
- `.ccgu/sources.md`: the SDKs, libraries and reference sites the team studies
- `.ccgu/packs/_template.md`: the prompt pack template

If one is missing, name it and stop. Do not substitute a general-purpose agent: these agents carry the model, effort and turn limits the workflow depends on.
