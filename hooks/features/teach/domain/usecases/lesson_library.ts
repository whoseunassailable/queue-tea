import type { Lesson, Unsealed } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import type { LearningStore } from '../repositories/learning_store'
import { buildCandidate, type Candidate } from '../services/candidate'
import { parseRecord, seal } from '../services/parse'
import { transition } from '../services/transitions'

export const draftLesson = async (store: LearningStore, realm: string, fields: Unsealed<'lesson'>): Promise<Result<Lesson>> => {
  if (fields?.kind !== 'lesson') return fail({ code: 'invalid_field', field: 'kind' })
  const draft = seal<'lesson'>(fields)
  if (!draft.ok) return draft
  if (draft.value.realm !== realm) return fail({ code: 'wrong_realm', found: draft.value.realm })
  if (draft.value.state !== 'draft') return fail({ code: 'invalid_field', field: 'state' })
  return store.put({ ...draft.value, sources: [...draft.value.sources] }, null)
}

export const changeLesson = async (store: LearningStore, realm: string, input: unknown, action: string): Promise<Result<Lesson>> => {
  const current = parseRecord(input, realm, 'lesson')
  if (!current.ok) return current
  const next = transition(current.value, action)
  if (!next.ok) return next
  return store.put({ ...next.value, sources: [...next.value.sources] }, current.value.state)
}

export const compareLessons = (realm: string, left: unknown, right: unknown): Result<(keyof Lesson)[]> => {
  const a = parseRecord(left, realm, 'lesson')
  if (!a.ok) return a
  const b = parseRecord(right, realm, 'lesson')
  if (!b.ok) return b
  const keys = Object.keys(a.value) as (keyof Lesson)[]
  return { ok: true, value: keys.filter(key => JSON.stringify(a.value[key]) !== JSON.stringify(b.value[key])).sort() }
}

// State is outside the content hash. Re-read it before compiling a saved lesson.
export const saveCandidate = async (
  store: LearningStore, realm: string, baselineId: string, lessonId: string, identity: { id: string; created: string },
): Promise<Result<Candidate>> => {
  const baseline = await store.get(realm, 'profile', baselineId)
  if (!baseline) return fail({ code: 'invalid_field', field: 'baseline' })
  if (!baseline.ok) return baseline
  const lesson = await store.get(realm, 'lesson', lessonId)
  if (!lesson) return fail({ code: 'invalid_field', field: 'lesson' })
  if (!lesson.ok) return lesson
  const built = buildCandidate(realm, baseline.value, lesson.value, identity)
  if (!built.ok) return built
  const saved = await store.put(built.value.candidate, null)
  return saved.ok ? built : saved
}
