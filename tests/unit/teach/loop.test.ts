import { expect, test } from 'claude-code/testing'

import { HASH_PATTERN } from '../../../hooks/features/teach/domain/constants/limits'
import type { Receipt } from '../../../hooks/features/teach/domain/entities/records'
import type { TeachError } from '../../../hooks/features/teach/domain/entities/teach_error'
import type { EvaluatorGateway } from '../../../hooks/features/teach/domain/repositories/evaluator_gateway'
import { recordHash } from '../../../hooks/features/teach/domain/services/canonical'
import { checkRunLessons } from '../../../hooks/features/teach/domain/services/candidate'
import { seal } from '../../../hooks/features/teach/domain/services/parse'
import { readReceipt } from '../../../hooks/features/teach/domain/services/receipt'
import { cancelExperimentUseCase } from '../../../hooks/features/teach/domain/usecases/cancel_experiment'
import { changeLesson } from '../../../hooks/features/teach/domain/usecases/lesson_library'
import { runExperimentUseCase } from '../../../hooks/features/teach/domain/usecases/run_experiment'
import { BASELINE, CANDIDATE, EXPERIMENT, LESSON, must, OTHER_REALM, RECEIPT, REALM, SEALED_BASELINE } from './fixtures'
import { fakeEvaluator, fakeRuntime, memoryStore, runFixture, SCENARIOS } from './harness'

const stored = async (run: Awaited<ReturnType<typeof runFixture>>, kind: 'experiment' | 'receipt', id: string) =>
  run.store.get(REALM, kind, id)

// The happy path

test('one deterministic run produces both profile hashes and a paired report', async () => {
  const first = await runFixture(SCENARIOS.improved)
  const again = await runFixture(SCENARIOS.improved)
  const { experiment, receipt } = must(first.result)

  expect(first.baseline.hash).toMatch(HASH_PATTERN)
  expect(first.candidate.hash).toMatch(HASH_PATTERN)
  expect(first.candidate.hash).not.toBe(first.baseline.hash)
  expect([experiment.baseline, experiment.candidate]).toEqual([first.baseline.hash, first.candidate.hash])
  expect(receipt.manifest).toBe(experiment.hash)
  expect(receipt.pairs).toEqual({ improved: 2, regressed: 0, tied: 1, invalid: 0 })
  expect(experiment.state).toBe('finished')
  expect(JSON.stringify(again.result)).toBe(JSON.stringify(first.result))
  expect([again.baseline.hash, again.candidate.hash]).toEqual([first.baseline.hash, first.candidate.hash])
})

test('the candidate differs from the baseline only by the eligible lesson drawn from the evidence', async () => {
  const run = await runFixture(SCENARIOS.improved)

  expect(run.lesson.state).toBe('eligible')
  expect(run.lesson.sources).toEqual([run.evidence.id])
  expect(run.candidate.lessons).toEqual([run.lesson.hash])
  expect({ ...run.candidate, id: '', hash: '', lessons: [] }).toEqual({ ...run.baseline, id: '', hash: '', lessons: [] })
})

test('every record and answer the harness makes is labelled synthetic', async () => {
  const run = await runFixture(SCENARIOS.improved)
  const { experiment, receipt } = must(run.result)

  for (const record of [run.evidence, run.lesson, run.baseline, run.candidate, experiment, receipt]) {
    expect(record.provenance).toBe('synthetic')
  }
  expect(receipt.reason ?? '').toMatch(/^synthetic: /)
})

test('a synthetic improvement stays inconclusive, never qualified', async () => {
  const { receipt } = must((await runFixture(SCENARIOS.improved)).result)

  expect(receipt.outcome).toBe('inconclusive')
})

test('the calls alternate which profile goes first', async () => {
  const run = await runFixture(SCENARIOS.improved)
  const [b, c] = [run.baseline.id, run.candidate.id]

  expect(run.runtime.calls).toEqual([b, c, c, b, b, c])
})

test('the receipt and the finished experiment are kept in the store', async () => {
  const run = await runFixture(SCENARIOS.improved)
  const { experiment, receipt } = must(run.result)

  expect(await stored(run, 'receipt', receipt.id)).toEqual({ ok: true, value: receipt })
  expect(await stored(run, 'experiment', experiment.id)).toEqual({ ok: true, value: experiment })
})

// Losing, invalid and cancelled runs

const OUTCOMES: [keyof typeof SCENARIOS, Receipt['outcome'], Receipt['pairs'], Receipt['critical']][] = [
  ['regressed', 'regressed', { improved: 0, regressed: 2, tied: 1, invalid: 0 }, 'regressed'],
  ['tied', 'unchanged', { improved: 0, regressed: 0, tied: 3, invalid: 0 }, 'held'],
  ['invalid', 'invalid', { improved: 0, regressed: 0, tied: 0, invalid: 3 }, 'unknown'],
  ['contaminated', 'contaminated', { improved: 2, regressed: 0, tied: 1, invalid: 0 }, 'held'],
  ['cancelled', 'invalid', { improved: 1, regressed: 0, tied: 0, invalid: 2 }, 'unknown'],
]

test('regressed, tied, invalid, contaminated and cancelled fixtures each get their outcome and none qualifies', async () => {
  for (const [scenario, outcome, pairs, critical] of OUTCOMES) {
    const { receipt } = must((await runFixture(SCENARIOS[scenario])).result)

    expect([scenario, receipt.outcome, receipt.pairs, receipt.critical]).toEqual([scenario, outcome, pairs, critical])
    expect(receipt.reason).not.toBe(null)
  }
})

test('a Stop during the run leaves the experiment cancelled and keeps its receipt', async () => {
  const run = await runFixture(SCENARIOS.cancelled)
  const { experiment, receipt } = must(run.result)

  expect(experiment.state).toBe('cancelled')
  expect(await stored(run, 'experiment', experiment.id)).toEqual({ ok: true, value: experiment })
  expect(await stored(run, 'receipt', receipt.id)).toEqual({ ok: true, value: receipt })
  expect(receipt.reason).toBe('synthetic: an inference call cancelled')
})

test('a Stop whose cleanup is unconfirmed leaves the experiment interrupted', async () => {
  const { experiment, receipt } = must((await runFixture({ ...SCENARIOS.cancelled, cleanup: 'unconfirmed' })).result)

  expect(experiment.state).toBe('interrupted')
  expect(receipt.outcome).toBe('invalid')
})

test('Stop is refused on an experiment that already finished, and nothing changes', async () => {
  const run = await runFixture(SCENARIOS.improved)
  const { experiment } = must(run.result)
  const runtime = fakeRuntime(SCENARIOS.improved, async () => null)

  expect(await cancelExperimentUseCase({ store: run.store, runtime }, experiment)).toEqual({
    ok: false,
    error: { code: 'illegal_transition', kind: 'experiment', action: 'cancel', from: 'finished' },
  })
  expect(await stored(run, 'experiment', experiment.id)).toEqual({ ok: true, value: experiment })
})

test('revoked, missing or ambiguous lessons block launch without consuming the pin', async () => {
  const { pinned, baseline, candidate, lesson } = await runFixture(SCENARIOS.improved)
  for (const action of ['reject', 'supersede', 'missing', 'duplicate']) {
    const store = memoryStore()
    must(await store.put(baseline, null))
    must(await store.put(candidate, null))
    must(await store.put(pinned, null))
    if (action !== 'missing') {
      must(await store.put(lesson, null))
      if (action === 'duplicate') must(await store.put({ ...lesson, id: 'copy', state: 'rejected' }, null))
      else must(await changeLesson(store, REALM, lesson, action))
    }
    let calls = 0
    const evaluator = {
      origin: pinned.evaluator.origin,
      submit: async () => { calls++; return null },
      receipts: async () => [],
    }
    const result = await runExperimentUseCase({ store, evaluator }, pinned)
    expect(calls).toBe(0)
    expect(result).toEqual({ ok: false, error: { code: 'invalid_field', field: 'lessons' } })
    expect(await store.get(REALM, 'experiment', pinned.id)).toEqual({ ok: true, value: pinned })
  }
})

test('a revoked baseline lesson or a changed pin cannot reach the evaluator', async () => {
  const { pinned, baseline, candidate, lesson } = await runFixture(SCENARIOS.improved)
  const store = memoryStore()
  must(await store.put(baseline, null))
  must(await store.put(candidate, null))
  must(await store.put(lesson, null))
  const reversed = must(seal<'experiment'>({ ...pinned, baseline: candidate.hash, candidate: baseline.hash }))
  must(await store.put(reversed, null))
  const evaluator = {
    origin: pinned.evaluator.origin,
    submit: async () => { throw new Error('unexpected submission') },
    receipts: async () => [],
  }
  const changed = await runExperimentUseCase({ store, evaluator }, { ...pinned, hash: reversed.hash })
  expect(changed).toEqual({ ok: false, error: { code: 'hash_mismatch', found: reversed.hash } })
  must(await changeLesson(store, REALM, lesson, 'reject'))
  const result = await runExperimentUseCase({ store, evaluator }, reversed)
  expect(result).toEqual({ ok: false, error: { code: 'invalid_field', field: 'lessons' } })
  expect(await store.get(REALM, 'experiment', reversed.id)).toEqual({ ok: true, value: reversed })
})

const eligibleLesson = must(seal<'lesson'>({ ...LESSON, state: 'eligible' }))
const extraLesson = must(seal<'lesson'>({ ...LESSON, id: 'extra', text: 'Check the output.', state: 'eligible' }))
const syntheticLesson = must(seal<'lesson'>({ ...LESSON, id: 'synthetic', provenance: 'synthetic', state: 'eligible' }))

test('synthetic history stays within synthetic profiles and experiments', () => {
  for (const provenance of ['observed', 'synthetic'] as const) {
    const baseline = must(seal<'profile'>({ ...BASELINE, provenance, lessons: [syntheticLesson.hash] }))
    const candidate = must(seal<'profile'>({ ...CANDIDATE, provenance, lessons: [syntheticLesson.hash, eligibleLesson.hash] }))
    const records = [baseline, candidate, syntheticLesson, eligibleLesson]
    const fields = { ...EXPERIMENT, baseline: baseline.hash, candidate: candidate.hash }
    expect(checkRunLessons(must(seal<'experiment'>(fields)), records).ok).toBe(provenance === 'synthetic')
    expect(checkRunLessons(must(seal<'experiment'>({ ...fields, provenance: 'observed' })), records).ok).toBe(false)
  }
})

for (const [label, fields] of [
  ['prompt only', { ...BASELINE, id: CANDIDATE.id, prompt: 'Different prompt' }],
  ['lesson plus model', { ...CANDIDATE, model: { ...BASELINE.model, name: 'another' } }],
  ['lesson plus prompt', { ...CANDIDATE, prompt: 'Different prompt' }],
  ['two lessons', { ...CANDIDATE, lessons: [eligibleLesson.hash, extraLesson.hash] }],
  ['synthetic lesson on observed profile', { ...CANDIDATE, lessons: [syntheticLesson.hash] }],
] as const) {
  test(`launch refuses a separately sealed candidate with ${label}`, async () => {
    const store = memoryStore()
    const candidate = must(seal<'profile'>({ ...fields, lessons: [...fields.lessons] }))
    const pinned = must(seal<'experiment'>({ ...EXPERIMENT, candidate: candidate.hash }))
    for (const record of [SEALED_BASELINE, candidate, eligibleLesson, extraLesson, syntheticLesson, pinned]) {
      must(await store.put(record, null))
    }
    let calls = 0
    const evaluator = {
      origin: pinned.evaluator.origin,
      submit: async () => { calls++; return null },
      receipts: async () => [],
    }
    const result = await runExperimentUseCase({ store, evaluator }, pinned)
    expect(calls).toBe(0)
    expect(result.ok).toBe(false)
    expect(await store.get(REALM, 'experiment', pinned.id)).toEqual({ ok: true, value: pinned })
  })
}

test('an evaluator that throws leaves the experiment interrupted, not running', async () => {
  const { pinned, baseline, candidate, lesson } = await runFixture(SCENARIOS.improved)
  const store = memoryStore()
  must(await store.put(baseline, null))
  must(await store.put(candidate, null))
  must(await store.put(lesson, null))
  await store.put(pinned, null)
  const offline = {
    origin: pinned.evaluator.origin,
    submit: async () => {
      throw new Error('evaluator offline')
    },
    receipts: async () => [],
  }
  let thrown: unknown = null
  try {
    await runExperimentUseCase({ store, evaluator: offline }, pinned)
  } catch (error) {
    thrown = error
  }
  const held = await store.get(REALM, 'experiment', pinned.id)

  expect(thrown instanceof Error ? thrown.message : thrown).toBe('evaluator offline')
  expect(held !== null && held.ok ? held.value.state : held).toBe('interrupted')
})

test('the same pinned experiment can only be started once', async () => {
  const run = await runFixture(SCENARIOS.improved)

  expect(await runExperimentUseCase({ store: run.store, evaluator: { origin: run.pinned.evaluator.origin, submit: async () => null, receipts: async () => [] } }, run.pinned)).toEqual({
    ok: false,
    error: { code: 'stale', kind: 'experiment', id: run.pinned.id },
  })
})

// Receipts Tea-ch refuses

const rehashed = (receipt: Receipt, change: Record<string, unknown>): unknown => {
  const next = { ...receipt, ...change }

  return { ...next, hash: must(recordHash(next)) }
}

test('a receipt that is tampered with, relabelled or for another run is refused and not kept', async () => {
  const honest = must((await runFixture(SCENARIOS.regressed)).result).receipt
  const cases: [string, (r: Receipt) => unknown, TeachError][] = [
    ['claims qualified', r => rehashed(r, { outcome: 'qualified', reason: null, critical: 'held' }), { code: 'invalid_field', field: 'outcome' }],
    ['relabels itself observed', r => ({ ...r, provenance: 'observed' }), { code: 'hash_mismatch', found: honest.hash }],
    ['relabels itself observed and rehashes', r => rehashed(r, { provenance: 'observed' }), { code: 'invalid_field', field: 'provenance' }],
    ['names another experiment', r => rehashed(r, { experiment: 'exp-other' }), { code: 'invalid_field', field: 'experiment' }],
    ['carries another manifest', r => rehashed(r, { manifest: `sha256:${'0'.repeat(64)}` }), { code: 'invalid_field', field: 'manifest' }],
    ['belongs to another Realm', r => rehashed(r, { realm: OTHER_REALM }), { code: 'wrong_realm', found: OTHER_REALM }],
    ['is not a record', () => 'qualified', { code: 'invalid_field', field: '$' }],
  ]
  for (const [name, tamper, error] of cases) {
    const run = await runFixture(SCENARIOS.regressed, tamper)

    expect([name, run.result]).toEqual([name, { ok: false, error }])
    expect(await stored(run, 'receipt', honest.id)).toBe(null)
  }
})

test('a receipt carrying a holdout answer, an evaluator secret, its own origin or an unknown version is refused and not kept', async () => {
  const honest = must((await runFixture(SCENARIOS.regressed)).result).receipt
  const cases: [string, (r: Receipt) => unknown, TeachError][] = [
    ['carries a holdout answer', r => rehashed(r, { holdout: { answer: 'B / Birch' } }), { code: 'invalid_field', field: 'holdout' }],
    ['carries an evaluator API key', r => rehashed(r, { apiKey: 'sk-test-123' }), { code: 'invalid_field', field: 'apiKey' }],
    ['names a protected evaluator as its origin', r => rehashed(r, { origin: 'protected-evaluator' }), { code: 'invalid_field', field: 'origin' }],
    ['is receipt version 2', r => rehashed(r, { version: 2 }), { code: 'unknown_version', kind: 'receipt', found: 2 }],
  ]
  for (const [name, tamper, error] of cases) {
    const run = await runFixture(SCENARIOS.regressed, tamper)

    expect([name, run.result]).toEqual([name, { ok: false, error }])
    expect(await stored(run, 'receipt', honest.id)).toBe(null)
  }
})

// Evaluators the experiment didn't pin

test('a run is refused before it starts when the evaluator is not the one the experiment pinned', async () => {
  const { pinned, baseline, candidate } = await runFixture(SCENARIOS.improved)
  // Another evaluator, and near-misses of the pinned one: case, a trailing space, empty.
  for (const origin of ['brewmark-local', 'Synthetic-Fake-Evaluator', `${pinned.evaluator.origin} `, '']) {
    const store = memoryStore()
    await store.put(pinned, null)
    const runtime = fakeRuntime(SCENARIOS.improved, async () => null)
    const fake = fakeEvaluator(SCENARIOS.improved, runtime, [baseline, candidate])
    let submits = 0
    const elsewhere: EvaluatorGateway = {
      ...fake,
      origin,
      submit: async experiment => {
        submits += 1

        return fake.submit(experiment)
      },
    }

    expect([origin, await runExperimentUseCase({ store, evaluator: elsewhere }, pinned)]).toEqual([
      origin,
      { ok: false, error: { code: 'invalid_field', field: 'evaluator.origin' } },
    ])
    expect(await store.get(REALM, 'experiment', pinned.id)).toEqual({ ok: true, value: pinned })
    expect([submits, runtime.calls]).toEqual([0, []])
    expect(await store.get(REALM, 'receipt', `receipt-${pinned.id}`)).toBe(null)
  }
})

const OBSERVED_FINISHED = must(seal<'experiment'>({ ...EXPERIMENT, provenance: 'observed', state: 'finished' }))
const OBSERVED_REGRESSED = must(
  seal<'receipt'>({ ...RECEIPT, manifest: OBSERVED_FINISHED.hash, outcome: 'regressed', reason: 'the candidate lost a critical case', critical: 'regressed' }),
)

test('a reply read as coming from an evaluator the experiment did not pin is refused before it is parsed', () => {
  for (const reply of [OBSERVED_REGRESSED, 'not a record']) {
    expect(readReceipt(reply, OBSERVED_FINISHED, 'brewmark-local')).toEqual({ ok: false, error: { code: 'invalid_field', field: 'evaluator.origin' } })
  }
})

test('no qualified receipt counts while no evaluator is protected, in any state of the run', () => {
  const qualified = must(seal<'receipt'>({ ...RECEIPT, manifest: OBSERVED_FINISHED.hash }))
  const origin = OBSERVED_FINISHED.evaluator.origin

  for (const state of ['finished', 'cancelled', 'interrupted', 'running'] as const) {
    expect([state, readReceipt(qualified, { ...OBSERVED_FINISHED, state }, origin)]).toEqual([
      state,
      { ok: false, error: { code: 'invalid_field', field: 'outcome' } },
    ])
  }
  expect(readReceipt(OBSERVED_REGRESSED, OBSERVED_FINISHED, origin)).toEqual({ ok: true, value: OBSERVED_REGRESSED })
})
