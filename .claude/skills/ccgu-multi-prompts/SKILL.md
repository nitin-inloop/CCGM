---
name: ccgu-multi-prompts
description: CCGU multi-file: the prompt frame and the 16 templates ccgu-multi launches every agent with. Use only inside a ccgu-multi run.
---

# CCGU prompts

Never write an agent prompt from scratch. Pick a template, fill its slots from the plan, launch.

## The frame

Every prompt answers the same seven lines. They do not all sit in the same place.

| Line | What it says | Where it lives |
|---|---|---|
| Role | Who the agent is for this job | Agent file |
| Read | The files to read first, as paths | Pack, under Context |
| Own | The only files it may edit | Unit |
| Do | The change, in 1 to 3 sentences | Unit |
| Done when | The command that proves it | Unit |
| Return | The result JSON, nothing else | Agent file |
| Stop if | When to report blocked instead of guessing | Agent file |

What never changes (Role, Return, Stop if) sits in the agent file. Every agent of that type starts from identical text, so that part can be read from a shared prompt cache. What a group of units shares (Read) sits once in the pack. A unit prompt carries only what is new: a pointer to the pack and three lines.

## Rules for filling a template

- **Paths, not pasted text.** Name the file and the section. Do not copy its content into the prompt.
- **One owner per file.** If two units need the same file, merge the units or order them.
- **Do is 1 to 3 sentences.** If it needs more, the unit is too big: split it.
- **Done when is a command**, or one file a reviewer can open and confirm.
- **Say the behaviour, not the quality.** "Returns 400 for an empty email", not "robust validation".
- **Leave out** the plan, the notes' content, other units' prompts and the chat so far.
- **12 lines at most** for a unit prompt.

## The prompt set

Sixteen templates cover every agent in a run. Slots are in `<angle brackets>`.

### Collect: K1 to K3

System 1. One agent per source, ten at a time, before any planning. All three run as `study`, on haiku.

**K1 · Study an SDK or a library**

```text
Study: <name> (SDK)
Docs:  <official docs URL from .ccgu/sources.md>
For:   <the features from the brief that will use it>
Write: .ccgu/memory/sdk/<name>.md
```

**K2 · Study a reference site**

```text
Study: <site> (site)
Pages: <up to 3 URLs>
For:   <what we want to learn: section order, layout, motion, a component>
Write: .ccgu/memory/sites/<name>.md
```

**K3 · Study an open question**

```text
Study: <the question, in one sentence> (question)
For:   <the decision in the brief it will settle>
Write: .ccgu/memory/topics/<slug>.md
```

### Plan: P1 and P2

Systems 2 and 3. One `planner` per system, on opus. Launch them one after the other, never together: P1 first, and P2 only after P1 has returned. They share `.ccgu/contracts.md` and `.ccgu/commands.md`, and P2 plans against the API shapes P1 writes.

**P1 · Plan the backend**

```text
Plan: backend
Brief: .ccgu/brief.md
Notes: .ccgu/memory/index.md, then the SDK notes it points to
Write: .ccgu/plan/backend.md, and packs as .ccgu/packs/b<nn>-<topic>.md
       Section "Backend" in .ccgu/contracts.md and in .ccgu/commands.md
Settle: <the one or two decisions from the brief the plan must make>
```

**P2 · Plan the frontend** (after P1 has returned)

```text
Plan: frontend
Brief: .ccgu/brief.md
Notes: .ccgu/memory/index.md, then the library and site notes it points to
Build against: the API shapes in .ccgu/contracts.md, section "Backend". Do not edit that section.
Write: .ccgu/plan/frontend.md, and packs as .ccgu/packs/f<nn>-<topic>.md
       Section "Frontend" in .ccgu/contracts.md and in .ccgu/commands.md
Settle: <the one or two decisions from the brief the plan must make>
```

### Build: B1 to B5

Pick the template from the unit in its pack: `Contract: yes` is B1; otherwise `Worker: worker-small` is B2, `worker-long` is B4, and `worker-build` is B3, or B5 when the unit only wires finished units together.

**B1 · Foundation unit** (`worker-build`). Builds a contract. Runs before everything else.

```text
Unit <id> · <title> (foundation)
Read: <pack file>, sections "Context" and "Unit <id>".
Own:  <contract files>. Edit only these.
Do:   <define the schema, types, API shapes or tokens other units will import>
Done when: <command> passes.
In notes: list every exported name. Other units build against them.
Return: the result JSON.
```

**B2 · Small unit** (`worker-small`). One file, one mechanical change.

```text
Unit <id> · <title>
Read: <pack file>, sections "Context" and "Unit <id>".
Own:  <one file>.
Do:   <one mechanical change>
Done when: <command> passes.
Return: the result JSON.
```

**B3 · Build unit** (`worker-build`). A feature slice with its tests.

```text
Unit <id> · <title>
Read: <pack file>, sections "Context" and "Unit <id>".
Own:  <files>. Edit only these.
Do:   <the behaviour to build, in 1 to 3 sentences>. Tests first.
Done when: <command> passes.
Return: the result JSON.
```

**B4 · Long unit** (`worker-long`). Many files, many turns.

```text
Unit <id> · <title> (long)
Read: <pack file>, sections "Context" and "Unit <id>".
Own:  <files or folder>. Edit only these.
Do:   <the outcome, in 1 to 3 sentences>
Steps go in .ccgu/progress/<id>.md before you edit. Tick them as you go.
Done when: <command> passes.
Return: the result JSON.
```

**B5 · Integration unit** (`worker-build`). Wires finished units together. Runs after the units it joins.

```text
Unit <id> · <title> (integration)
Read: <pack file>, sections "Context" and "Unit <id>". Then the notes of units <ids>.
Own:  <glue files: routes, providers, index files>. Edit only these.
Do:   Connect <A> to <B> through <the contract>. Change neither side.
Done when: <end-to-end command> passes.
Return: the result JSON.
```

### Audit loop: A1 to A5

**A1 · Check** (`worker-small`). Runs the commands. Fixes nothing. Two forms: the round check after every build round, and the final check in the audit loop.

Round check, after a build round:

```text
Run the "Round check" commands in .ccgu/commands.md: build, type check, lint.
Then run these done-checks, one per finished unit: <commands>
Return: { "green": true | false, "failures": ["file:line message", up to 30] }
Do not fix anything.
```

Final check, in the audit loop:

```text
Run the "Final check" commands in .ccgu/commands.md: build, type check, lint, the full test suite.
Return: { "green": true | false, "failures": ["file:line message", up to 30] }
Do not fix anything.
```

**A2 · Audit a pack** (`auditor`).

```text
Audit pack <id>.
Read: <pack file>, then the diff of the files it owns: git diff <base> -- <files>
Check: correct, contract, safe, consistent, proven.
Return: the findings JSON.
```

**A3 · Fix a finding** (`worker-build`).

```text
Fix <finding id> in unit <id>.
Read: <pack file>, section "Unit <id>".
Own:  <the file named in the finding>. Edit only this.
Finding: <file>:<line> · <what breaks> · <suggested fix>
Done when: <the unit's done-check> passes and the finding no longer applies.
Return: the result JSON.
```

**A4 · Re-audit** (`auditor`). Round 2 and 3. Reads only what changed.

```text
Re-audit pack <id>, round <n>.
Read: <pack file>, then only the diff since round <n-1>.
Open from last round: <finding ids, one line each>
Mark each fixed or still open. Report new findings in changed lines only.
Return: the findings JSON.
```

**A5 · Risk review** (`auditor`, run on opus). For packs marked high risk.

```text
Risk review of pack <id>: <auth | payments | data migration | public API>.
Read: <pack file>, the full files it owns, and the contracts in .ccgu/contracts.md.
Look for: <the two or three failures that would hurt most here>
Return: the findings JSON. Critical means security or data loss.
```

### Close: C1

**C1 · Handoff.** You write this yourself, from the script's results. No agent.

```text
Write .ccgu/handoff.md from the result JSON and .ccgu/audit/ledger.md. 40 lines at most.
Sections: Shipped · Blocked and why · Open findings · Not tried · Exact next step.
```

## The same request, unframed and framed

Unframed. The agent has to guess the files, the boundary and when it is done, so it explores the repo and stops when it feels finished:

```text
Build a nice settings page with profile editing and make sure it works well with the backend.
```

Framed with B3. Four lines of new information, and a command that ends the work:

```text
Unit f07.1 · profile form
Read: .ccgu/packs/f07-settings-screens.md, sections "Context" and "Unit f07.1".
Own:  src/settings/Profile.tsx, src/settings/Profile.test.tsx. Edit only these.
Do:   Build the profile form (name, email, avatar) on the form pattern. Save on blur. Tests first.
Done when: pnpm test src/settings/Profile.test.tsx passes.
Return: the result JSON.
```

## The two return shapes

Workers return the result JSON:

```json
{
  "unit": "f07.1",
  "status": "done | blocked",
  "files_changed": ["path"],
  "check": "last 10 lines of the done-check output",
  "notes": "3 lines at most"
}
```

Auditors return the findings JSON:

```json
{
  "pack": "f07",
  "verdict": "pass | fix | block",
  "findings": [
    { "id": "f07-A1", "unit": "f07.1", "severity": "critical | high | medium", "file": "path", "line": 0, "what_breaks": "one sentence", "fix": "one sentence" }
  ]
}
```
