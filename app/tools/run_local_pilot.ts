// The Windows supervisor owns the listener and answers each fresh idle check.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { seal } from '../../hooks/features/teach/domain/services/parse'
import { buildCandidate } from '../../hooks/features/teach/domain/services/candidate'
import { readReceipt } from '../../hooks/features/teach/domain/services/receipt'
import { transition } from '../../hooks/features/teach/domain/services/transitions'
import type { Result } from '../../hooks/features/teach/domain/entities/teach_error'
import { withFolderLock } from '../main/core/folder_lock'
import { createLogger } from '../main/core/logger'
import { nodeHost } from '../main/core/node_host'
import { ollama } from '../main/features/teach/data/ollama'
import { batchA, batchB, pilotEvaluator } from '../main/features/teach/data/local_pilot'
import { orchestrate } from '../main/features/teach/data/orchestrate'
import { openTeachStore } from '../main/features/teach/data/teach_store'
import { teachFolder } from '../main/features/teach/domain/constants'

function checked<T>(result: Result<T> | null): T {
  if (!result?.ok) throw new Error(result?.error.code ?? 'Missing record')
  return result.value
}

const home = process.env.TEACH_PAIRED_HOME
if (!home || process.env.TEACH_CLEANUP_CASE !== 'paired') throw new Error('Use the paired supervisor')
const log = createLogger('dev', () => {})
const host = nodeHost(log, async () => { throw new Error('URL opening disabled') })
const deps = { home, host, log, now: Date.now }
const shared = join(homedir(), '.queue-tea', 'teach')
await withFolderLock(deps, shared, 0, async () => {
  if (existsSync(join(shared, 'active.json'))) throw new Error('Pending experiment')
  assert.deepEqual(await readdir(home), [])
  let sequence = 0
  const confirmIdle = async (signal: AbortSignal) => {
    const n = ++sequence
    await writeFile(join(home, 'check-' + n), '', { flag: 'wx' })
    while (true) {
      signal.throwIfAborted()
      if (existsSync(join(home, 'idle-' + n))) return true
      if (existsSync(join(home, 'busy-' + n))) return false
      await delay(25, undefined, { signal })
    }
  }
  const model = (await ollama.isolated.probe()).find(p => p.name === 'llama3.2:latest')
  assert(model && model.digest === process.env.TEACH_CLEANUP_DIGEST &&
    model.runtime === 'ollama:0.40.25' && model.quantization === 'Q4_K_M')
  const realm = 'queue-tea-d6ac8b'
  const stamp = { version: 1, created: new Date().toISOString(), realm, provenance: 'synthetic' } as const
  const store = openTeachStore(deps, realm)
  const evidence = checked(seal<'evidence'>({ ...stamp, kind: 'evidence', id: 'example',
    source: 'invented formatting example', text: 'A label before a single requested word fails exact matching.' }))
  checked(await store.evidence.add(evidence))
  const role = 'text-review'
  const draft = checked(seal<'lesson'>({ ...stamp, kind: 'lesson', role, id: 'format', state: 'draft',
    trigger: 'The task requests only one answer.', sources: [evidence.id],
    text: 'Omit labels, punctuation and explanations. Output just the requested value.',
    counterexample: 'The task asks for reasoning.', reviewWhen: 'The output format changes.' }))
  const { learning } = store
  checked(await learning.put(draft, null))
  const reviewed = checked(await learning.put(checked(transition(draft, 'review')), 'draft'))
  const lesson = checked(await learning.put(checked(transition(reviewed, 'admit')), 'reviewed'))
  const base = checked(seal<'profile'>({ ...stamp, kind: 'profile', role, id: 'baseline', model,
    prompt: 'Answer the following short task on one line.', lessons: [], tools: 'none', retrieval: 'none' }))
  const { candidate } = checked(buildCandidate(realm, base, lesson, { id: 'candidate', created: stamp.created }))
  checked(await learning.put(base, null))
  checked(await learning.put(candidate, null))
  const batch = process.env.TEACH_PILOT_BATCH
  assert(batch === undefined || batch === 'a' || batch === 'b')
  const suite = batch === 'a' ? batchA : batch === 'b' ? batchB : pilotEvaluator.suite
  const calls = batch ? 10 : 4
  const run = checked(seal<'experiment'>({ ...stamp, kind: 'experiment', id: 'pilot-' + randomUUID(), role, state: 'pinned',
    baseline: base.hash, candidate: candidate.hash, evaluator: { ...pilotEvaluator, suite }, order: 'alternating', seed: '42',
    budget: { calls, inputBytes: 1024, outputBytes: 2048, contextTokens: 2048, outputTokens: 128,
      callMs: 45000, totalMs: 180000 } }))
  checked(await learning.put(run, null))
  const receipt = await orchestrate(deps, run, {
    mode: 'local-text', approval: { id: run.id, manifest: run.hash }, confirmIdle,
  })
  const ended = Date.now()
  const disk = openTeachStore(deps, realm).learning
  const held = checked(await disk.get(realm, 'experiment', run.id))
  const saved = checked(await disk.get(realm, 'receipt', receipt.id))
  assert.deepEqual(checked(readReceipt(saved, held, pilotEvaluator.origin)), receipt)
  assert.deepEqual(await readdir(join(teachFolder(home, realm), 'receipt')), [receipt.id + '.json'])
  assert.equal(existsSync(join(home, '.queue-tea', 'teach', 'active.json')), false)
  console.log(JSON.stringify({ state: held.state, receipt }))
  assert.equal(held.state, 'finished')
  assert.equal(receipt.pairs.invalid, 0)
  const report = JSON.parse(receipt.reason!)
  assert.equal(report.suite, suite)
  assert.equal(report.calls.length, calls)
  for (const [index, call] of report.calls.entries()) {
    assert.equal(call.task, Math.floor(index / 2))
    assert.equal(call.arm, ([0, 3].includes(index % 4) !== (batch === 'b')) ? 'baseline' : 'candidate')
  }
  console.log('END_MS=' + ended)
})
