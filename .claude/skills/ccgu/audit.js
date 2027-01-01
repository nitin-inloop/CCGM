export const meta = {
  name: 'ccgu-audit',
  description: 'CCGU: check, audit and fix every pack - three rounds at most, stop on clean or no progress',
}

// args = { base: '<commit before the build>', packs: [{ id, file, risk: 'normal' | 'high', owns: [paths] }] }

const LIMIT = 10
const MAX_ROUNDS = 3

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
const FINDINGS = {
  type: 'object',
  required: ['verdict', 'findings'],
  properties: {
    verdict: { type: 'string', enum: ['pass', 'fix', 'block'] },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'severity', 'file', 'line', 'what_breaks', 'fix'],
        properties: {
          id: { type: 'string' },
          unit: { type: 'string' },
          severity: { type: 'string', enum: ['critical', 'high', 'medium'] },
          file: { type: 'string' },
          line: { type: 'number' },
          what_breaks: { type: 'string' },
          fix: { type: 'string' },
        },
      },
    },
  },
}

async function pool(items, n, fn) {
  const out = new Array(items.length)
  let next = 0
  const lane = async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i], i) } }
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, lane))
  return out
}

const line = f => `${f.id} ${f.file}:${f.line} · ${f.what_breaks} · fix: ${f.fix}`
const fileOf = failure => (/^([^\s:]+\.[A-Za-z0-9]+):\d/.exec(failure) || [])[1] || null

const auditPrompt = (p, round, open) =>
  (round === 1
    ? `Audit pack ${p.id}.`
    : `Re-audit pack ${p.id}, round ${round}. For each open finding below, report it again with the same id if it still applies, and leave it out if it is fixed. Then add new findings only in lines changed since the last round.\nOpen:\n${open.map(line).join('\n') || 'none'}`) +
  `\nRead ${p.file}, then the diff of the files it owns: git diff ${args.base} -- ${p.owns.join(' ')}` +
  `\nNumber new findings ${p.id}-A<n>.` +
  (p.risk === 'high' ? '\nThis pack is high risk: read the full files it owns and .ccgu/contracts.md, and look hardest for security and data loss.' : '') +
  '\nReturn the findings JSON.'

let packs = args.packs
let open = []              // critical and high findings still open, with their pack
const medium = new Map()   // id -> finding, for the handoff
let before = null
let stopped = 'three rounds'
let check = null

for (let round = 1; round <= MAX_ROUNDS + 1; round++) {
  const verifyOnly = round > MAX_ROUNDS          // after the last fixes: check and re-audit once, fix nothing
  const title = verifyOnly ? 'Verify' : `Round ${round}`
  phase(title)

  check = (await agent(
    'Run every "Final check" command in .ccgu/commands.md: build, type check, lint, the full test suite. Return green, or the failing lines as "file:line message", 30 at most. Fix nothing.',
    { label: `check ${title}`, phase: title, schema: CHECK, agentType: 'worker-small' },
  )) || { green: false, failures: ['the check agent returned no result'] }

  const audited = new Set(packs.map(p => p.id))
  const audits = await pool(packs, LIMIT, p =>
    agent(auditPrompt(p, round, open.filter(f => f.pack === p.id)), {
      label: `audit ${p.id}`,
      phase: title,
      schema: FINDINGS,
      agentType: 'auditor',
      ...(p.risk === 'high' ? { model: 'opus' } : {}),
    }),
  )

  const missing = packs.filter((p, i) => !audits[i])     // no result is an open item, never a pass
  const found = packs.flatMap((p, i) => (audits[i] ? audits[i].findings.map(f => ({ ...f, pack: p.id })) : []))
  found.filter(f => f.severity === 'medium').forEach(f => medium.set(f.id, f))
  open = open
    .filter(f => !audited.has(f.pack) || missing.some(p => p.id === f.pack))   // a missing audit keeps its old open items
    .concat(found.filter(f => f.severity !== 'medium'))

  const count = open.length + check.failures.length + missing.length
  if (count === 0) { stopped = 'clean'; break }
  if (verifyOnly) break
  if (before !== null && count >= before) { stopped = 'no progress'; break }
  before = count

  // One fixer per file, so no two agents ever edit the same file.
  const byFile = new Map()
  const item = file => byFile.get(file) || byFile.set(file, { file, findings: [], failures: [] }).get(file)
  open.forEach(f => item(f.file).findings.push(f))
  const loose = []
  check.failures.forEach(x => (fileOf(x) ? item(fileOf(x)).failures.push(x) : loose.push(x)))
  const items = [...byFile.values()]
  if (loose.length) items.push({ file: null, findings: [], failures: loose })

  const fixes = await pool(items, LIMIT, it => {
    const packFiles = [...new Set(it.findings.map(f => args.packs.find(p => p.id === f.pack)).filter(Boolean).map(p => p.file))]
    return agent(
      (it.file ? `Fix ${it.file}. Own: ${it.file}. Edit only this file.` : 'Fix these check failures. Own only the files they name; if one is not clear, return blocked.') +
        (it.findings.length ? `\nFindings:\n${it.findings.map(line).join('\n')}` : '') +
        (it.failures.length ? `\nFailing check lines:\n${it.failures.join('\n')}` : '') +
        (packFiles.length ? `\nFor the intent, read ${packFiles.join(', ')}, the unit named in each finding.` : '') +
        '\nDone when each finding no longer applies and the tests covering this file pass. Return the result JSON.',
      { label: `fix ${it.file || 'check'}`, phase: title, schema: RESULT, agentType: 'worker-build' },
    )
  })

  const touched = new Set(fixes.filter(Boolean).flatMap(r => r.files_changed))
  packs = args.packs.filter(p =>
    open.some(f => f.pack === p.id) || missing.some(m => m.id === p.id) || p.owns.some(f => touched.has(f)))
}

return {
  stopped,
  check,
  open: open.map(f => ({ id: f.id, severity: f.severity, where: `${f.file}:${f.line}`, what: f.what_breaks })),
  medium: [...medium.values()].map(f => ({ id: f.id, where: `${f.file}:${f.line}`, what: f.what_breaks })),
}
