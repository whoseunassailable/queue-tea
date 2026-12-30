import { PROTECTED_EVALUATORS } from '../constants/limits'
import { POLICY_FLOOR } from '../constants/qualification'
import type { Experiment, Lesson, Outcome, Policy, Receipt, Row, Scores } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import { checkRunLessons } from './candidate'
import { parseRecord } from './parse'
import { deltaOf, groupBy, judge, pairsOf, type Verdict } from './qualify'
import { readScores, receiptOf } from './receipt'

// Why a comparison can't be approved. Codes only: the words a person reads
// come from the presentation's text file.
export type Blocker =
  | 'synthetic'
  | 'not-finished'
  | 'evaluator-not-protected'
  | 'model-unknown'
  | 'seed-unknown'
  | 'no-policy'
  | 'policy-too-loose'
  | 'no-scores'
  | 'too-many-calls'
  | 'over-budget'
  | 'cost-unknown'
  | 'receipt-disagrees'
  | 'not-qualified'

type Tally = { pairs: Receipt['pairs']; gain: number | null }
export type FamilyScore = Tally & { family: string; isTarget: boolean; templates: (Tally & { template: string })[] }
export type Cost = { ms: number | null; outputTokens: number | null }

export type Review = {
  // What the comparison may claim; 'qualified' only with no blockers.
  outcome: Outcome
  // Every reason it can't be approved, in Blocker's order. Empty means a person may approve it.
  blockers: Blocker[]
  // What the rows show under the policy, worked out here. Null without a policy or scores.
  verdict: Verdict | null
  families: FamilyScore[]
  costs: { baseline: Cost; candidate: Cost } | null
}

// The untrusted records of one comparison. policy and scores are null for an exploratory run.
export type Comparison = {
  experiment: unknown
  policy: unknown
  baseline: unknown
  candidate: unknown
  lessons: readonly unknown[]
  receipt: unknown
  scores: unknown
}

const SIDES = ['baseline', 'candidate'] as const
const METERS = ['ms', 'outputTokens'] as const

const tally = (rows: readonly Row[]): Tally => {
  const deltas = rows.map(deltaOf).filter(d => d !== null)

  return { pairs: pairsOf(rows), gain: deltas.length === 0 ? null : deltas.reduce((a, b) => a + b, 0) / deltas.length }
}

const familiesOf = (rows: readonly Row[], policy: Policy): FamilyScore[] =>
  [...groupBy(rows, r => r.family)].map(([family, list]) => ({
    family,
    isTarget: policy.target.includes(family),
    ...tally(list),
    templates: [...groupBy(list, r => r.template)].map(([template, own]) => ({ template, ...tally(own) })),
  }))

// A side's totals; one call that wasn't measured leaves its total unknown.
const costOf = (rows: readonly Row[], side: (typeof SIDES)[number]): Cost => {
  const total = (meter: (typeof METERS)[number]) => rows.reduce<number | null>((sum, r) => (sum === null || r[side][meter] === null ? null : sum + r[side][meter]), 0)

  return { ms: total('ms'), outputTokens: total('outputTokens') }
}

const isLoose = (policy: Policy): boolean =>
  policy.minTemplates < POLICY_FLOOR.minTemplates ||
  policy.minGain < POLICY_FLOOR.minGain ||
  policy.maxFamilyLoss > POLICY_FLOOR.maxFamilyLoss ||
  policy.maxInvalid > POLICY_FLOOR.maxInvalid

// The run against the limits its manifest pinned: two calls a pair, each and all within its caps.
const spending = (rows: readonly Row[], { budget }: Experiment): Blocker[] => {
  const calls = rows.flatMap(r => SIDES.map(side => r[side]))
  const isOver =
    calls.some(c => (c.ms ?? 0) > budget.callMs || (c.outputTokens ?? 0) > budget.outputTokens) ||
    calls.reduce((sum, c) => sum + (c.ms ?? 0), 0) > budget.totalMs
  const isUnknown = calls.some(c => c.pass !== null && (c.ms === null || c.outputTokens === null))

  return [...(calls.length > budget.calls ? ['too-many-calls' as const] : []), ...(isOver ? ['over-budget' as const] : []), ...(isUnknown ? ['cost-unknown' as const] : [])]
}

// An evaluator may be more cautious than the numbers, never less, and its totals must be the rows' own.
const disagrees = (receipt: Receipt, verdict: Verdict): boolean =>
  (['improved', 'regressed', 'tied', 'invalid'] as const).some(key => receipt.pairs[key] !== verdict.pairs[key]) ||
  receipt.critical !== verdict.critical ||
  (receipt.outcome !== verdict.outcome && !(verdict.outcome === 'qualified' && receipt.outcome === 'inconclusive'))

const claimOf = (receipt: Receipt, verdict: Verdict | null, blockers: readonly Blocker[]): Outcome => {
  const shown = verdict ?? receipt
  // Neither is softened by anything else that is wrong with the run.
  if (verdict?.outcome === 'contaminated' || verdict?.reason === 'critical-lost') return verdict.outcome
  if (blockers.some(b => b === 'receipt-disagrees' || b === 'too-many-calls' || b === 'over-budget')) return 'invalid'

  return shown.outcome === 'qualified' && blockers.length > 0 ? 'inconclusive' : shown.outcome
}

// Reads one stored comparison again from nothing: every record against its
// hash, every pin against the record it names, the candidate as the baseline
// plus one eligible lesson on the same model, and the verdict from the rows
// rather than from the receipt. A record that doesn't check out is an error;
// one that does but isn't enough is a blocker, and all of them are listed.
export const reviewComparison = (realm: string, input: Comparison): Result<Review> => {
  const run = parseRecord(input.experiment, realm, 'experiment')
  if (!run.ok) return run
  const experiment = run.value
  let policy: Policy | null = null
  if (input.policy !== null) {
    const read = parseRecord(input.policy, realm, 'policy')
    if (!read.ok) return read
    policy = read.value
  }
  if ((policy?.hash ?? null) !== experiment.evaluator.policy) return fail({ code: 'invalid_field', field: 'evaluator.policy' })
  const baseline = parseRecord(input.baseline, realm, 'profile')
  if (!baseline.ok) return baseline
  const candidate = parseRecord(input.candidate, realm, 'profile')
  if (!candidate.ok) return candidate
  const lessons: Lesson[] = []
  for (const lesson of input.lessons) {
    const read = parseRecord(lesson, realm, 'lesson')
    if (!read.ok) return read
    lessons.push(read.value)
  }
  // Finds both profiles by the hashes the experiment pinned, so another profile is refused here too.
  const delta = checkRunLessons(experiment, [baseline.value, candidate.value, ...lessons])
  if (!delta.ok) return delta
  const read = receiptOf(input.receipt, experiment)
  if (!read.ok) return read
  const receipt = read.value
  let scores: Scores | null = null
  if (input.scores !== null) {
    const sheet = readScores(input.scores, experiment, receipt)
    if (!sheet.ok) return sheet
    scores = sheet.value
  }

  const verdict = policy === null || scores === null ? null : judge(scores.rows, policy, scores.contaminated)
  const { model } = baseline.value
  const checks: [Blocker, boolean][] = [
    ['synthetic', [experiment, policy, baseline.value, candidate.value, ...lessons, receipt, scores].some(r => r?.provenance === 'synthetic')],
    ['not-finished', experiment.state !== 'finished'],
    ['evaluator-not-protected', !PROTECTED_EVALUATORS.includes(experiment.evaluator.origin)],
    ['model-unknown', [model.digest, model.runtime, model.quantization].includes(null)],
    ['seed-unknown', experiment.seed === null],
    ['no-policy', policy === null],
    ['policy-too-loose', policy !== null && isLoose(policy)],
    ['no-scores', scores === null],
  ]
  const blockers = checks.flatMap(([blocker, isHit]) => (isHit ? [blocker] : []))
  if (scores !== null) blockers.push(...spending(scores.rows, experiment))
  if (verdict !== null && disagrees(receipt, verdict)) blockers.push('receipt-disagrees')
  if (verdict?.outcome !== 'qualified' || receipt.outcome !== 'qualified') blockers.push('not-qualified')

  return {
    ok: true,
    value: {
      outcome: claimOf(receipt, verdict, blockers),
      blockers,
      verdict,
      families: policy === null || scores === null ? [] : familiesOf(scores.rows, policy),
      costs: scores === null ? null : { baseline: costOf(scores.rows, 'baseline'), candidate: costOf(scores.rows, 'candidate') },
    },
  }
}
