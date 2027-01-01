# CCGU: Claude Chasing Greatness for Us

A workflow for Claude Code. One skill, six agents, four models, ten agents at a time.

> Status: a first version. The files are written and reviewed, but the workflow has not yet been run end to end on a real project. Trial it on one small task first.

## Four models, four jobs

```mermaid
flowchart LR
  F[Fable<br/>orchestrator] --> O[Opus<br/>planner]
  O --> S[Sonnet<br/>builders, ten at a time]
  S --> C{Checks}
  C -- next ten units --> S
  C -- no units left --> A[Audit loop]
  F --> H[Haiku<br/>collectors]
  H --> M[(Memory<br/>notes on disk)]
  M --> O
  M --> S
```

| Model | Role | Agent | Job |
|---|---|---|---|
| Fable | Orchestrator | the session | Hear the goal, pick the systems, run the loop, approve, audit |
| Opus | Planner | `planner` | Write the implementation plan and the prompt packs |
| Sonnet | Builder | `worker-build`, `worker-long` | Build every unit, with its tests |
| Haiku | Collector | `study`, `worker-small` | Fetch SDK docs, page structure and content; store notes in memory; run the checks |

## One run

```text
brief -> research (Haiku, skipped when notes are fresh)
      -> plan backend, then frontend (Opus)
      -> launch card, wait for a yes
      -> build: contracts first, then dependency waves (Sonnet, 10 at once)
      -> audit: check, review, fix by file, 3 rounds at most
      -> handoff
```

Five units of work or fewer: no run, the session does it. More than 70: two runs.

## Two variants

Both are installed side by side and share the same six agents and the same `.ccgu/` folder. Pick one per run.

| | Single-file (default) | Multi-file |
|---|---|---|
| Start it with | `Run CCGU for: ...` | `Run CCGU multi-file for: ...` |
| Skill | `ccgu`: one `SKILL.md` plus `build.js` and `audit.js` | `ccgu-multi` plus five skills it opens as needed (research, backend, frontend, prompts, audit loop) |
| Orchestrator reads | ~2,000 tokens | ~8,000 tokens, loaded system by system |
| Workflow scripts | pre-written, run by path | written by the orchestrator each run, from `docs/workflow-script-multi.md` |
| Build | contracts, then dependency waves, ten agents at once | contracts, then fixed rounds of ten |
| Audit fixes | one fixer per file | one fixer per finding |
| Best for | everyday runs: fewer tokens, faster | reading, teaching and changing one system at a time; the 16 prompt templates written out in full |

`CLAUDE.md` sends "run CCGU" and any fan-out of more than five agents to the single-file skill. The multi-file skills only load when asked for by name.

## Where everything lives

```text
CLAUDE.md                              read every session; points to the ccgu skill
.claude/
  skills/
    ccgu/SKILL.md                      single-file: every orchestrator instruction. Start here.
    ccgu/build.js                      single-file build script: contracts, then dependency waves
    ccgu/audit.js                      single-file audit script: check, review, fix, three rounds at most
    ccgu-multi/SKILL.md                multi-file: the orchestrator
    ccgu-multi-system-1-research/      multi-file: System 1, research
    ccgu-multi-system-2-backend/       multi-file: System 2, backend
    ccgu-multi-system-3-frontend/      multi-file: System 3, frontend
    ccgu-multi-prompts/                multi-file: the prompt frame and 16 templates
    ccgu-multi-audit-loop/             multi-file: check, audit, fix, repeat
  agents/                              study, planner, worker-build, worker-long, worker-small, auditor
                                       (each carries its model and its own rules)
  settings.json                        ten agents at a time
.ccgu/
  sources.md                           the SDKs, libraries and sites you study
  memory/                              notes, kept between runs
  packs/_template.md                   the prompt pack template
docs/                                  setup, and the multi-file workflow script shape
artifacts/                             the explainer deck and the skill library as pages
third_party/ecc/                       twelve files copied from ECC (MIT)
```

Every skill and agent is a plain Markdown file. Open it, copy it, change it.

## Use it in your repo

1. Copy `CLAUDE.md` (or paste its content into yours), `.claude/` and `.ccgu/` into your repo. If you already have a `.claude/settings.json`, merge the two settings by hand.
2. Fill in `.ccgu/sources.md`. Lines in `[brackets]` are placeholders.
3. Open Claude Code on your top model and type:

```text
Run CCGU for: <goal in one sentence>.
Done when: <3 to 5 checks>.
```

Nothing is built until you approve the launch card. Full details are in `docs/setup.md`.

## See it explained

- `artifacts/deck/index.html` is the 18-slide explainer as one page.
- `artifacts/skill-library/index.html` is the skill library. It loads `skills.json` from the same folder, so open it through a web server or GitHub Pages, not straight from disk.

Both pages still describe the earlier six-skill layout and need regenerating from the current files.

## How 70 agents avoid merge conflicts

One file has one owner. The shared files (types, schema, API shapes) are built first, checked, and then frozen: every agent reads them and nobody edits them. An agent that needs a file it does not own reports `blocked` and leaves the file alone.

## About the numbers

One run of about 70 agents used about 16 million tokens: about 7 million for the initial flow (orchestrator, research, planning) and about 9 million for build and audit. These are the author's figures from one run.

The model weights in the deck (Haiku 1, Sonnet 20, Opus 40, Fable 80) are list-price ratios from Anthropic's pricing page in November 2026, before caching. With the build on Sonnet, that run weighs at most 9.25 million Fable tokens, against 16 million if Fable had done all of it.

## Credit

The files under `third_party/ecc/` are from [ECC](https://github.com/affaan-m/ECC) by Affaan Mustafa, MIT licence. Everything else was written for this workflow.
-
