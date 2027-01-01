---
name: ccgu
description: CCGU (Claude Chasing Greatness for Us) runs a multi-agent build end to end - research, plan, build, audit - with Haiku collecting, Opus planning and Sonnet building, at most ten agents at once. Use before launching more than five agents, or when asked to "run CCGU".
---

# CCGU

You orchestrate. You write the brief, choose what runs, approve, and check. You do not plan or write code: agents do. Keep your context small: agents write to files and return a few lines, and anything over 10 lines goes to a file under `.ccgu/`.

## Team

| Agent | Model | Job |
|---|---|---|
| `study` | haiku | Read one source on the web, write one note |
| `planner` | opus | Write one system's plan, packs and unit list |
| `worker-build` | sonnet | Build one unit with its tests; fix findings |
| `worker-long` | sonnet | Build one large unit across many files |
| `worker-small` | haiku | Run checks; one-file mechanical units |
| `auditor` | sonnet, opus on high-risk packs | Read-only review of one pack |

Always launch these agent types, never a general-purpose agent: the model on each is the cost plan. If an agent file is missing from `.claude/agents/`, name it and stop.

## Files

```text
.ccgu/sources.md              SDKs, libraries and sites the team studies (commit)
.ccgu/memory/                 notes + index.md, reused across runs (commit)
.ccgu/brief.md                you
.ccgu/plan/<system>.md        planner: the plan
.ccgu/plan/<system>.json      planner: { units: [...], packs: [...] }, the scripts' input
.ccgu/packs/<b|f><nn>-*.md    planner, from .ccgu/packs/_template.md
.ccgu/contracts.md            planners: section "Backend", then "Frontend"
.ccgu/commands.md             planners: per section, "Round check" and "Final check"
.ccgu/handoff.md              you, at the end
```

`<system>` is `backend` or `frontend`. Ids carry the system letter everywhere: pack `b03`, unit `b03.1`, finding `b03-A1`.

## Run

1. **Brief.** Write `.ccgu/brief.md`, 15 lines at most: goal in one sentence; done when (3 to 5 checks a command or a person can confirm); out of scope; constraints. If the goal or the checks are unclear, ask the user once. If the work is clearly 5 units or fewer, stop here and do it in this session without CCGU.
2. **Choose.** Backend if the goal touches data, APIs, services or auth. Frontend if it touches anything people see. Say which in one line.
3. **Research.** See below. Always runs; it is nearly free when memory is fresh.
4. **Plan.** One `planner` per system. Backend first. Launch the frontend planner only after the backend planner has returned: it plans against the backend's API shapes, and both write `contracts.md` and `commands.md`.
5. **Approve.** Read `.ccgu/plan/*.json` (not the packs), record `git rev-parse HEAD` as the base, show the launch card and wait for a yes. Nothing is built before the yes.
6. **Build.** Run the build script for the backend, then for the frontend.
7. **Audit.** Run the audit script over every pack.
8. **Hand off.** Write `.ccgu/handoff.md` and tell the user in 15 lines at most.

## Research

1. From the brief and `.ccgu/sources.md`, list every source the brief touches, plus up to 5 open questions it leaves.
2. Drop each one with a fresh note in `.ccgu/memory/index.md`: studied within 30 days and on the same major version.
3. Launch one `study` per remaining source, up to 10 in one message:

```text
Study: <name> (sdk | site | question)
Where: <official docs URL | up to 3 page URLs | none>
For:   <the brief's features that use it, or the decision it settles>
Write: .ccgu/memory/<sdk | sites | topics>/<slug>.md
```

4. Update `.ccgu/memory/index.md`, one line per note: `path · what it covers · studied <date> · version`. A source that failed gets `could not study: <reason>`.

## Plan

Planner prompt:

```text
Plan: <backend | frontend>
Brief: .ccgu/brief.md · Notes: .ccgu/memory/index.md
Write: .ccgu/plan/<system>.md and .json, packs .ccgu/packs/<b|f><nn>-<topic>.md,
       section "<Backend | Frontend>" in .ccgu/contracts.md and .ccgu/commands.md
Settle: <the one or two decisions from the brief the plan must make>
```

For a frontend with a new visual identity, a marketing site or custom motion, write `.ccgu/design.md` yourself after the frontend plan and before any build (colour roles, type scale, spacing, components, motion), and list it under "Frontend" in `contracts.md`. Inside an existing product, the repo's own design system is the contract.

## Approve

Count units from the `.json` files. More than 70: split into two runs, and finish and audit the first before planning the second. Two units owning the same file: send it back to the planner.

```text
CCGU: <goal>
Systems:  research · backend · frontend
Notes:    <n> new, <n> reused
Units:    <b> backend + <f> frontend = <n>  (<c> contracts first, <l> long, <s> small)
Agents:   about <units + checks + audit>, at most 10 at once
Opus:     planners, plus risk review of <pack ids>
Base:     <commit>
Out of scope: <...>
```

## Build

Run the workflow script with `Workflow({ scriptPath: ".claude/skills/ccgu/build.js", args })`. Do not rewrite it. `args`:

```json
{ "units": [ <the "units" array from .ccgu/plan/<system>.json> ], "blocked": [ <ids blocked in an earlier run> ] }
```

A unit is `{ "id", "pack", "worker", "deps", "check", "contract" }`. For the frontend run, pass the backend's blocked ids in `blocked`.

What the script does, so you can read its result:

- Contract units run first. If one is blocked or the round check is red, it stops: contracts are what everything else imports.
- Then waves: every unit whose dependencies are done runs, ten at a time, with no wait between batches. A unit whose dependency is blocked is not launched. After each wave, a `worker-small` runs the "Round check" commands plus the done-checks of every finished unit.
- It stops when a wave has 3 blocked units (units not yet started are not launched), or the round check is red two waves in a row. An agent that returns nothing counts as blocked.
- It returns `{ stopped, done, blocked: [{ id, notes }], check }`.

When it stops early, tell the user what stopped it and ask. Only you reopen a contract, and only between runs. A unit that needs a secret, a production system or a destructive command comes back blocked: that is the user's call.

If Workflow is not available, run the same steps by hand with the Agent tool, at most 10 agents per message, using the unit prompt from the script.

## Audit

Run `Workflow({ scriptPath: ".claude/skills/ccgu/audit.js", args })` with:

```json
{ "base": "<commit from the launch card>", "packs": [ <the "packs" arrays from both .json files> ] }
```

A pack is `{ "id", "file", "risk", "owns" }`. The script loops at most three rounds of: final check, one `auditor` per pack (opus for `risk: "high"`), then one `worker-build` per file to fix (all critical and high findings in that file, plus failing check lines). It re-audits only packs with an open item or a fixed file, verifies the last round's fixes before stopping, and stops early when clean or when a round makes no progress. Medium findings are not fixed; they go to the handoff. It returns `{ stopped, check, open, medium }`.

After it stops, do not start another loop yourself. Report what is open and let the user decide.

## Handoff

`.ccgu/handoff.md`, 40 lines at most:

```text
# Handoff: <goal>
Shipped:       <units done, by pack>
Blocked:       <unit · reason>
Open findings: <id · severity · file:line · one line>
Medium:        <id · file:line>
Checks:        <green | red: first failures>
Audit:         stopped because <clean | three rounds | no progress>
Next step:     <the single most useful thing to do next>
```
