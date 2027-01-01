---
name: ccgu-multi-system-1-research
description: CCGU multi-file, System 1. Haiku study agents collect SDK docs, reference-site structure and answers to open questions into .ccgu/memory. Use only inside a ccgu-multi run.
---

# System 1 · Research

Collect once. Remember. Nobody downstream goes back to the web.

**Who works here:** `study` agents, on Haiku. You only launch them and read five lines from each.

## What gets collected

| Kind | For example | The note goes to |
|---|---|---|
| A backend SDK or service | the ones listed in `.ccgu/sources.md` | `.ccgu/memory/sdk/<name>.md` |
| A frontend library | a component or motion library | `.ccgu/memory/sdk/<name>.md` |
| A reference site | a site whose structure is worth learning from | `.ccgu/memory/sites/<name>.md` |
| An open question | "how do others handle offline sync?" | `.ccgu/memory/topics/<slug>.md` |

## Steps

1. Read `.ccgu/brief.md` and `.ccgu/sources.md`. List every source the brief touches, and up to 5 open questions the brief leaves.
2. Drop every source that already has a fresh note. A note is fresh for 30 days, or until the SDK's major version changes.
3. Launch one `study` agent per remaining source, ten at a time, with prompts K1, K2 and K3 from `ccgu-multi-prompts`.
4. When they have all returned, write `.ccgu/memory/index.md`: one line per note saying what it covers and when it was studied. Planners read this index first.

## Rules

- **One source per agent.** Ten sources is ten small agents, not one large one.
- **Pages go to files.** A collector saves a page to disk and pulls an outline out of it with commands. Raw HTML never enters an agent's context.
- **Patterns, not brands.** From a site, take the section order, the layout, the motion. Leave logos, names, copy and images.
- **Short notes.** 80 lines at most. A note that tries to be the docs is not a note.
- **Honest notes.** What was not read is listed under "Not covered". Nothing is filled in from memory.

## Done when

Every source has a fresh note, or is listed in the index as "could not study" with the reason. Then go back to the `ccgu-multi` skill, step 4.
