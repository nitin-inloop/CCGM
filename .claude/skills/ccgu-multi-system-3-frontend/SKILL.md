---
name: ccgu-multi-system-3-frontend
description: CCGU multi-file, System 3. An Opus planner plans the screens, then Sonnet builders build them ten at a time. Use only inside a ccgu-multi run.
---

# System 3 · Frontend

Plan the structure on Opus. Build the screens on Sonnet. Ten at a time.

## 1. Plan

Launch one `planner` with prompt P2 from `ccgu-multi-prompts`. If System 2 is open, launch it only after the backend planner has returned: it plans against the API shapes that planner wrote. It reads the brief, `.ccgu/memory/index.md`, the library and site notes, the API shapes in `.ccgu/contracts.md` and the frontend code, and writes `.ccgu/plan/frontend.md` with these sections:

| Section | What it holds |
|---|---|
| Design system | The one this repo already has, with paths. Or "to be written" |
| Structure | Every screen, its sections top to bottom, and the components each section needs |
| States | Empty, loading, error and success, for every screen |
| Patterns | What to use from the notes, and on which screen |
| Contracts | Tokens, the layout shell, shared components. Added to `.ccgu/contracts.md` as a new section "Frontend". The "Backend" section is not edited |
| Units | One line each: id, title, files it owns, done-check, what it depends on |
| Commands | A round check (build, type check, lint) and a final check (all of those plus the full test suite). Added to `.ccgu/commands.md` as a new section "Frontend". The "Backend" section is not edited |

It then writes one pack per group of 2 to 5 related units into `.ccgu/packs/`, named `f01-<topic>.md`, `f02-<topic>.md` and so on.

## 2. Design system, for an advanced site only

When the brief asks for a new visual identity, a marketing site or custom motion, do this yourself on the top model before any screen is built: turn the plan's structure into one file, `.ccgu/design.md`, holding the colour roles, type scale, spacing, components and motion. Add it to `.ccgu/contracts.md`.

For ordinary screens inside an existing product, skip this step. The repo's own design system is the contract.

## 3. Build

Run the loop from the `ccgu-multi` skill over the frontend units.

- **Round 1 is the shared pieces:** tokens, the layout shell, shared components. When it is green, they are frozen.
- **Then the screens, ten at a time,** with `worker-build`.
- A screen reads data only through the frozen API shapes. It never calls a route the backend plan does not list.

## Rules

- The design system wins. No builder invents a colour, a type size or a spacing value.
- Patterns, not brands. Nothing is copied from a reference site.
- Every screen ships with all four states.
- A component that exists is reused. A second version of the same component is a finding in the audit.
