import { INTERVAL, RESAMPLES } from '../constants/qualification'
import type { Outcome, Policy, Receipt, Row } from '../entities/records'

// Codes only: the words a person reads come from the presentation's text file.
export type Why =
  | 'contaminated'
  | 'critical-lost'
  | 'no-valid-target-pair'
  | 'fewer-passes'
  | 'family-lost'
  | 'critical-not-scored'
  | 'family-not-scored'
  | 'too-many-invalid'
  | 'too-few-templates'
  | 'gain-not-shown'

export type Verdict = Pick<Receipt, 'pairs' | 'critical'> & {
  outcome: Outcome
  reason: Why | null
  // The family a family reason is about; null when no family outside the target was scored.
  family: string | null
  // Change in the pass rate on the target families, null when none of their pairs is valid.
  gain: number | null
  interval: readonly [number, number] | null
  // Templates of the target families with a valid pair.
  templates: number
}

const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0)
const mean = (list: readonly number[]): number => sum(list) / list.length

export const groupBy = <T>(list: readonly T[], keyOf: (item: T) => string): Map<string, T[]> => {
  const out = new Map<string, T[]>()
  for (const item of list) {
    const held = out.get(keyOf(item))
    if (held === undefined) out.set(keyOf(item), [item])
    else held.push(item)
  }

  return out
}

// 1 when the candidate fixed the task, -1 when it broke it, 0 for a tie, null when either side has no score.
export const deltaOf = ({ baseline, candidate }: Row): number | null =>
  baseline.pass === null || candidate.pass === null ? null : Number(candidate.pass) - Number(baseline.pass)

export const pairsOf = (rows: readonly Row[]): Receipt['pairs'] => {
  const count = (delta: number | null) => rows.filter(r => deltaOf(r) === delta).length

  return { improved: count(1), regressed: count(-1), tied: count(0), invalid: count(null) }
}

// mulberry32: small, seeded and the same everywhere, so a verdict can be worked out again.
const random = (seed: number) => {
  let a = seed >>> 0

  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)

    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

// The 95% interval of the gain per pair, drawing whole templates with
// replacement: tasks of one template pass or fail together, so more of them
// are not more evidence.
const intervalOf = (templates: readonly (readonly number[])[], seed: number): readonly [number, number] => {
  const next = random(seed)
  const gains = templates.map(sum)
  const drawn = Array.from({ length: RESAMPLES }, () => {
    let gain = 0
    let size = 0
    for (let i = 0; i < templates.length; i += 1) {
      const at = Math.floor(next() * templates.length)
      gain += gains[at]!
      size += templates[at]!.length
    }

    return gain / size
  }).sort((a, b) => a - b)
  const at = (q: number) => {
    const place = q * (drawn.length - 1)
    const below = Math.floor(place)
    const above = Math.min(below + 1, drawn.length - 1)

    return drawn[below]! + (drawn[above]! - drawn[below]!) * (place - below)
  }

  return [at(INTERVAL.low), at(INTERVAL.high)]
}

// What the rows show under a policy, and nothing else: 'qualified' here is
// about the numbers alone. services/review.ts decides whether they count.
export const judge = (rows: readonly Row[], policy: Policy, isContaminated: boolean): Verdict => {
  const pairs = pairsOf(rows)
  const valid = rows.flatMap(r => {
    const delta = deltaOf(r)

    return delta === null ? [] : [{ ...r, delta }]
  })
  const families = groupBy(valid, r => r.family)
  const isTarget = (family: string) => policy.target.includes(family)
  const critical = rows.filter(r => r.critical)
  const state = valid.some(r => r.critical && r.delta < 0)
    ? 'regressed'
    : critical.length > 0 && critical.every(r => deltaOf(r) !== null)
      ? 'held'
      : 'unknown'
  // Sorted, so the order the rows came in never changes the draw.
  const templates = [...groupBy(valid.filter(r => isTarget(r.family)), r => `${r.family}/${r.template}`)]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([, list]) => list.map(r => r.delta))
  const gain = templates.length === 0 ? null : mean(templates.flat())
  const interval = templates.length === 0 ? null : intervalOf(templates, policy.seed)
  const answer = (outcome: Outcome, reason: Why | null, family: string | null = null): Verdict => ({
    outcome, reason, family, pairs, critical: state, gain, interval, templates: templates.length,
  })

  if (isContaminated) return answer('contaminated', 'contaminated')
  // A confirmed critical loss rejects the candidate whatever else is invalid.
  if (state === 'regressed') return answer('regressed', 'critical-lost')
  if (gain === null || interval === null) return answer('invalid', 'no-valid-target-pair')
  if (pairs.improved < pairs.regressed || gain < 0) return answer('regressed', 'fewer-passes')
  for (const [family, list] of families) {
    if (-mean(list.map(r => r.delta)) > policy.maxFamilyLoss) return answer('regressed', 'family-lost', family)
  }
  if (pairs.invalid / rows.length > policy.maxInvalid) return answer('inconclusive', 'too-many-invalid')
  if (pairs.improved === 0 && pairs.regressed === 0) return answer('unchanged', null)
  if (state === 'unknown') return answer('inconclusive', 'critical-not-scored')
  const unscored = [...policy.target, ...rows.map(r => r.family)].find(family => !families.has(family))
  if (unscored !== undefined) return answer('inconclusive', 'family-not-scored', unscored)
  if ([...families.keys()].every(isTarget)) return answer('inconclusive', 'family-not-scored')
  if (templates.length < policy.minTemplates) return answer('inconclusive', 'too-few-templates')
  if (interval[0] <= policy.minGain) return answer('inconclusive', 'gain-not-shown')

  return answer('qualified', null)
}
