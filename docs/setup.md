# Setup, once per repo

Everything below is in the GitHub repo: https://github.com/fde2-Nitin/CCGU-Workflow

Five minutes. After this, anyone on the team types one sentence and the session follows the same workflow.

## 1. Put the files in place

```text
your-repo/
├── CLAUDE.md                                  <- the rule: "for multi-agent work, load ccgu"
├── .claude/
│   ├── skills/
│   │   ├── ccgu/                              <- single-file variant (default)
│   │   │   ├── SKILL.md                       <- every orchestrator instruction. Start here.
│   │   │   ├── build.js                       <- build script the skill runs
│   │   │   └── audit.js                       <- audit script the skill runs
│   │   └── ccgu-multi*/                       <- multi-file variant: six skills
│   │                                             (orchestrator, 3 systems, prompts, audit loop)
│   ├── agents/
│   │   ├── study.md                           <- Haiku: collects, stores notes
│   │   ├── planner.md                         <- Opus: writes the plan and packs
│   │   ├── worker-build.md                    <- Sonnet: builds a unit
│   │   ├── worker-long.md                     <- Sonnet: builds a large unit
│   │   ├── worker-small.md                    <- Haiku: runs checks, one-file edits
│   │   └── auditor.md                         <- Sonnet: read-only audit
│   └── settings.json                          <- ten agents at a time
└── .ccgu/
    ├── sources.md                             <- the SDKs, libraries and sites you study
    ├── memory/                                <- notes, kept between runs
    └── packs/_template.md                     <- the prompt pack template
```

How it connects: `CLAUDE.md` (three lines) is read at the start of every session and points to the `ccgu` skill. The skill is loaded only when a run starts, so it costs nothing until then. It launches the agents in `.claude/agents/` and runs `build.js` and `audit.js` as workflow scripts. Each agent file carries its own model and rules, so agents never load the skill.

The multi-file variant uses the same agents and `.ccgu/` folder. It loads only when asked for ("Run CCGU multi-file for: ..."), opens its system skills one at a time, and writes its workflow scripts each run from `docs/workflow-script-multi.md`. To ship only one variant, copy only its skill folders.

Commit `.claude/`, `.ccgu/sources.md` and `.ccgu/memory/` so the whole team gets them. Ignore the rest of `.ccgu/` unless you want plans and handoffs in history.

Fill in `.ccgu/sources.md` before the first run: your backend SDKs, your frontend libraries, the sites you learn from.

## 2. Add two settings

In `.claude/settings.json`:

```json
{
  "workflowSizeGuideline": "large",
  "env": {
    "CLAUDE_CODE_WORKFLOW_MAX_CONCURRENT_AGENTS": "10"
  }
}
```

- `CLAUDE_CODE_WORKFLOW_MAX_CONCURRENT_AGENTS` is how many workflow agents may work at the same moment. The default is 16. Setting it to 10 enforces "ten at a time" even if a script forgets. It needs Claude Code v2.1.269 or later.
- `workflowSizeGuideline` tells Claude how many agents to aim for in a whole workflow. The default is `medium` (fewer than 10 agents), or `small` on a Pro plan. `large` aims for fewer than 50; the launch card's exact count overrides it.

Dynamic workflows must be on. They are available on paid plans; on Pro, turn on the Dynamic workflows row in `/config`.

The Haiku agents use `omitClaudeMd`, which needs v2.1.271 or later. Older versions ignore the field and load CLAUDE.md as usual.

## 3. Start a run

Open Claude Code on your top model and type:

```text
Run CCGU for: <goal in one sentence>.
Done when: <3 to 5 checks>.
```

For the multi-file variant, type `Run CCGU multi-file for: ...` instead.

The session writes the brief, collects what it has no fresh note for, plans each system, shows you the launch card, and waits. Nothing is built until you say yes.

## 4. Watch and stop

| You want to | Do this |
|---|---|
| See every wave and agent | `/workflows` |
| Pause or resume the run | `p` in the `/workflows` view |
| Stop one agent, or the whole run | `x` |
| Restart a stuck agent | `r` |
| See what the run used | `/usage` |
| See what fills your context | `/context` |

## What the settings do not do

They do not cap total spend. A size guideline is advice to Claude, not a limit. The limit is the launch card: read the agent count before you approve it.
