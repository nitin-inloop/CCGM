---
name: ccgu-multi-system-2-backend
description: CCGU multi-file, System 2. An Opus planner plans the backend, then Sonnet builders build it ten at a time. Use only inside a ccgu-multi run.
---

# System 2 · Backend

Plan on Opus. Build on Sonnet. Ten at a time.

## 1. Plan

Launch one `planner` with prompt P1 from `ccgu-multi-prompts`, and wait for it to return before the frontend planner starts. It reads the brief, `.ccgu/memory/index.md`, the SDK notes and the backend code, and writes `.ccgu/plan/backend.md` with these sections:

| Section | What it holds |
|---|---|
| Data | Tables or collections, key fields, relations, migrations |
| API | Every route, with its request and response shape |
| Contracts | The files other units import: schema, shared types, API shapes. Also listed in `.ccgu/contracts.md`, section "Backend" |
| Units | One line each: id, title, files it owns, done-check, what it depends on |
| Commands | A round check (build, type check, lint) and a final check (all of those plus the full test suite). Also written to `.ccgu/commands.md`, section "Backend" |
| Risks | Units that touch auth, payments, migrations or a public API |

It then writes one pack per group of 2 to 5 related units into `.ccgu/packs/`, named `b01-<topic>.md`, `b02-<topic>.md` and so on.

## 2. Build

Run the loop from the `ccgu-multi` skill over the backend units.

- **Round 1 is the contracts.** When it is green, the contract files are frozen: no later unit edits them.
- **Then ten at a time.** `worker-build` for a normal unit, `worker-long` for a unit the plan marks as large.
- **Order by dependency.** Data before routes, routes before the things that call them.

## 3. Hand over

The backend is done when every unit is done or set aside with a reason, and the round check is green. Tell System 3 one thing: the API shapes in `.ccgu/contracts.md` are frozen and safe to build against.

## Rules

- An SDK is used the way its note says. If the note does not cover a call, the builder reports blocked. It does not guess from memory.
- Every migration can be reversed.
- No secret in code. Config comes from the environment.
- Every new route checks auth and validates its input.
- A builder that needs a contract changed reports blocked. Only you reopen a contract, and only between rounds.
