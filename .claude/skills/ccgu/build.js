export const meta = {
  name: 'ccgu-build',
  description: 'CCGU: build one system from its packs - contracts first, then dependency waves, ten agents at a time',
  phases: [{ title: 'Contracts', detail: 'shared files other units import' }],
}

// args = { units: [{ id, pack, worker, deps, check, contract }], blocked: [ids blocked in an earlier run] }

const LIMIT = 10          // agents at once
const MAX_BLOCKED = 3     // blocked units in one wave before the run stops
const WORKERS = ['worker-build', 'worker-long', 'worker-small']

const RESULT = {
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
const CHECK = {
  type: 'object',
  required: ['green', 'failures'],
  properties: { green: { type: 'boolean' }, failures: { type: 'array', items: { type: 'string' } } },
}

// Run fn over items with at most `n` in flight. A slot frees the moment its agent returns.
async function pool(items, n, fn) {
  const out = new Array(items.length)
  let next = 0
  const lane = async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i], i) } }
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, lane))
  return out
}

const units = args.units
const inRun = new Set(units.map(u => u.id))
const done = []                                                   // finished units, in order
const doneIds = new Set()
const blocked = new Map((args.blocked || []).map(id => [id, 'blocked in an earlier run']))
let red = 0
let check = null

const setAside = (u, notes) => blocked.set(u.id, notes)

async function wave(title, list) {
  phase(title)
  let stoppedEarly = false
  let count = 0
  const results = await pool(list, LIMIT, async u => {
    if (stoppedEarly) return { unit: u.id, status: 'blocked', files_changed: [], check: '', notes: `not launched: ${title} stopped after ${MAX_BLOCKED} blocked units` }
    const r = await agent(
      `Unit ${u.id}. Read ${u.pack}, sections "Context" and "Unit ${u.id}". Edit only the files it owns. Run its done-check. Return the result JSON.`,
      { label: u.id, phase: title, schema: RESULT, agentType: WORKERS.includes(u.worker) ? u.worker : 'worker-build' },
    )
    const res = r ? { ...r, unit: u.id } : { unit: u.id, status: 'blocked', files_changed: [], check: '', notes: 'agent returned no result' }
    if (res.status === 'blocked' && ++count >= MAX_BLOCKED) stoppedEarly = true
    return res
  })
  list.forEach((u, i) => {
    const r = results[i]
    if (r.status === 'done') { done.push(u); doneIds.add(u.id) } else setAside(u, r.notes)
  })

  const checks = done.map(u => u.check).filter(Boolean)
  check = (await agent(
    'Run every "Round check" command in .ccgu/commands.md' +
      (checks.length ? `, then these done-checks:\n${checks.join('\n')}\n` : '. ') +
      'Return green, or the failing lines, 30 at most. Fix nothing.',
    { label: `check: ${title}`, phase: title, schema: CHECK, agentType: 'worker-small' },
  )) || { green: false, failures: ['the check agent returned no result'] }
  red = check.green ? 0 : red + 1
  return count
}

const report = stopped => ({
  stopped,
  done: done.map(u => u.id),
  blocked: [...blocked].filter(([id]) => inRun.has(id)).map(([id, notes]) => ({ id, notes })),
  check,
})

// 1. Contracts. Everything else imports them, so any failure stops the run.
const contracts = units.filter(u => u.contract)
if (contracts.length) {
  const n = await wave('Contracts', contracts)
  if (n > 0 || !check.green) return report('contracts: a contract unit is blocked or the round check is red')
}

// 2. Waves: every unit whose dependencies are done. Dependencies outside this run count as done unless blocked.
let pending = units.filter(u => !u.contract)
for (let w = 1; pending.length; w++) {
  let changed = true
  while (changed) {
    changed = false
    for (const u of pending) {
      const bad = u.deps.filter(d => blocked.has(d))
      if (bad.length && !blocked.has(u.id)) { setAside(u, `not launched: depends on blocked ${bad.join(', ')}`); changed = true }
    }
    pending = pending.filter(u => !blocked.has(u.id))
  }
  const ready = pending.filter(u => u.deps.every(d => doneIds.has(d) || !inRun.has(d)))
  if (!ready.length) {
    pending.forEach(u => setAside(u, 'not launched: its dependencies never finished (unknown id or a cycle)'))
    if (pending.length) log(`${pending.length} units have dependencies that can never finish`)
    break
  }
  pending = pending.filter(u => !ready.includes(u))
  const n = await wave(`Wave ${w}`, ready)
  if (n >= MAX_BLOCKED) return report(`wave ${w}: ${n} units blocked`)
  if (red >= 2) return report(`wave ${w}: round check red two waves in a row`)
}

return report(null)
