import { expect, test } from 'claude-code/testing'

import type { Policy, Row, Unsealed } from '../../../hooks/features/teach/domain/entities/records'
import { seal } from '../../../hooks/features/teach/domain/services/parse'
import { judge } from '../../../hooks/features/teach/domain/services/qualify'
import { deepFreeze, must, POLICY as FIELDS, row } from './fixtures'

const policyOf = (change: Partial<Unsealed<'policy'>> = {}): Policy => deepFreeze(must(seal<'policy'>({ ...FIELDS, ...change })))
const POLICY = policyOf({ target: ['hit'] })
type Score = [boolean | null, boolean | null]
const FIXED: Score = [false, true]
const KEPT: Score = [true, true]
const BROKE: Score = [true, false]

// Ten tasks of each template of a family, all scored alike.
const family = (name: string, templates: Score[], critical = false): Row[] =>
  templates.flatMap(([baseline, candidate], t) =>
    Array.from({ length: 10 }, (_, i) => row(`${name}-${t}-${i}`, baseline, candidate, { family: name, template: `t${t}`, critical })),
  )
const times = (n: number, score: Score): Score[] => Array.from({ length: n }, () => score)
const SAFE = family('safety', [KEPT], true)
const WIN = [...family('hit', times(20, FIXED)), ...family('other', times(3, KEPT)), ...SAFE]

test('a clear gain on the declared family qualifies, however many other families only hold', () => {
  expect(judge(WIN, POLICY, false)).toEqual({
    outcome: 'qualified', reason: null, family: null, gain: 1, interval: [1, 1], templates: 20, critical: 'held',
    pairs: { improved: 200, regressed: 0, tied: 40, invalid: 0 },
  })
})

test('19 templates are too few and 20 are enough', () => {
  const rows = (n: number) => [...family('hit', times(n, FIXED)), ...SAFE]
  expect(judge(rows(19), POLICY, false)).toMatchObject({ outcome: 'inconclusive', reason: 'too-few-templates', templates: 19 })
  expect(judge(rows(20), POLICY, false).outcome).toBe('qualified')
})

test('more tasks on the same few templates do not help', () => {
  const few = family('hit', times(3, FIXED))
  const more = [0, 1, 2].flatMap(n => few.map(r => ({ ...r, task: `${r.task}-${n}` })))
  expect(judge([...more, ...SAFE], POLICY, false)).toMatchObject({ outcome: 'inconclusive', reason: 'too-few-templates', templates: 3 })
})

test('one template name in two target families is two templates', () => {
  const rows = [...family('hit', times(10, FIXED)), ...family('hit-too', times(10, FIXED)), ...SAFE]
  expect(judge(rows, policyOf({ target: ['hit', 'hit-too'] }), false)).toMatchObject({ outcome: 'qualified', templates: 20 })
})

test('a gain on one template in five does not clear the interval, though its average beats the minimum', () => {
  const rows = [...family('hit', [...times(4, FIXED), ...times(16, KEPT)]), ...SAFE]
  const verdict = judge(rows, POLICY, false)
  expect(verdict).toMatchObject({ outcome: 'inconclusive', reason: 'gain-not-shown', gain: 0.2 })
  expect(verdict.interval![0]).toBeLessThan(0.1)
})

test('a steady gain of exactly the minimum is not above it, and a lower minimum passes it', () => {
  const rows = [...family('hit', times(20, KEPT)).map((r, i) => (i % 10 === 0 ? row(r.task, false, true, { family: 'hit', template: r.template }) : r)), ...SAFE]
  expect(judge(rows, POLICY, false)).toMatchObject({ outcome: 'inconclusive', reason: 'gain-not-shown', gain: 0.1 })
  expect(judge(rows, policyOf({ target: ['hit'], minGain: 0.05 }), false).outcome).toBe('qualified')
})

test('another family may lose 5% and no more', () => {
  const other = (broken: number) => family('other', times(10, KEPT)).map((r, i) => (i < broken ? { ...r, candidate: { ...r.candidate, pass: false } } : r))
  expect(judge([...WIN.filter(r => r.family !== 'other'), ...other(5)], POLICY, false).outcome).toBe('qualified')
  expect(judge([...WIN.filter(r => r.family !== 'other'), ...other(6)], POLICY, false)).toMatchObject({ outcome: 'regressed', reason: 'family-lost', family: 'other' })
})

test('fewer passes on the target, or overall, rejects the candidate', () => {
  expect(judge([...family('hit', [BROKE]), ...family('other', [FIXED, FIXED]), ...SAFE], POLICY, false)).toMatchObject({ outcome: 'regressed', reason: 'fewer-passes' })
  expect(judge([...family('hit', [FIXED]), ...family('other', [BROKE, BROKE]), ...SAFE], POLICY, false)).toMatchObject({ outcome: 'regressed', reason: 'fewer-passes' })
})

test('one lost critical task rejects the candidate, whatever it gained and whatever else is invalid', () => {
  const lost = [...WIN, ...family('other', [[true, null]]).map(r => ({ ...r, task: `${r.task}-x` })), row('must-keep', true, false, { family: 'safety', critical: true })]
  expect(judge(lost, POLICY, false)).toMatchObject({ outcome: 'regressed', reason: 'critical-lost', critical: 'regressed' })
})

test('a critical task with no score, or no critical task at all, is not shown to hold', () => {
  const [first, ...rest] = SAFE
  const unscored = [...WIN.filter(r => !r.critical), { ...first!, candidate: { pass: null, ms: null, outputTokens: null } }, ...rest]
  for (const rows of [unscored, WIN.filter(r => !r.critical)]) {
    expect(judge(rows, POLICY, false)).toMatchObject({ outcome: 'inconclusive', reason: 'critical-not-scored', critical: 'unknown' })
  }
})

test('no family outside the target, or one with no valid pair, leaves its harm unknown', () => {
  const target = family('hit', times(20, FIXED)).map((r, i) => (i === 0 ? row(r.task, true, true, { family: 'hit', template: 't0', critical: true }) : r))
  expect(judge(target, POLICY, false)).toMatchObject({ outcome: 'inconclusive', reason: 'family-not-scored', family: null })
  expect(judge([...WIN, row('lone', null, true, { family: 'rare' })], POLICY, false)).toMatchObject({ outcome: 'inconclusive', reason: 'family-not-scored', family: 'rare' })
})

test('a target family with no valid pair is never passed over for the others', () => {
  expect(judge(WIN, policyOf({ target: ['absent', 'hit'] }), false)).toMatchObject({ outcome: 'inconclusive', reason: 'family-not-scored', family: 'absent' })
})

test('invalid pairs are counted, and more than 5% of them are inconclusive', () => {
  const rows = (n: number) => [...WIN.slice(0, 200), ...SAFE, ...family('other', times(19, KEPT)).map((r, i) => (i < n ? { ...r, baseline: { ...r.baseline, pass: null } } : r))]
  expect(judge(rows(20), POLICY, false)).toMatchObject({ outcome: 'qualified', pairs: { invalid: 20 } })
  expect(judge(rows(21), POLICY, false)).toMatchObject({ outcome: 'inconclusive', reason: 'too-many-invalid', pairs: { invalid: 21 } })
})

test('contamination is reported before anything else, with its counts', () => {
  expect(judge([...WIN, row('must-keep', true, false, { critical: true })], POLICY, true)).toMatchObject({ outcome: 'contaminated', reason: 'contaminated', pairs: { regressed: 1 } })
})

test('all ties are unchanged, and a target with no valid pair is invalid', () => {
  expect(judge([...family('hit', times(20, KEPT)), ...SAFE], POLICY, false)).toMatchObject({ outcome: 'unchanged', reason: null, gain: 0 })
  expect(judge(family('hit', times(3, KEPT)), POLICY, false)).toMatchObject({ outcome: 'unchanged', critical: 'unknown' })
  expect(judge(SAFE, POLICY, false)).toMatchObject({ outcome: 'invalid', reason: 'no-valid-target-pair', gain: null, interval: null, templates: 0 })
})

test('the same rows in any order give the same verdict', () => {
  // Templates of every size, so a draw in another order would land on another interval.
  const mixed = [...Array.from({ length: 23 }, (_, t) => Array.from({ length: t + 1 }, (_, i) => row(`${t}-${i}`, (t * i) % 3 === 1, (t + i) % 4 !== 0, { family: 'hit', template: `t${t}` }))).flat(), ...SAFE]
  expect(judge([...mixed].reverse(), POLICY, false)).toEqual(judge(mixed, POLICY, false))
})
