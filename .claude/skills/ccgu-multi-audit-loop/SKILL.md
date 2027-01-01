---
name: ccgu-multi-audit-loop
description: CCGU multi-file: check, audit, fix and repeat until clean, three rounds, or no progress. Use only to close a ccgu-multi run.
---

# CCGU audit loop

Workers prove their own unit. Nobody has yet checked that the units work together. This loop does that, and it knows when to stop.

One round is three moves: **check, audit, fix.** Prompts A1 to A5 are in the `ccgu-multi-prompts` skill.

## One round

1. **Check.** One `worker-small` runs the final check: build, type check, lint and the full test suite (prompt A1, final form). It returns `green` or the failing lines. It fixes nothing.
2. **Audit.** One `auditor` per pack, ten at a time (prompt A2). Each reads its pack and the diff of the files that pack owns, and returns the findings JSON. A pack marked high risk gets the risk review instead (prompt A5), run on opus.
3. **Fix.** One `worker-build` per item to repair (prompt A3), ten at a time. An item is a failing check line, or a finding with severity `critical` or `high`. Each fixer owns only the file named in its item. `medium` findings are not fixed in the loop; they go to the handoff.

From round 2 on, re-audit with prompt A4 every pack that had an open finding last round, or that owns a file any fixer changed (a check-failure fixer included). A pack that passed and was not touched is not read again. A pack whose fixer came back blocked is re-audited too, so its finding stays open instead of disappearing.

## What the auditor checks

| Check | The question |
|---|---|
| Correct | Does each unit do what its "Do" line says? Are edge cases and errors handled? |
| Contract | Does the code use the frozen contracts as written, without redefining a type or a shape locally? |
| Safe | Auth on every new route, input validated, no secret in code, no injection, migrations reversible |
| Consistent | Does it follow the patterns the pack's Context names, with no second way of doing the same thing? |
| Proven | Do the tests test the behaviour, or only that the code runs? |

## When the loop stops

Stop at the first of these:

- **Clean.** The check is green and no `critical` or `high` finding is open.
- **Three rounds.** The third round's fixes have been checked once more (final check and re-audit, no fixing), whatever the result. Fixes are never left unverified.
- **No progress.** A round ends with as many open items as it started with, or more.

An auditor or checker that returns nothing counts as an open item, never as a pass.

After a stop, do not start another round on your own. Report what is open and let the user decide.

## The ledger

Keep `.ccgu/audit/ledger.md`. One line per finding, updated every round:

```text
f07-A1 | pack f07 | src/settings/Profile.tsx:41 | high     | found r1 | fixed r1
f07-A2 | pack f07 | src/settings/Profile.tsx:88 | medium   | found r1 | open (handoff)
b11-A1 | pack b11 | src/api/billing.ts:17       | critical | found r1 | open r2
```

Ids always carry the system prefix: pack `f07`, unit `f07.1`, finding `f07-A1`. Without it, backend pack 07 and frontend pack 07 collide.

The ledger is how round 2 knows what to re-audit, and how the handoff knows what is still open. Auditors receive their pack's open lines from it, never the previous round's transcript.

## Inside a dynamic workflow

When the launch ran as a workflow, the loop is the script's last phase:

```javascript
phase('Audit loop')
// args.packs = [{ id: 'f07', file: '.ccgu/packs/f07-settings.md', risk: 'normal' | 'high', owns: ['src/...'] }]
const MAX_ROUNDS = 3
let openBefore = null
let packs = args.packs
let stopped = 'three rounds'
let check, open

for (let round = 1; round <= MAX_ROUNDS + 1; round++) {
  const verifyOnly = round > MAX_ROUNDS     // after round 3's fixes: check and re-audit once, fix nothing

  check = await agent(FINAL_CHECK_PROMPT, { label: `check r${round}`, schema: checkShape, agentType: 'worker-small' })
    ?? { green: false, failures: ['the check agent returned no result'] }

  const audits = await pipeline(packs, pack =>
    agent(auditPrompt(pack, round), {
      label: `audit ${pack.id} r${round}`,
      schema: findingsShape,
      agentType: 'auditor',
      ...(pack.risk === 'high' ? { model: 'opus' } : {}),   // A5 risk review
    }),
  )
  // an auditor with no result is an open item, not a pass
  const missing = packs.filter((p, k) => !audits[k])
  const todo = audits.filter(Boolean).flatMap(a => a.findings).filter(f => f.severity !== 'medium')
  open = todo.length + check.failures.length + missing.length

  if (open === 0) { stopped = 'clean'; break }
  if (verifyOnly) break                                                         // three rounds
  if (openBefore !== null && open >= openBefore) { stopped = 'no progress'; break }
  openBefore = open

  const items = [
    ...todo.map(f => ({ id: f.id, prompt: fixPrompt(f) })),
    ...check.failures.map((line, i) => ({ id: `check-${i + 1}`, prompt: checkFixPrompt(line) })),
  ]
  const fixes = await pipeline(items, it =>
    agent(it.prompt, { label: `fix ${it.id}`, schema: resultShape, agentType: 'worker-build' }))

  // re-audit: packs with an open finding or a missing audit, plus every pack owning a file any fixer changed
  const touched = new Set(fixes.filter(Boolean).flatMap(r => r.files_changed))
  const hadOpen = new Set([
    ...todo.map(f => f.id.split('-')[0]),            // 'f07-A1' -> 'f07'
    ...missing.map(p => p.id),
  ])
  packs = args.packs.filter(p => hadOpen.has(p.id) || p.owns.some(f => touched.has(f)))
}

return { stopped, open, check }
```

This is the shape, not the final script. Let Claude write the real one from `/workflow-authoring`, then check five things before you approve it: the loop has a fixed upper bound, it exits on no progress, round 3's fixes are checked before it ends, every `agent()` call names its `agentType`, and fixers own only the files named in their finding.

## Without a workflow

For a small run, or to audit a branch that CCGU did not build, do the same three moves by hand: run the commands yourself, launch one `auditor` subagent per changed area, then fix in the session. The stop rules are the same.

## Token rules for the loop

1. **Commands first.** A red build makes an audit pointless. Fix the check failures before paying for auditors if the build does not compile.
2. **Diffs, not files.** An auditor reads the pack and the diff. It opens a full file only where the diff is not enough.
3. **Re-audit only what changed.** Round 2 is usually a few diffs.
4. **Findings, not essays.** One sentence for what breaks, one for the fix. No praise, no style notes: a linter owns style.
5. **Opus only on risk.** The risk review runs on packs marked high risk and nowhere else.

## Handoff

When the loop stops, write `.ccgu/handoff.md`, 40 lines at most:

```text
# Handoff: <goal>

Shipped:        <units done, grouped by pack>
Blocked:        <unit · reason>
Open findings:  <id · severity · file:line · one line>
Not tried:      <ideas that came up and were left>
Checks:         build <pass|fail> · types <pass|fail> · lint <pass|fail> · tests <n passed, n failed>
Loop:           stopped after round <n> because <clean | three rounds | no progress>
Next step:      <the single most useful thing to do next>
```
