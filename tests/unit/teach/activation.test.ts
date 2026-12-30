import { expect, test } from 'claude-code/testing'

import type { Activation, Hash, Lesson } from '../../../hooks/features/teach/domain/entities/records'
import type { LearningStore } from '../../../hooks/features/teach/domain/repositories/learning_store'
import { activationId, standing } from '../../../hooks/features/teach/domain/services/activation'
import { seal } from '../../../hooks/features/teach/domain/services/parse'
import { activationUseCases, approve as approveForReal } from '../../../hooks/features/teach/domain/usecases/activation'
import { changeLesson } from '../../../hooks/features/teach/domain/usecases/lesson_library'
import { type Change, comparison, idsOf, openReview } from './comparison'
import { ACTIVATION, BASELINE, LESSON, must, OTHER_REALM, REALM, ROLLBACK, SEALED_ACTIVATION, SEALED_BASELINE, SEALED_CANDIDATE, SEALED_EVIDENCE } from './fixtures'
import { memoryEvidence, memoryRegistry, memoryStore } from './harness'

const ROLE = BASELINE.role
const NOW = Date.parse('2026-12-29T20:00:00Z')

const { approve, rollBack, inUse, qualificationOf } = activationUseCases(openReview)

const setUp = () => {
  const store = memoryStore()
  const evidence = memoryEvidence()

  return { store, evidence, registry: memoryRegistry(store), now: () => NOW }
}
const keep = async (store: LearningStore, parts: ReturnType<typeof comparison>) => {
  for (const record of [parts.experiment, parts.policy, parts.baseline, parts.candidate, ...parts.lessons, parts.receipt, parts.scores]) {
    if ((await store.get(REALM, record.kind, record.id)) === null) must(await store.put(record, null))
  }
}
const requestFor = (parts: ReturnType<typeof comparison>, head: Hash | null = null) => ({ ids: idsOf(parts), seen: { receipt: parts.receipt.hash, scores: parts.scores.hash, head } })
const ready = async (change: Change = {}) => {
  const d = setUp()
  must(await d.evidence.add(SEALED_EVIDENCE))
  const parts = comparison(change)
  await keep(d.store, parts)

  return { d, parts, request: requestFor(parts) }
}
// The next comparison: the profile just approved against itself plus one more lesson.
const second = (first: ReturnType<typeof comparison>, earlier: Lesson[] = first.lessons) =>
  comparison({
    baseline: { id: first.candidate.id }, earlier,
    candidate: { id: 'profile-second' }, lesson: { id: 'lesson-2', text: 'Read the failing line before changing it.' },
    experiment: { id: 'exp-2' }, receipt: { id: 'receipt-2', experiment: 'exp-2' }, scores: { id: 'scores-2', experiment: 'exp-2' },
  })
const history = async (d: ReturnType<typeof setUp>) => must(await d.registry.history(REALM, ROLE))
const STALE = { ok: false, error: { code: 'stale', kind: 'activation' } }

// Approving

test('an approved comparison puts its candidate in use, in one record that says what was approved', async () => {
  const { d, parts, request } = await ready()
  expect(must(await inUse(d, REALM, ROLE))).toMatchObject({ status: 'original', profile: null, head: null })
  const saved = must(await approve(d, REALM, request))

  expect(saved).toMatchObject({
    action: 'approve', role: ROLE, seq: 1, previous: null, from: parts.baseline.hash, to: parts.candidate.hash, provenance: 'user-reported', created: '2026-12-29T20:00:00.000Z',
    approved: { ids: idsOf(parts), manifest: parts.experiment.hash, policy: parts.policy.hash, receipt: parts.receipt.hash, scores: parts.scores.hash },
  })
  expect(await history(d)).toEqual([saved])
  expect(must(await inUse(d, REALM, ROLE))).toEqual({ status: 'active', profile: parts.candidate, head: saved.hash, since: saved.created, canRollBack: true, before: parts.baseline.hash, blockers: [], error: null })
})

test('with no protected evaluator nothing can be approved, however good its scores', async () => {
  const { d, request } = await ready()

  expect(await approveForReal(d, REALM, request)).toEqual({ ok: false, error: { code: 'not_approvable', blockers: ['evaluator-not-protected', 'too-many-calls'] } })
  expect(await history(d)).toEqual([])
})

test('a comparison with any blocker is refused with all of them, and nothing moves', async () => {
  const { d, request } = await ready({ policy: { minTemplates: 19 }, experiment: { seed: null, state: 'cancelled' } })

  expect(await approve(d, REALM, request)).toEqual({ ok: false, error: { code: 'not_approvable', blockers: ['not-finished', 'seed-unknown', 'policy-too-loose'] } })
  expect(await history(d)).toEqual([])
})

test('a lesson whose evidence is gone cannot be approved', async () => {
  const { d, request } = await ready()

  expect(await approve({ ...d, evidence: memoryEvidence() }, REALM, request)).toEqual({ ok: false, error: { code: 'not_approvable', blockers: ['evidence-missing'] } })
})

test('a lesson rejected after the person looked cannot be approved', async () => {
  const { d, parts, request } = await ready()
  must(await changeLesson(d.store, REALM, parts.lessons[0], 'reject'))

  expect(await approve(d, REALM, request)).toEqual({ ok: false, error: { code: 'invalid_field', field: 'lessons' } })
  expect(await history(d)).toEqual([])
})

// Stale and replayed approvals

test('the same approval sent again does nothing, before and after a rollback', async () => {
  const { d, request } = await ready()
  const first = must(await approve(d, REALM, request))
  expect(await approve(d, REALM, request)).toMatchObject(STALE)
  const back = must(await rollBack(d, REALM, { role: ROLE, head: first.hash }))
  // The profile in use is the one the approval was compared against again, and it still doesn't count twice.
  expect(await approve(d, REALM, request)).toMatchObject(STALE)

  expect(await history(d)).toEqual([first, back])
})

test('of twenty approvals sent at once, one counts', async () => {
  const { d, request } = await ready()
  const answers = await Promise.all(Array.from({ length: 20 }, () => approve(d, REALM, request)))

  expect(answers.filter(a => a.ok)).toHaveLength(1)
  for (const answer of answers.filter(a => !a.ok)) expect(answer).toMatchObject(STALE)
  expect(await history(d)).toHaveLength(1)
})

test('an approval of a receipt or scores other than those stored does nothing', async () => {
  const { d, request } = await ready()
  for (const part of ['receipt', 'scores'] as const) {
    expect(await approve(d, REALM, { ...request, seen: { ...request.seen, [part]: SEALED_BASELINE.hash } })).toMatchObject(STALE)
  }
  expect(await history(d)).toEqual([])
})

test('a comparison against a profile no longer in use is stale', async () => {
  const { d, request } = await ready()
  const first = must(await approve(d, REALM, request))
  // Compared against the same original as the first one was.
  const rival = comparison({
    candidate: { id: 'profile-rival' }, lesson: { id: 'lesson-r', text: 'Name the file you changed.' },
    experiment: { id: 'exp-r' }, receipt: { id: 'receipt-r', experiment: 'exp-r' }, scores: { id: 'scores-r', experiment: 'exp-r' },
  })
  await keep(d.store, rival)

  expect(await approve(d, REALM, requestFor(rival, first.hash))).toMatchObject(STALE)
  expect(await history(d)).toEqual([first])
})

test('a first approval must be against a profile with no lessons', async () => {
  const d = setUp()
  must(await d.evidence.add(SEALED_EVIDENCE))
  const parts = second(comparison())
  await keep(d.store, parts)

  expect(await approve(d, REALM, requestFor(parts))).toMatchObject(STALE)
})

test('a comparison that is not stored names the missing part', async () => {
  const { d, request } = await ready()
  for (const part of ['experiment', 'receipt', 'scores'] as const) {
    expect(await approve(d, REALM, { ...request, ids: { ...request.ids, [part]: 'nowhere' } })).toEqual({ ok: false, error: { code: 'invalid_field', field: part } })
  }
})

// Rolling back

test('each rollback restores the exact profile used before, back to the original and no further', async () => {
  const { d, parts, request } = await ready()
  const one = must(await approve(d, REALM, request))
  const next = second(parts)
  await keep(d.store, next)
  const two = must(await approve(d, REALM, requestFor(next, one.hash)))
  expect(must(await inUse(d, REALM, ROLE)).profile).toEqual(next.candidate)

  const three = must(await rollBack(d, REALM, { role: ROLE, head: two.hash }))
  expect(three).toMatchObject({ action: 'rollback', seq: 3, previous: two.hash, from: next.candidate.hash, to: parts.candidate.hash, undoes: two.hash, approved: null })
  expect(must(await inUse(d, REALM, ROLE))).toMatchObject({ status: 'active', profile: parts.candidate, canRollBack: true })

  const four = must(await rollBack(d, REALM, { role: ROLE, head: three.hash }))
  expect(four).toMatchObject({ to: parts.baseline.hash, undoes: one.hash })
  expect(must(await inUse(d, REALM, ROLE))).toMatchObject({ status: 'original', profile: parts.baseline, canRollBack: false })

  expect(await rollBack(d, REALM, { role: ROLE, head: four.hash })).toEqual({ ok: false, error: { code: 'illegal_transition', kind: 'activation', action: 'rollback', from: 'original' } })
  expect(await history(d)).toEqual([one, two, three, four])
})

test('a rollback asked for from an old screen does nothing', async () => {
  const { d, request } = await ready()
  const one = must(await approve(d, REALM, request))
  const back = must(await rollBack(d, REALM, { role: ROLE, head: one.hash }))

  expect(await rollBack(d, REALM, { role: ROLE, head: one.hash })).toMatchObject(STALE)
  expect(await history(d)).toEqual([one, back])
})

test('a rollback to a profile that can no longer be read is refused, and the one in use stays', async () => {
  const { d, request } = await ready()
  const one = must(await approve(d, REALM, request))
  const registry = { ...d.registry, profile: async () => null }

  expect(await rollBack({ ...d, registry }, REALM, { role: ROLE, head: one.hash })).toEqual({ ok: false, error: { code: 'invalid_field', field: 'profile' } })
  expect(await history(d)).toEqual([one])
})

test('after a rollback a new comparison against the restored profile can be approved', async () => {
  const { d, request } = await ready()
  const one = must(await approve(d, REALM, request))
  const back = must(await rollBack(d, REALM, { role: ROLE, head: one.hash }))

  expect(must(await approve(d, REALM, { ...request, seen: { ...request.seen, head: back.hash } }))).toMatchObject({ seq: 3, previous: back.hash })
})

// On hold

test('a profile whose lesson is rejected, or whose evidence is deleted, goes on hold and can still be rolled back', async () => {
  const { d, parts, request } = await ready()
  const one = must(await approve(d, REALM, request))
  const gone = { ...d, evidence: memoryEvidence() }
  expect(must(await inUse(gone, REALM, ROLE))).toMatchObject({ status: 'on-hold', blockers: ['evidence-missing'], error: null, canRollBack: true })
  expect(await qualificationOf(gone, REALM, ROLE)).toEqual({ ok: true, value: null })
  must(await changeLesson(d.store, REALM, parts.lessons[0], 'reject'))
  expect(must(await inUse(d, REALM, ROLE))).toMatchObject({ status: 'on-hold', profile: parts.candidate, error: { code: 'invalid_field', field: 'lessons' } })
  must(await rollBack(d, REALM, { role: ROLE, head: one.hash }))

  expect(must(await inUse(d, REALM, ROLE))).toMatchObject({ status: 'original', profile: parts.baseline })
})

test('a profile goes on hold when the records it was approved from are no longer the ones stored', async () => {
  const { d, request } = await ready()
  must(await approve(d, REALM, request))
  const other = setUp()
  // As good as the approved one and under the same ids, but not what the person saw.
  await keep(other.store, comparison({ lesson: { text: 'Another lesson altogether.' } }))

  expect(must(await inUse({ ...d, store: other.store }, REALM, ROLE))).toMatchObject({ status: 'on-hold', error: { code: 'invalid_field', field: 'approved' } })
  expect(await qualificationOf({ ...d, store: other.store }, REALM, ROLE)).toEqual({ ok: true, value: null })
})

// Scope

test('one role, and one Realm, never moves another', async () => {
  const { d, request } = await ready()
  must(await approve(d, REALM, request))

  expect(must(await inUse(d, REALM, 'review'))).toMatchObject({ status: 'original', profile: null })
  expect(await approve(d, OTHER_REALM, request)).toMatchObject({ ok: false })
  expect(must(await d.registry.history(OTHER_REALM, ROLE))).toEqual([])
})

test('the published qualification says what is qualified and for what, cannot be changed, and ends with a rollback', async () => {
  const { d, parts, request } = await ready()
  expect(await qualificationOf(d, REALM, ROLE)).toEqual({ ok: true, value: null })
  const one = must(await approve(d, REALM, request))
  const published = must(await qualificationOf(d, REALM, ROLE))!

  expect(published).toEqual({
    version: 1, realm: REALM, role: ROLE, profile: parts.candidate.hash, model: parts.candidate.model, families: ['late-reply'],
    evaluator: parts.experiment.evaluator, receipt: parts.receipt.hash, approval: one.hash, approved: one.created, gain: 1, interval: [1, 1], templates: 20,
  })
  for (const part of [published, published.model, published.families, published.evaluator, published.interval]) expect(Object.isFrozen(part)).toBe(true)
  expect(JSON.stringify(published)).not.toContain(LESSON.text)
  must(await rollBack(d, REALM, { role: ROLE, head: one.hash }))
  expect(await qualificationOf(d, REALM, ROLE)).toEqual({ ok: true, value: null })
})

// The chain

test('a history that skips, repeats, forks or contradicts itself names no profile at all', () => {
  const back = must(seal(ROLLBACK))
  const sealed = (change: Partial<Activation>) => must(seal<'activation'>({ ...ROLLBACK, ...change }))
  const third = (change: Partial<Activation> = {}) => must(seal<'activation'>({ ...ACTIVATION, id: activationId(ROLE, 3), seq: 3, previous: back.hash, ...change }))
  expect(must(standing([SEALED_ACTIVATION, back, third()], ROLE)).current).toBe(SEALED_CANDIDATE.hash)
  const broken: [string, Activation[]][] = [
    ['starts late', [back]],
    ['skips one', [SEALED_ACTIVATION, third()]],
    ['jumps a number', [SEALED_ACTIVATION, sealed({ seq: 3, id: activationId(ROLE, 3) })]],
    ['repeats one', [SEALED_ACTIVATION, SEALED_ACTIVATION]],
    ['follows another record', [SEALED_ACTIVATION, sealed({ previous: SEALED_BASELINE.hash })]],
    ['leaves a profile that was not in use', [SEALED_ACTIVATION, sealed({ from: SEALED_EVIDENCE.hash })]],
    ['restores another profile than the one before', [SEALED_ACTIVATION, sealed({ to: SEALED_EVIDENCE.hash })]],
    ['undoes something else', [SEALED_ACTIVATION, sealed({ undoes: SEALED_BASELINE.hash })]],
    ['belongs to another role', [must(seal<'activation'>({ ...ACTIVATION, role: 'review', id: activationId('review', 1) }))]],
  ]
  for (const [name, list] of broken) expect([name, standing(list, ROLE)]).toEqual([name, { ok: false, error: { code: 'invalid_field', field: 'history' } }])
})

test('ids sort in the order things happened and differ by role', () => {
  expect(activationId('tea-dd', 9) < activationId('tea-dd', 10)).toBe(true)
  expect(activationId('tea-dd', 1)).not.toBe(activationId('review', 1))
  expect(activationId('a role with spaces — and ☕', 1)).toMatch(/^act-[0-9a-f]{16}-\d{8}$/)
})
