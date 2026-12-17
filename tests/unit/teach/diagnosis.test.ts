import { expect, test } from 'claude-code/testing'

import type { TeachError } from '../../../hooks/features/teach/domain/entities/teach_error'
import { type Attempt, type Cluster, type Diagnosis, diagnose, rankGaps } from '../../../hooks/features/teach/domain/services/diagnosis'
import { deepFreeze, must, without } from './fixtures'

const PROFILE = `sha256:${'ab'.repeat(32)}` as const
const OTHER_PROFILE = `sha256:${'cd'.repeat(32)}` as const

// Both causes that set an attempt aside ruled out, so only the rest can lead.
const RULED_OUT = { 'resource-runtime': 'no', 'benchmark-defect': 'no' } as const

// A graded miss: the details pane showed the older quest, and the model never saw the selection's state flow.
const MISSING_CONTEXT = deepFreeze<Attempt>({
  evidence: 'ev-ctx-1',
  provenance: 'observed',
  incident: 'details pane kept the older reply',
  family: 'selection-driven details pane',
  signature: 'shows the quest last selected',
  profile: PROFILE,
  severity: 'major',
  run: 'graded',
  causes: { ...RULED_OUT, 'missing-context': 'yes' },
})

// The same miss, but the context was in the fixture and never reached the run: the check is at fault.
const CONTEXT_NOT_DELIVERED = deepFreeze<Attempt>({
  ...MISSING_CONTEXT,
  evidence: 'ev-ctx-2',
  causes: { 'resource-runtime': 'no', 'benchmark-defect': 'yes', 'missing-context': 'yes' },
})

// The run itself failed (an agent error, a timeout), and nobody said why.
const RUNTIME_FAILED = deepFreeze<Attempt>({ ...MISSING_CONTEXT, evidence: 'ev-run-1', run: 'invalid', causes: {} })

// A failed run whose reviewer still thought context was missing.
const RUNTIME_FAILED_SAYS_CONTEXT = deepFreeze<Attempt>({ ...RUNTIME_FAILED, evidence: 'ev-run-2', causes: { 'missing-context': 'yes' } })

// A graded miss on a machine that ran out of memory, with context missing too.
const RESOURCE_ERROR = deepFreeze<Attempt>({
  ...MISSING_CONTEXT,
  evidence: 'ev-oom-1',
  causes: { 'resource-runtime': 'yes', 'benchmark-defect': 'no', 'missing-context': 'yes' },
})

// A graded miss where a test the change never touched broke, though a step was missed too.
const UNRELATED_BREAKAGE = deepFreeze<Attempt>({
  ...MISSING_CONTEXT,
  evidence: 'ev-break-1',
  causes: { 'resource-runtime': 'no', 'benchmark-defect': 'yes', 'missed-workflow-step': 'yes' },
})

// A graded miss with both repair causes ruled out and nothing supported.
const NOTHING_SUPPORTED = deepFreeze<Attempt>({ ...MISSING_CONTEXT, evidence: 'ev-unknown-1', causes: { ...RULED_OUT } })

// Context looked missing, but nothing independent checked the miss.
const UNVERIFIED_CONTEXT = deepFreeze<Attempt>({ ...MISSING_CONTEXT, evidence: 'ev-unverified-1', run: 'unverified' })

// Context looked missing on a graded run, but nobody ruled out an unrelated test breaking.
const BREAKAGE_NOT_RULED_OUT = deepFreeze<Attempt>({
  ...MISSING_CONTEXT,
  evidence: 'ev-open-1',
  causes: { 'resource-runtime': 'no', 'missing-context': 'yes' },
})

// Only the model's limits explain the miss.
const MODEL_LIMIT = deepFreeze<Attempt>({ ...MISSING_CONTEXT, evidence: 'ev-limit-1', causes: { ...RULED_OUT, 'model-limitation': 'yes' } })

const facts = (attempt: Attempt) => without(attempt, 'causes')
const refusal = (input: unknown): TeachError | null => {
  const result = diagnose(input as Attempt)

  return result.ok ? null : result.error
}
// A graded, observed missing-context miss of one gap, as one attempt of one incident.
const gap = (evidence: string, incident: string, change: Partial<Attempt> = {}): Diagnosis =>
  must(diagnose({ ...MISSING_CONTEXT, evidence, incident, ...change }))

// Missing context or an invalid run

test('a graded miss with missing context, and the runtime and the check ruled out, is a missing-context lesson', () => {
  expect(must(diagnose(MISSING_CONTEXT))).toEqual({
    ...facts(MISSING_CONTEXT),
    cause: 'missing-context',
    alternatives: ['ambiguous-requirement', 'missed-workflow-step', 'tool-misuse', 'missing-knowledge', 'model-limitation'],
    route: 'lesson',
    verify: [],
  })
})

test('the same miss whose context never reached the run is set aside as a benchmark defect, with missing context first among its alternatives', () => {
  expect(must(diagnose(CONTEXT_NOT_DELIVERED))).toEqual({
    ...facts(CONTEXT_NOT_DELIVERED),
    cause: 'benchmark-defect',
    alternatives: ['missing-context', 'ambiguous-requirement', 'missed-workflow-step', 'tool-misuse', 'missing-knowledge', 'model-limitation'],
    route: 'repair',
    verify: [],
  })
})

test('a run that failed with no cause named is set aside as a resource or runtime failure', () => {
  const d = must(diagnose(RUNTIME_FAILED))

  expect([d.cause, d.route, d.verify]).toEqual(['resource-runtime', 'repair', []])
  expect(d.alternatives).toEqual(['benchmark-defect', 'ambiguous-requirement', 'missing-context', 'missed-workflow-step', 'tool-misuse', 'missing-knowledge', 'model-limitation'])
})

test('a failed run that also says context was missing is still set aside, keeping missing context first among its alternatives', () => {
  const d = must(diagnose(RUNTIME_FAILED_SAYS_CONTEXT))

  expect([d.cause, d.route]).toEqual(['resource-runtime', 'repair'])
  expect(d.alternatives[0]).toBe('missing-context')
})

test('a failed run with the runtime ruled out is set aside as a benchmark defect', () => {
  const d = must(diagnose({ ...RUNTIME_FAILED, causes: { 'resource-runtime': 'no' } }))

  expect([d.cause, d.route]).toEqual(['benchmark-defect', 'repair'])
})

test('a failed run with both repair causes ruled out asks for a check and is never learned from', () => {
  const d = must(diagnose({ ...RUNTIME_FAILED, causes: { ...RULED_OUT, 'missing-context': 'yes' } }))

  expect([d.cause, d.route]).toEqual(['unknown', 'verify'])
  expect(d.verify).toEqual(['verification', 'ambiguous-requirement', 'missed-workflow-step', 'tool-misuse', 'missing-knowledge', 'model-limitation'])
  expect(d.alternatives[0]).toBe('missing-context')
})

test('a graded miss with a resource error is set aside whatever else the evidence supports', () => {
  const d = must(diagnose(RESOURCE_ERROR))

  expect([d.cause, d.route, d.verify]).toEqual(['resource-runtime', 'repair', []])
  expect(d.alternatives[0]).toBe('missing-context')
})

test('when both repair causes are supported, the resource error leads and the benchmark defect is kept', () => {
  const d = must(diagnose({ ...MISSING_CONTEXT, causes: { 'resource-runtime': 'yes', 'benchmark-defect': 'yes', 'missing-context': 'yes' } }))

  expect([d.cause, d.route]).toEqual(['resource-runtime', 'repair'])
  expect(d.alternatives.slice(0, 2)).toEqual(['benchmark-defect', 'missing-context'])
})

test('only the missing-context miss ranks: the context that never arrived, the failed runs and the resource error never do', () => {
  const diagnoses = [MISSING_CONTEXT, CONTEXT_NOT_DELIVERED, RUNTIME_FAILED, RUNTIME_FAILED_SAYS_CONTEXT, RESOURCE_ERROR].map(a => must(diagnose(a)))
  const ranked = rankGaps(diagnoses)

  expect(ranked).toHaveLength(1)
  expect(ranked[0]).toMatchObject({ causes: ['missing-context'], incidents: 1, attempts: 1, evidence: ['ev-ctx-1'] })
})

// Unrelated test breakage

test('a graded miss where an unrelated test broke is set aside as a benchmark defect and never ranks', () => {
  const d = must(diagnose(UNRELATED_BREAKAGE))

  expect([d.cause, d.route, d.verify]).toEqual(['benchmark-defect', 'repair', []])
  expect(d.alternatives[0]).toBe('missed-workflow-step')
  expect(rankGaps([d])).toEqual([])
})

// Unknown asks for a check

test('a graded miss that supports no cause is unknown and asks to settle every cause left open', () => {
  const d = must(diagnose(NOTHING_SUPPORTED))
  const open = ['ambiguous-requirement', 'missing-context', 'missed-workflow-step', 'tool-misuse', 'missing-knowledge', 'model-limitation']

  expect([d.cause, d.route]).toEqual(['unknown', 'verify'])
  expect(d.verify).toEqual(open)
  expect(d.alternatives).toEqual(open)
})

test('a graded miss with no cause stated at all asks to settle all eight', () => {
  const d = must(diagnose({ ...MISSING_CONTEXT, causes: {} }))

  expect([d.cause, d.route]).toEqual(['unknown', 'verify'])
  expect(d.verify).toEqual([
    'resource-runtime',
    'benchmark-defect',
    'ambiguous-requirement',
    'missing-context',
    'missed-workflow-step',
    'tool-misuse',
    'missing-knowledge',
    'model-limitation',
  ])
})

test('an unverified miss with missing context is unknown and asks first for an independent check', () => {
  const d = must(diagnose(UNVERIFIED_CONTEXT))

  expect([d.cause, d.route]).toEqual(['unknown', 'verify'])
  expect(d.verify).toEqual(['verification', 'ambiguous-requirement', 'missed-workflow-step', 'tool-misuse', 'missing-knowledge', 'model-limitation'])
  expect(d.alternatives[0]).toBe('missing-context')
})

test('a graded miss with missing context but the check not ruled out asks whether an unrelated test broke', () => {
  const d = must(diagnose(BREAKAGE_NOT_RULED_OUT))

  expect([d.cause, d.route]).toEqual(['unknown', 'verify'])
  expect(d.verify).toContain('benchmark-defect')
  expect(d.verify).not.toContain('verification')
  expect(d.alternatives[0]).toBe('missing-context')
})

test('a graded miss that rules out every cause asks for a general check', () => {
  const causes = {
    ...RULED_OUT,
    'ambiguous-requirement': 'no',
    'missing-context': 'no',
    'missed-workflow-step': 'no',
    'tool-misuse': 'no',
    'missing-knowledge': 'no',
    'model-limitation': 'no',
  } as const
  const d = must(diagnose({ ...MISSING_CONTEXT, causes }))

  expect([d.cause, d.route, d.verify, d.alternatives]).toEqual(['unknown', 'verify', ['verification'], []])
})

test('unknown misses never rank', () => {
  const unknowns = [NOTHING_SUPPORTED, UNVERIFIED_CONTEXT, BREAKAGE_NOT_RULED_OUT].map(a => must(diagnose(a)))

  expect(unknowns.map(d => d.route)).toEqual(['verify', 'verify', 'verify'])
  expect(rankGaps(unknowns)).toEqual([])
})

// Held and precedence

test('a graded miss only a model limitation explains is held, and never ranks', () => {
  const d = must(diagnose(MODEL_LIMIT))

  expect([d.cause, d.route, d.verify]).toEqual(['model-limitation', 'hold', []])
  expect(rankGaps([d])).toEqual([])
})

test('when ambiguous requirement and missing context are both supported, the ambiguous requirement leads and missing context stays an alternative', () => {
  const d = must(diagnose({ ...MISSING_CONTEXT, causes: { ...RULED_OUT, 'missing-context': 'yes', 'ambiguous-requirement': 'yes' } }))

  expect([d.cause, d.route]).toEqual(['ambiguous-requirement', 'lesson'])
  expect(d.alternatives[0]).toBe('missing-context')
})

test('a cause ruled out is never offered as an alternative', () => {
  const d = must(diagnose({ ...MISSING_CONTEXT, causes: { ...RULED_OUT, 'missing-context': 'yes', 'tool-misuse': 'no' } }))

  expect(d.alternatives).toEqual(['ambiguous-requirement', 'missed-workflow-step', 'missing-knowledge', 'model-limitation'])
})

// Retries don't inflate rank

const RETRIED = ['ev-a-1', 'ev-a-2', 'ev-a-3'].map(ev => gap(ev, 'incident a', { signature: 'a retried gap' }))
const TWO_INCIDENTS = [gap('ev-b-1', 'incident b1', { signature: 'b two incidents' }), gap('ev-b-2', 'incident b2', { signature: 'b two incidents' })]

test('one incident attempted three times ranks below two incidents of the same severity and quality', () => {
  const ranked = rankGaps([...RETRIED, ...TWO_INCIDENTS])

  expect(ranked.map(c => [c.signature, c.incidents, c.attempts])).toEqual([
    ['b two incidents', 2, 2],
    ['a retried gap', 1, 3],
  ])
})

test('more retries of the same incident change only its attempts and the evidence it lists', () => {
  const before = rankGaps([...RETRIED, ...TWO_INCIDENTS])
  const more = ['ev-a-4', 'ev-a-5', 'ev-a-6'].map(ev => gap(ev, 'incident a', { signature: 'a retried gap' }))
  const after = rankGaps([...RETRIED, ...more, ...TWO_INCIDENTS])
  const ranking = (c: Cluster) => ({ ...c, attempts: 0, evidence: [] })

  expect(after.map(ranking)).toEqual(before.map(ranking))
  expect(after[1]?.attempts).toBe(6)
  expect(after[1]?.evidence).toEqual(['ev-a-1', 'ev-a-2', 'ev-a-3', 'ev-a-4', 'ev-a-5', 'ev-a-6'])
})

test('ten attempts of one incident still rank below two incidents', () => {
  const tenTimes = Array.from({ length: 10 }, (_, i) => gap(`ev-a-${i + 1}`, 'incident a', { signature: 'a retried gap' }))
  const ranked = rankGaps([...tenTimes, ...TWO_INCIDENTS])

  expect(ranked.map(c => [c.signature, c.incidents, c.attempts])).toEqual([
    ['b two incidents', 2, 2],
    ['a retried gap', 1, 10],
  ])
})

test("a critical retry of a minor incident leaves its gap's severity and place unchanged", () => {
  const minor = gap('ev-y-1', 'y1', { signature: 'a minor incident', severity: 'minor' })
  const major = gap('ev-z-1', 'z1', { signature: 'b major incident', severity: 'major' })
  const criticalRetry = gap('ev-y-2', 'y1', { signature: 'a minor incident', severity: 'critical' })
  const ranked = rankGaps([minor, criticalRetry, major])

  expect(ranked.map(c => [c.signature, c.severity])).toEqual([
    ['b major incident', 'major'],
    ['a minor incident', 'minor'],
  ])
})

test("an observed retry of a synthetic incident leaves its gap's quality and place unchanged", () => {
  const synthetic = gap('ev-y-1', 'y1', { signature: 'a synthetic incident', provenance: 'synthetic' })
  const reported = gap('ev-z-1', 'z1', { signature: 'b reported incident', provenance: 'user-reported' })
  const observedRetry = gap('ev-y-2', 'y1', { signature: 'a synthetic incident', provenance: 'observed' })
  const ranked = rankGaps([synthetic, observedRetry, reported])

  expect(ranked.map(c => [c.signature, c.quality])).toEqual([
    ['b reported incident', 'user-reported'],
    ['a synthetic incident', 'synthetic'],
  ])
})

test("a retry with a cheaper cause doesn't win the cost tiebreak", () => {
  const toolMisuse = gap('ev-y-1', 'y1', { signature: 'a tool misuse', causes: { ...RULED_OUT, 'tool-misuse': 'yes' } })
  const missedStep = gap('ev-z-1', 'z1', { signature: 'b missed step', causes: { ...RULED_OUT, 'missed-workflow-step': 'yes' } })
  const cheaperRetry = gap('ev-y-2', 'y1', { signature: 'a tool misuse', causes: { ...RULED_OUT, 'ambiguous-requirement': 'yes' } })
  const ranked = rankGaps([toolMisuse, cheaperRetry, missedStep])

  expect(ranked.map(c => [c.signature, c.cost])).toEqual([
    ['b missed step', 'missed-workflow-step'],
    ['a tool misuse', 'tool-misuse'],
  ])
  expect(ranked[1]?.causes).toEqual(['ambiguous-requirement', 'tool-misuse'])
})

test('a weaker retry lowers its incident: a minor, synthetic retry of a critical, observed incident', () => {
  const [cluster] = rankGaps([
    gap('ev-y-1', 'y1', { severity: 'critical', provenance: 'observed' }),
    gap('ev-y-2', 'y1', { severity: 'minor', provenance: 'synthetic' }),
  ])

  expect([cluster?.severity, cluster?.quality]).toEqual(['minor', 'synthetic'])
})

test('a gap takes its best incident on each key, each incident at its weakest attempt', () => {
  const [cluster] = rankGaps([
    gap('ev-y-1', 'y1', { severity: 'critical' }),
    gap('ev-y-2', 'y1', { severity: 'minor' }),
    gap('ev-z-1', 'z1', { severity: 'major' }),
  ])

  expect([cluster?.severity, cluster?.incidents, cluster?.attempts]).toEqual(['major', 2, 3])
})

test("a gap's severity and quality can come from different incidents", () => {
  const [cluster] = rankGaps([
    gap('ev-y-1', 'incident a', { severity: 'major', provenance: 'synthetic' }),
    gap('ev-z-1', 'incident b', { severity: 'minor', provenance: 'observed' }),
  ])

  expect([cluster?.severity, cluster?.quality]).toEqual(['major', 'observed'])
})

test('the same diagnosis passed twice counts once', () => {
  const d = gap('ev-c-1', 'incident c')

  expect(rankGaps([d, d])).toEqual(rankGaps([d]))
  expect(rankGaps([d, d])[0]).toMatchObject({ incidents: 1, attempts: 1, evidence: ['ev-c-1'] })
})

test("the diagnoses' order doesn't change the ranking", () => {
  const mixed = [
    ...RETRIED,
    ...TWO_INCIDENTS,
    gap('ev-d-1', 'incident d', { signature: 'critical gap', severity: 'critical', provenance: 'synthetic' }),
    gap('ev-e-1', 'incident e', { signature: 'tool gap', causes: { ...RULED_OUT, 'tool-misuse': 'yes' } }),
    gap('ev-e-2', 'incident e2', { signature: 'tool gap', causes: { ...RULED_OUT, 'ambiguous-requirement': 'yes' }, provenance: 'user-reported' }),
    must(diagnose(RUNTIME_FAILED)),
  ]
  const ranked = rankGaps(mixed)

  expect(rankGaps([...mixed].reverse())).toEqual(ranked)
  expect(rankGaps([...mixed.slice(3), ...mixed.slice(0, 3)])).toEqual(ranked)
  expect(ranked.map(c => c.signature)).toEqual(['critical gap', 'tool gap', 'b two incidents', 'a retried gap'])
})

// Ranking order

test('a more severe gap ranks above one with more incidents', () => {
  const ranked = rankGaps([
    gap('ev-f-1', 'f1', { signature: 'a minor gap', severity: 'minor' }),
    gap('ev-f-2', 'f2', { signature: 'a minor gap', severity: 'minor' }),
    gap('ev-f-3', 'f3', { signature: 'a minor gap', severity: 'minor' }),
    gap('ev-g-1', 'g1', { signature: 'b critical gap', severity: 'critical' }),
  ])

  expect(ranked.map(c => c.signature)).toEqual(['b critical gap', 'a minor gap'])
})

test('more incidents rank above better evidence', () => {
  const ranked = rankGaps([
    gap('ev-h-1', 'h1', { signature: 'a observed once', provenance: 'observed' }),
    gap('ev-i-1', 'i1', { signature: 'b synthetic twice', provenance: 'synthetic' }),
    gap('ev-i-2', 'i2', { signature: 'b synthetic twice', provenance: 'synthetic' }),
  ])

  expect(ranked.map(c => c.signature)).toEqual(['b synthetic twice', 'a observed once'])
})

test('observed evidence ranks above user-reported, and user-reported above synthetic', () => {
  const ranked = rankGaps([
    gap('ev-j-1', 'j1', { signature: 'a synthetic', provenance: 'synthetic' }),
    gap('ev-k-1', 'k1', { signature: 'b user-reported', provenance: 'user-reported' }),
    gap('ev-l-1', 'l1', { signature: 'c observed', provenance: 'observed' }),
  ])

  expect(ranked.map(c => [c.signature, c.quality])).toEqual([
    ['c observed', 'observed'],
    ['b user-reported', 'user-reported'],
    ['a synthetic', 'synthetic'],
  ])
})

test('better evidence ranks above a cheaper cause', () => {
  const ranked = rankGaps([
    gap('ev-m-1', 'm1', { signature: 'a cheap but reported', provenance: 'user-reported', causes: { ...RULED_OUT, 'ambiguous-requirement': 'yes' } }),
    gap('ev-n-1', 'n1', { signature: 'b costly but observed', provenance: 'observed', causes: { ...RULED_OUT, 'missing-knowledge': 'yes' } }),
  ])

  expect(ranked.map(c => c.signature)).toEqual(['b costly but observed', 'a cheap but reported'])
})

test('with severity, incidents and evidence equal, the gap with the cheaper cause ranks first', () => {
  const ranked = rankGaps([
    gap('ev-o-1', 'o1', { signature: 'a knowledge', causes: { ...RULED_OUT, 'missing-knowledge': 'yes' } }),
    gap('ev-p-1', 'p1', { signature: 'b tool', causes: { ...RULED_OUT, 'tool-misuse': 'yes' } }),
    gap('ev-q-1', 'q1', { signature: 'c ambiguous', causes: { ...RULED_OUT, 'ambiguous-requirement': 'yes' } }),
  ])

  expect(ranked.map(c => [c.signature, c.cost])).toEqual([
    ['c ambiguous', 'ambiguous-requirement'],
    ['b tool', 'tool-misuse'],
    ['a knowledge', 'missing-knowledge'],
  ])
})

test('a gap is as severe as its most severe incident', () => {
  const ranked = rankGaps([
    gap('ev-r-1', 'r1', { signature: 'a mixed', severity: 'minor' }),
    gap('ev-r-2', 'r2', { signature: 'a mixed', severity: 'critical' }),
    gap('ev-r-3', 'r3', { signature: 'a mixed', severity: 'major' }),
    gap('ev-s-1', 's1', { signature: 'b major', severity: 'major' }),
  ])

  expect(ranked.map(c => [c.signature, c.severity])).toEqual([
    ['a mixed', 'critical'],
    ['b major', 'major'],
  ])
})

test("a gap's evidence quality is its best provenance", () => {
  const [reported] = rankGaps([gap('ev-t-1', 't1', { provenance: 'synthetic' }), gap('ev-t-2', 't2', { provenance: 'user-reported' })])
  const [observed] = rankGaps([gap('ev-u-1', 'u1', { provenance: 'synthetic' }), gap('ev-u-2', 'u2', { provenance: 'observed' })])

  expect([reported?.quality, observed?.quality]).toEqual(['user-reported', 'observed'])
})

test("a gap keeps every member's cause in table order, and the alternatives none of them lead with", () => {
  const [cluster] = rankGaps([
    gap('ev-v-1', 'v1'),
    gap('ev-v-2', 'v2', { causes: { ...RULED_OUT, 'ambiguous-requirement': 'yes', 'missing-context': 'yes' } }),
  ])

  expect(cluster?.causes).toEqual(['ambiguous-requirement', 'missing-context'])
  expect(cluster?.alternatives).toEqual(['missed-workflow-step', 'tool-misuse', 'missing-knowledge', 'model-limitation'])
})

test('the same family and signature under another profile, or none, is a separate gap', () => {
  const ranked = rankGaps([gap('ev-w-1', 'w1'), gap('ev-w-2', 'w2', { profile: OTHER_PROFILE }), gap('ev-w-3', 'w3', { profile: null })])

  expect(ranked).toHaveLength(3)
  expect(new Set(ranked.map(c => c.profile))).toEqual(new Set([PROFILE, OTHER_PROFILE, null]))
  expect(ranked.every(c => c.incidents === 1)).toBe(true)
})

test('family and signature never run together: "a b" with "c" is not "a" with "b c"', () => {
  const ranked = rankGaps([gap('ev-x-1', 'x1', { family: 'a b', signature: 'c' }), gap('ev-x-2', 'x2', { family: 'a', signature: 'b c' })])

  expect(ranked).toHaveLength(2)
})

test('no diagnoses rank to no gaps', () => {
  expect(rankGaps([])).toEqual([])
})

// Validation

test('an unpinned profile and a sha256 hash of 64 hex digits are both accepted', () => {
  expect(must(diagnose({ ...MISSING_CONTEXT, profile: null })).profile).toBeNull()
  expect(must(diagnose({ ...MISSING_CONTEXT, profile: `sha256:${'0123456789abcdef'.repeat(4)}` })).cause).toBe('missing-context')
})

test('an incident, family and signature of exactly 512 bytes are accepted', () => {
  const name = `${'é'.repeat(255)}ab`

  expect(must(diagnose({ ...MISSING_CONTEXT, incident: name, family: name, signature: name })).route).toBe('lesson')
})

test('every fact may be stated for every cause', () => {
  const causes = { ...RULED_OUT, 'ambiguous-requirement': 'unknown', 'missing-context': 'yes', 'missed-workflow-step': 'no', 'tool-misuse': 'unknown', 'missing-knowledge': 'no', 'model-limitation': 'unknown' } as const

  expect(must(diagnose({ ...MISSING_CONTEXT, causes })).alternatives).toEqual(['ambiguous-requirement', 'tool-misuse', 'model-limitation'])
})

const LONG = 'a'.repeat(513)
const ACCENTS = 'é'.repeat(257)

const REFUSED: [string, unknown, string][] = [
  ['an evidence id with capitals is refused on evidence', { ...MISSING_CONTEXT, evidence: 'Ev-1' }, 'evidence'],
  ['an evidence id that is a path is refused on evidence', { ...MISSING_CONTEXT, evidence: '../ev-1' }, 'evidence'],
  ['an evidence id of 65 characters is refused on evidence', { ...MISSING_CONTEXT, evidence: 'e'.repeat(65) }, 'evidence'],
  ['an empty evidence id is refused on evidence', { ...MISSING_CONTEXT, evidence: '' }, 'evidence'],
  ['an evidence id that is a number is refused on evidence', { ...MISSING_CONTEXT, evidence: 1 }, 'evidence'],

  ['a provenance of "guessed" is refused on provenance', { ...MISSING_CONTEXT, provenance: 'guessed' }, 'provenance'],
  ['an attempt with no provenance is refused on provenance', without(MISSING_CONTEXT, 'provenance'), 'provenance'],

  ['an incident of only spaces is refused on incident', { ...MISSING_CONTEXT, incident: '   ' }, 'incident'],
  ['an incident of 513 bytes is refused on incident', { ...MISSING_CONTEXT, incident: LONG }, 'incident'],
  ['an incident of 257 accented letters (514 bytes) is refused on incident', { ...MISSING_CONTEXT, incident: ACCENTS }, 'incident'],
  ['an incident that is a number is refused on incident', { ...MISSING_CONTEXT, incident: 7 }, 'incident'],

  ['an empty family is refused on family', { ...MISSING_CONTEXT, family: '' }, 'family'],
  ['a family of 513 bytes is refused on family', { ...MISSING_CONTEXT, family: LONG }, 'family'],

  ['a signature of only a tab is refused on signature', { ...MISSING_CONTEXT, signature: '\t' }, 'signature'],
  ['a signature of 257 accented letters is refused on signature', { ...MISSING_CONTEXT, signature: ACCENTS }, 'signature'],
  ['a null signature is refused on signature', { ...MISSING_CONTEXT, signature: null }, 'signature'],

  ['a profile hash in capitals is refused on profile', { ...MISSING_CONTEXT, profile: `sha256:${'AB'.repeat(32)}` }, 'profile'],
  ['a profile hash of 4 hex digits is refused on profile', { ...MISSING_CONTEXT, profile: 'sha256:0f0f' }, 'profile'],
  ['a profile hash without its sha256: prefix is refused on profile', { ...MISSING_CONTEXT, profile: 'ab'.repeat(32) }, 'profile'],
  ['an attempt with no profile key is refused on profile, since unpinned is null', without(MISSING_CONTEXT, 'profile'), 'profile'],

  ['a severity of "blocker" is refused on severity', { ...MISSING_CONTEXT, severity: 'blocker' }, 'severity'],
  ['a severity of "Major" is refused on severity', { ...MISSING_CONTEXT, severity: 'Major' }, 'severity'],
  ['a run of "passed" is refused on run', { ...MISSING_CONTEXT, run: 'passed' }, 'run'],
  ['an attempt with no run is refused on run', without(MISSING_CONTEXT, 'run'), 'run'],

  ['a cause the table does not know is refused on causes', { ...MISSING_CONTEXT, causes: { 'bad-luck': 'yes' } }, 'causes'],
  ['a fact of "maybe" is refused on causes', { ...MISSING_CONTEXT, causes: { 'missing-context': 'maybe' } }, 'causes'],
  ['a fact of true is refused on causes', { ...MISSING_CONTEXT, causes: { 'missing-context': true } }, 'causes'],
  ['causes as an array are refused on causes', { ...MISSING_CONTEXT, causes: ['missing-context'] }, 'causes'],
  ['null causes are refused on causes', { ...MISSING_CONTEXT, causes: null }, 'causes'],
  ['causes as a string are refused on causes', { ...MISSING_CONTEXT, causes: 'missing-context' }, 'causes'],
  ['an attempt with no causes is refused on causes', without(MISSING_CONTEXT, 'causes'), 'causes'],

  ['null is not an attempt', null, '$'],
  ['undefined is not an attempt', undefined, '$'],
  ['a string is not an attempt', JSON.stringify(MISSING_CONTEXT), '$'],
  ['a number is not an attempt', 42, '$'],
  ['an array is not an attempt', [MISSING_CONTEXT], '$'],
]

for (const [behaviour, input, field] of REFUSED) {
  test(behaviour, () => {
    expect(refusal(input)).toEqual({ code: 'invalid_field', field })
  })
}

test('a "__proto__" cause from JSON is refused, not read as the causes it carries', () => {
  const causes: unknown = JSON.parse('{"__proto__":{"missing-context":"yes"},"resource-runtime":"no","benchmark-defect":"no"}')

  expect(refusal({ ...MISSING_CONTEXT, causes })).toEqual({ code: 'invalid_field', field: 'causes' })
})
