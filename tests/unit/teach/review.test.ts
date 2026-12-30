import { expect, test } from 'claude-code/testing'

import type { Receipt, Row, Side } from '../../../hooks/features/teach/domain/entities/records'
import { recordHash } from '../../../hooks/features/teach/domain/services/canonical'
import { type Comparison, reviewComparison } from '../../../hooks/features/teach/domain/services/review'
import { keepScores, reviewExperimentUseCase } from '../../../hooks/features/teach/domain/usecases/review_experiment'
import { type Change, comparison, idsOf, rowsOf } from './comparison'
import { BASELINE, EXPERIMENT, must, OTHER_REALM, REALM, rehash, row } from './fixtures'
import { memoryStore } from './harness'

const review = (change: Change = {}) => must(reviewComparison(REALM, comparison(change)))
const refusal = (parts: Comparison) => {
  const result = reviewComparison(REALM, parts)

  return result.ok ? null : result.error
}
// What still stands in the way of any comparison: no evaluator is protected, and 14 calls are 7 pairs.
const STANDING = ['evaluator-not-protected', 'too-many-calls']

test('a comparison that meets every rule here is blocked only by the missing evaluator and the pilot call cap', () => {
  const { verdict, blockers, outcome } = review()

  expect(verdict).toMatchObject({ outcome: 'qualified', reason: null, templates: 20 })
  expect(blockers).toEqual(STANDING)
  expect(outcome).toBe('invalid')
})

test('within the call cap, sound rows are still too few templates to qualify', () => {
  const found = review({
    scores: { rows: rowsOf(5) },
    receipt: { outcome: 'inconclusive', reason: 'too few templates', pairs: { improved: 5, regressed: 0, tied: 2, invalid: 0 } },
  })

  expect(found.blockers).toEqual(['evaluator-not-protected', 'not-qualified'])
  expect([found.outcome, found.verdict!.reason]).toEqual(['inconclusive', 'too-few-templates'])
})

const costly = (change: Partial<Side>): Row[] => rowsOf().map((r, i) => (i === 0 ? { ...r, candidate: { ...r.candidate, ...change } } : r))
const lost = (family: string, critical: boolean): Row[] => rowsOf().map(r => (r.family === family ? { ...r, critical, candidate: { ...r.candidate, pass: false } } : r))
const synthetic = { provenance: 'synthetic' } as const
const soft: Partial<Receipt> = { outcome: 'inconclusive', reason: 'exploratory' }

const BLOCKED: [string, Change, string[], Receipt['outcome']][] = [
  ['a run Stop cancelled', { experiment: { state: 'cancelled' } }, ['not-finished'], 'invalid'],
  ['an unknown model digest', { model: { digest: null } }, ['model-unknown'], 'invalid'],
  ['an unknown runtime', { model: { runtime: null } }, ['model-unknown'], 'invalid'],
  ['an unknown quantization', { model: { quantization: null } }, ['model-unknown'], 'invalid'],
  ['an unknown seed', { experiment: { seed: null } }, ['seed-unknown'], 'invalid'],
  ['a policy that asks for 19 templates', { policy: { minTemplates: 19 } }, ['policy-too-loose'], 'invalid'],
  ['a policy that asks for a 9% gain', { policy: { minGain: 0.09 } }, ['policy-too-loose'], 'invalid'],
  ['a policy that allows a 6% family loss', { policy: { maxFamilyLoss: 0.06 } }, ['policy-too-loose'], 'invalid'],
  ['a policy that allows 6% invalid pairs', { policy: { maxInvalid: 0.06 } }, ['policy-too-loose'], 'invalid'],
  ['a call past its time limit', { scores: { rows: costly({ ms: 60_001 }) } }, ['over-budget'], 'invalid'],
  ['an answer past its token limit', { scores: { rows: costly({ outputTokens: 1_025 }) } }, ['over-budget'], 'invalid'],
  ['a run past its total time', { experiment: { budget: { ...EXPERIMENT.budget, totalMs: 40_000 } } }, ['over-budget'], 'invalid'],
  ['a scored call whose time is unknown', { scores: { rows: costly({ ms: null }) } }, ['cost-unknown'], 'invalid'],
  ['a receipt that hides a lost pair', { scores: { rows: lost('stale-list', false) } }, ['receipt-disagrees', 'not-qualified'], 'invalid'],
  ['a receipt that hides a lost critical task', { scores: { rows: lost('guarded', true) } }, ['receipt-disagrees', 'not-qualified'], 'regressed'],
  ['a receipt that hides contamination', { scores: { contaminated: true } }, ['receipt-disagrees', 'not-qualified'], 'contaminated'],
  ['a receipt that says critical held with none tested', { scores: { rows: rowsOf().map(r => ({ ...r, critical: false })) } }, ['receipt-disagrees', 'not-qualified'], 'invalid'],
  ['a receipt whose totals are not the rows\' own', { receipt: { pairs: { improved: 21, regressed: 0, tied: 1, invalid: 0 } } }, ['receipt-disagrees'], 'invalid'],
  ['a receipt that only gets the critical state wrong', { receipt: soft, scores: { rows: rowsOf().map(r => ({ ...r, critical: false })) } }, ['receipt-disagrees', 'not-qualified'], 'invalid'],
  ['an evaluator that stays inconclusive', { receipt: soft }, ['not-qualified'], 'invalid'],
]
for (const [name, change, extra, outcome] of BLOCKED) {
  test(`${name} blocks activation and says so`, () => {
    const found = review(change)

    expect([...found.blockers].sort()).toEqual([...STANDING, ...extra].sort())
    expect(found.outcome).toBe(outcome)
  })
}

test('any synthetic part keeps a comparison from counting', () => {
  const run = { experiment: synthetic, receipt: { ...synthetic, ...soft }, scores: synthetic }
  for (const change of [run, { receipt: { ...synthetic, ...soft } }, { scores: synthetic }, { policy: synthetic }]) {
    expect(review(change).blockers).toContain('synthetic')
  }
})

test('a run with no policy or no scores is exploratory: its receipt shows, and it cannot qualify', () => {
  const free = comparison({ experiment: { evaluator: EXPERIMENT.evaluator }, receipt: soft })
  const { blockers, verdict, outcome } = must(reviewComparison(REALM, { ...free, policy: null, scores: null }))

  expect(blockers).toEqual(['evaluator-not-protected', 'no-policy', 'no-scores', 'not-qualified'])
  expect([verdict, outcome]).toEqual([null, 'inconclusive'])
  expect(must(reviewComparison(REALM, { ...comparison(), scores: null }))).toMatchObject({ outcome: 'inconclusive', verdict: null, families: [], costs: null })
})

// Same model, one declared lesson

const DELTAS: [string, Change][] = [
  ['another model', { candidate: { model: { ...BASELINE.model, name: 'bigger-coder' } } }],
  ['another prompt', { candidate: { prompt: 'Different prompt' } }],
  ['a lesson that was never supplied', { candidate: { lessons: [`sha256:${'0'.repeat(64)}`] } }],
  ['a lesson revoked since the run', { lesson: { state: 'rejected' } }],
]
for (const [name, change] of DELTAS) {
  test(`a candidate that differs by ${name} is refused, not scored`, () => {
    expect(refusal(comparison(change))?.code).toBe('invalid_field')
  })
}

// Tampering

test('a record changed after it was sealed is refused, whichever it is', () => {
  const parts = comparison()
  const edits: [string, Partial<Comparison>][] = [
    ['experiment', { experiment: { ...parts.experiment, seed: 'seed-2' } }],
    ['policy', { policy: { ...parts.policy, minTemplates: 2 } }],
    ['baseline', { baseline: { ...parts.baseline, prompt: 'x' } }],
    ['candidate', { candidate: { ...parts.candidate, prompt: 'x' } }],
    ['lesson', { lessons: [{ ...parts.lessons[0], text: 'x' }] }],
    ['receipt', { receipt: { ...parts.receipt, pairs: { ...parts.receipt.pairs, regressed: 1 } } }],
    ['scores', { scores: { ...parts.scores, rows: rowsOf(21) } }],
  ]
  for (const [name, edit] of edits) expect([name, refusal({ ...parts, ...edit })?.code]).toEqual([name, 'hash_mismatch'])
})

test('a sound record swapped in from another comparison is refused where the pin breaks', () => {
  const parts = comparison()
  const other = comparison({ policy: { minTemplates: 30 }, model: { digest: 'sha256:1111' } })
  const swaps: [Partial<Comparison>, string][] = [
    [{ policy: other.policy }, 'evaluator.policy'],
    [{ policy: null }, 'evaluator.policy'],
    [{ baseline: other.baseline }, 'baseline'],
    [{ candidate: other.candidate }, 'candidate'],
    [{ receipt: other.receipt }, 'manifest'],
    [{ scores: other.scores }, 'manifest'],
    [{ scores: rehash({ ...parts.scores, experiment: 'exp-other' }) }, 'experiment'],
    [{ scores: rehash({ ...parts.scores, receipt: other.receipt.hash }) }, 'receipt'],
  ]
  for (const [swap, field] of swaps) expect(refusal({ ...parts, ...swap })).toEqual({ code: 'invalid_field', field })
  expect(refusal({ ...parts, scores: rehash({ ...parts.scores, realm: OTHER_REALM }) })).toEqual({ code: 'wrong_realm', found: OTHER_REALM })
})

test('the scores of a synthetic run cannot relabel themselves', () => {
  const run = comparison({ experiment: synthetic, receipt: { ...synthetic, ...soft } })
  expect(refusal(run)).toEqual({ code: 'invalid_field', field: 'provenance' })
})

// What a person can look into

test('the review shows where the gain came from, per family and template, and what it cost', () => {
  const rows = [
    row('a1', false, true, { template: 't1' }), row('a2', false, false, { template: 't1' }), row('a3', true, null, { template: 't2' }),
    row('b1', true, false, { family: 'stale-list', template: 't1' }),
  ]
  const { families, costs } = review({ scores: { rows } })

  expect(families).toEqual([
    {
      family: 'late-reply', isTarget: true, gain: 0.5, pairs: { improved: 1, regressed: 0, tied: 1, invalid: 1 },
      templates: [
        { template: 't1', gain: 0.5, pairs: { improved: 1, regressed: 0, tied: 1, invalid: 0 } },
        { template: 't2', gain: null, pairs: { improved: 0, regressed: 0, tied: 0, invalid: 1 } },
      ],
    },
    { family: 'stale-list', isTarget: false, gain: -1, pairs: { improved: 0, regressed: 1, tied: 0, invalid: 0 }, templates: [{ template: 't1', gain: -1, pairs: { improved: 0, regressed: 1, tied: 0, invalid: 0 } }] },
  ])
  expect(costs).toEqual({ baseline: { ms: 3_600, outputTokens: 160 }, candidate: { ms: 4_000, outputTokens: 200 } })
  expect(review({ scores: { rows: costly({ ms: null }) } }).costs!.candidate).toEqual({ ms: null, outputTokens: 1_100 })
})

// From the store

const saved = async () => {
  const store = memoryStore()
  const parts = comparison()
  for (const record of [parts.experiment, parts.policy, parts.baseline, parts.candidate, ...parts.lessons, parts.receipt]) must(await store.put(record, null))

  return { store, parts, ids: idsOf(parts) }
}

test('scores are kept once they match their receipt, and the stored comparison reviews the same', async () => {
  const { store, parts, ids } = await saved()
  expect(await keepScores(store, REALM, ids, parts.scores)).toEqual({ ok: true, value: parts.scores })

  expect(await reviewExperimentUseCase(store, REALM, ids)).toEqual(reviewComparison(REALM, parts))
})

test('scores that are tampered with or for another receipt are refused and not kept', async () => {
  const { store, parts, ids } = await saved()
  const foreign = { ...parts.scores, receipt: `sha256:${'0'.repeat(64)}` }
  expect(await keepScores(store, REALM, ids, { ...parts.scores, contaminated: true })).toEqual({ ok: false, error: { code: 'hash_mismatch', found: parts.scores.hash } })
  expect(await keepScores(store, REALM, ids, { ...foreign, hash: must(recordHash(foreign)) })).toEqual({ ok: false, error: { code: 'invalid_field', field: 'receipt' } })
  expect(await store.get(REALM, 'scores', parts.scores.id)).toBe(null)
})

test('a stored comparison with a part missing names the part', async () => {
  const { store, ids } = await saved()
  for (const part of ['experiment', 'policy', 'baseline', 'candidate', 'receipt', 'scores'] as const) {
    expect(await reviewExperimentUseCase(store, REALM, { ...ids, [part]: 'nowhere' })).toEqual({ ok: false, error: { code: 'invalid_field', field: part } })
  }
  expect(await reviewExperimentUseCase(store, REALM, { ...ids, lessons: ['nowhere'] })).toEqual({ ok: false, error: { code: 'invalid_field', field: 'lessons' } })
})

test('a lesson rejected after the run stops the review', async () => {
  const { store, parts, ids } = await saved()
  must(await keepScores(store, REALM, ids, parts.scores))
  must(await store.put({ ...parts.lessons[0]!, state: 'rejected' }, 'eligible'))

  expect(await reviewExperimentUseCase(store, REALM, ids)).toEqual({ ok: false, error: { code: 'invalid_field', field: 'lessons' } })
})
