# The CCGU workflow script

You do not write this by hand. When a system has more than 10 units, the orchestrator loads `/workflow-authoring` and writes a script for its loop. This page shows the shape, so you can recognise what it wrote and check it before you approve.

## What to check before you say yes

- Each round has at most 10 units.
- Round 1 is the contracts, and the script returns if one of them is blocked.
- **Every `agent()` call names its `agentType`** (`worker-build`, `worker-long`, `worker-small` or `auditor`). Without it the agent runs as the default workflow agent on the session model, the most expensive one, and the cost plan of the whole run is gone.
- Every agent call carries a schema.
- **An agent that returns nothing counts as blocked.** The script must not drop `null` results with `.filter(Boolean)`: a crashed builder would then be neither done nor blocked, and the stop rules would never see it.
- **A unit whose dependency is blocked is not launched.** It is set aside as blocked, with the reason, and so are the units that depend on it.
- The check after each round is the **round check** (build, type check, lint, plus the done-checks of the units finished so far). The full test suite runs only in the audit loop.
- The prompt points to a pack file. It does not paste the pack.
- Nothing loops without a limit.

## Shape

```javascript
export const meta = {
  name: 'ccgu-build',
  description: 'Build one system from its prompt packs, ten units at a time',
}

// args.rounds is built by the orchestrator from the plan, in dependency order:
// [[unit, unit, ... up to 10], [ ... ], ...]      round 1 holds the contracts
// unit = {
//   id: 'b03.1',
//   pack: '.ccgu/packs/b03-orders-api.md',
//   worker: 'worker-build',              // worker-build | worker-long | worker-small
//   deps: ['b01.1', 'b02.2'],            // the unit's "Depends on" line; [] for none
//   check: 'pnpm test src/orders',       // the unit's "Done when" command
// }
// args.blocked = ['b04.2', ...]           // optional: ids blocked in an earlier run (the backend, for the frontend run)

const WORKERS = ['worker-build', 'worker-long', 'worker-small']

const resultShape = {
  type: 'object',
  required: ['unit', 'status', 'files_changed', 'check', 'notes'],
  properties: {
    unit: { type: 'string' },
    status: { type: 'string', enum: ['done', 'blocked'] },
    files_changed: { type: 'array', items: { type: 'string' } },
    check: { type: 'string' },
    notes: { type: 'string' },
  },
}
const checkShape = {
  type: 'object',
  required: ['green', 'failures'],
  properties: { green: { type: 'boolean' }, failures: { type: 'array', items: { type: 'string' } } },
}

const blockedResult = (id, notes) => ({ unit: id, status: 'blocked', files_changed: [], check: '', notes })

const results = []
const doneUnits = []            // units that finished, in order; their done-checks join the round check
const blockedIds = new Set(args.blocked ?? [])   // units blocked in an earlier run: pass the backend's blocked ids to the frontend run
let redInARow = 0

for (let i = 0; i < args.rounds.length; i++) {
  phase(`Round ${i + 1}`)

  // 1. Set aside every unit that depends on a blocked unit. It is not launched.
  const ready = []
  for (const unit of args.rounds[i]) {
    const missing = unit.deps.filter(d => blockedIds.has(d))
    if (missing.length) {
      blockedIds.add(unit.id)
      results.push(blockedResult(unit.id, `not launched: depends on blocked ${missing.join(', ')}`))
    } else {
      ready.push(unit)
    }
  }
  if (ready.length < args.rounds[i].length) log(`Round ${i + 1}: ${args.rounds[i].length - ready.length} units set aside, their dependencies are blocked`)

  // 2. Launch up to 10 agents, each with its own agent type (model, effort, turn limit).
  const raw = await pipeline(ready, unit =>
    agent(
      `Unit ${unit.id}. Read ${unit.pack}, sections "Context" and "Unit ${unit.id}". ` +
      `Edit only the files that unit owns. Run its done-check. Return the result JSON.`,
      {
        label: unit.id,
        phase: `Round ${i + 1}`,
        schema: resultShape,
        agentType: WORKERS.includes(unit.worker) ? unit.worker : 'worker-build',
      },
    ),
  )

  // 3. A null result (agent stopped, skipped or failed) counts as blocked. Nothing is dropped.
  const round = raw.map((r, k) => r ?? blockedResult(ready[k].id, 'agent stopped or failed before returning a result'))
  for (const r of round) {
    if (r.status === 'blocked') blockedIds.add(r.unit)
    else doneUnits.push(ready.find(u => u.id === r.unit) ?? { id: r.unit, check: '' })
  }
  results.push(...round)

  // 4. Round check: build, type check, lint, plus the done-checks of every unit finished so far.
  //    Not the full test suite: mid-build, tests for units that do not exist yet are red by design.
  const doneChecks = doneUnits.map(u => u.check).filter(Boolean)
  const check = await agent(
    'Run the "Round check" commands in .ccgu/commands.md' +
    (doneChecks.length ? `, then these done-checks:\n${doneChecks.join('\n')}\n` : '. ') +
    'Return green, or the failing lines, 30 at most. Fix nothing.',
    { label: `check after round ${i + 1}`, phase: `Round ${i + 1}`, schema: checkShape, agentType: 'worker-small' },
  ) ?? { green: false, failures: ['the check agent stopped or failed before returning a result'] }
  redInARow = check.green ? 0 : redInARow + 1

  const blocked = round.filter(r => r.status === 'blocked').length
  if (i === 0 && (blocked > 0 || !check.green)) return { stopped: 'contracts', check, results }
  if (blocked > 2 || redInARow >= 2) return { stopped: `round ${i + 1}`, check, results }
}

return {
  done: results.filter(r => r.status === 'done').map(r => r.unit),
  blocked: results.filter(r => r.status === 'blocked'),
}
```

## What the pieces are

| Call | What it does |
|---|---|
| `agent(prompt, options)` | Starts one subagent. With `schema`, it returns JSON in that shape instead of prose. Returns `null` if the agent is stopped, skipped or fails. |
| `options.agentType` | The agent file to run as, from `.claude/agents/`: `worker-build`, `worker-long`, `worker-small` or `auditor`. This is what puts a builder on Sonnet and a checker on Haiku. Always set it. |
| `options.model` | Overrides the agent's model for one call. CCGU uses it only for the risk review (`auditor` on opus). |
| `pipeline(list, fn)` | Runs one agent per item in the list. A stopped or failed agent leaves `null` in its slot, in the same position as its item. |
| `phase(title)` | Groups the agents that follow under a title in the `/workflows` view. |
| `log(message)` | Shows a message above the phases. |
| `args` | The input passed to a saved workflow. |

A workflow takes no input while it runs. That is why the launch card comes before the script.

## Save it once it works

In `/workflows`, select the run and press `s`. Save to `.claude/workflows/` and the whole team gets `/ccgu-build`.

## Limits the runtime applies

| Limit | Value |
|---|---|
| Agents working at once | the smaller of 16 and (CPU cores − 2) by default; this setup sets 10 |
| Agents in one run | 1,000 |
| Items in one `pipeline()` call | 4,096 |
| "Large workflow" warning | more than 25 agents (or your size guideline's count, once you set one), or a projected 1.5 million tokens |
