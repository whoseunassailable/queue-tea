import { expect, test } from 'claude-code/testing'

import { MAX_LIST } from '../../../hooks/features/teach/domain/constants/limits'
import { fail } from '../../../hooks/features/teach/domain/entities/teach_error'
import { buildCandidate } from '../../../hooks/features/teach/domain/services/candidate'
import { seal } from '../../../hooks/features/teach/domain/services/parse'
import { changeLesson, compareLessons, draftLesson, saveCandidate } from '../../../hooks/features/teach/domain/usecases/lesson_library'
import { BASELINE, LESSON, must, OTHER_REALM, REALM, SEALED_BASELINE, SEALED_LESSON } from './fixtures'
import { memoryStore } from './harness'

const identity = { id: 'new-profile', created: '2026-12-18T10:00:00Z' }
const eligible = { ...SEALED_LESSON, state: 'eligible' as const }

test('append preserves order and model, with detached diff and reproducible content', () => {
  const prior = must(seal<'lesson'>({ ...LESSON, text: 'Prior action' })).hash
  const base = must(seal<'profile'>({ ...BASELINE, lessons: [prior] }))
  Object.freeze(base.lessons)
  Object.freeze(base.model)
  const { candidate, diff } = must(buildCandidate(REALM, base, eligible, identity))
  expect(diff).toEqual({ field: 'lessons', before: [prior], after: [prior, eligible.hash] })
  diff.after.pop()
  diff.before.pop()
  expect(base.lessons).toEqual([prior])
  expect(candidate.model === base.model).toBe(false)
  expect(candidate).toEqual(must(seal<'profile'>({ ...BASELINE, ...identity, lessons: [prior, eligible.hash] })))
  expect(must(buildCandidate(REALM, base, eligible, { id: 'another', created: BASELINE.created })).candidate.hash).toBe(candidate.hash)
  expect(buildCandidate(REALM, candidate, eligible, { ...identity, id: 'another' }).ok).toBe(false)
})

test('rejects incompatible records, bad identities and list overflow', () => {
  const build = (input: unknown) => buildCandidate(REALM, SEALED_BASELINE, input, identity)
  for (const input of [null, SEALED_BASELINE, SEALED_LESSON, { ...eligible, text: 'tampered' },
    must(seal<'lesson'>({ ...LESSON, state: 'eligible', role: 'other' })),
    must(seal<'lesson'>({ ...LESSON, state: 'eligible', realm: OTHER_REALM })),
    must(seal<'lesson'>({ ...LESSON, state: 'eligible', provenance: 'synthetic' }))]) {
    expect(build(input).ok).toBe(false)
  }
  for (const id of [BASELINE.id, '']) expect(buildCandidate(REALM, SEALED_BASELINE, eligible, { ...identity, id }).ok).toBe(false)
  const full = must(seal<'profile'>({ ...BASELINE, lessons: Array(MAX_LIST).fill(SEALED_BASELINE.hash) }))
  expect(buildCandidate(REALM, full, eligible, identity).ok).toBe(false)
})

test('review, admit and supersede preserve the old record and block stale reuse', async () => {
  const store = memoryStore()
  const draft = must(await draftLesson(store, REALM, LESSON))
  const reviewed = must(await changeLesson(store, REALM, draft, 'review'))
  expect(await changeLesson(store, REALM, draft, 'review')).toEqual(fail({ code: 'stale', kind: 'lesson', id: draft.id }))
  const current = must(await changeLesson(store, REALM, reviewed, 'admit'))
  must(await store.put(SEALED_BASELINE, null))
  const save = () => saveCandidate(store, REALM, BASELINE.id, draft.id, identity)
  must(await save())
  expect((await save()).ok).toBe(false)
  const old = must(await changeLesson(store, REALM, current, 'supersede'))
  expect(must(compareLessons(REALM, draft, old))).toEqual(['state'])
  expect(await store.get(REALM, 'lesson', draft.id)).toEqual({ ok: true, value: old })
  expect(await save()).toEqual(fail({ code: 'invalid_field', field: 'state' }))
  expect((await changeLesson(store, REALM, old, 'admit')).ok).toBe(false)
})

test('draft requirements, rejection and store errors', async () => {
  const store = memoryStore()
  const malformed = { ...LESSON, sources: 'abc' } as unknown as typeof LESSON
  expect((await draftLesson(store, REALM, malformed)).ok).toBe(false)
  for (const change of [{ trigger: '' }, { counterexample: '' }, { sources: [] }, { realm: OTHER_REALM }]) {
    expect((await draftLesson(store, REALM, { ...LESSON, ...change })).ok).toBe(false)
  }
  const full = fail({ code: 'storage_full', limit: 'records', used: 1, cap: 1 })
  expect(await draftLesson({ ...store, put: async () => full }, REALM, LESSON)).toEqual(full)
  const draft = must(await draftLesson(store, REALM, LESSON))
  const rejected = must(await changeLesson(store, REALM, draft, 'reject'))
  expect(buildCandidate(REALM, SEALED_BASELINE, rejected, identity).ok).toBe(false)
})
