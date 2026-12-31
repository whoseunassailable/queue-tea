import type { Experiment, Hash, Lesson, Profile, Unsealed } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import { parseRecord, seal } from './parse'

export type Candidate = {
  candidate: Profile
  diff: { field: 'lessons'; before: Hash[]; after: Hash[] }
}

// Pins identify content, not the mutable review state or the lesson id.
export const checkRunLessons = (run: Experiment, records: readonly (Profile | Lesson)[]): Result<true> => {
  const lessons = new Map<Hash, Lesson | null>()
  const profiles = new Map<Hash, Profile>()
  for (const record of records) {
    if (record.realm !== run.realm) continue
    if (record.kind === 'profile') profiles.set(record.hash, record)
    else lessons.set(record.hash, lessons.has(record.hash) ? null : record)
  }
  const baseline = parseRecord(profiles.get(run.baseline), run.realm, 'profile')
  if (!baseline.ok || baseline.value.role !== run.role) return fail({ code: 'invalid_field', field: 'baseline' })
  const candidate = parseRecord(profiles.get(run.candidate), run.realm, 'profile')
  if (!candidate.ok || candidate.value.role !== run.role) return fail({ code: 'invalid_field', field: 'candidate' })
  for (const profile of [baseline.value, candidate.value]) {
    if (run.provenance !== 'synthetic' && profile.provenance === 'synthetic') {
      return fail({ code: 'invalid_field', field: 'provenance' })
    }
    for (const hash of profile.lessons) {
      const lesson = parseRecord(lessons.get(hash), run.realm, 'lesson')
      if (!lesson.ok || lesson.value.state !== 'eligible' || lesson.value.role !== run.role) {
        return fail({ code: 'invalid_field', field: 'lessons' })
      }
      if (profile.provenance !== 'synthetic' && lesson.value.provenance === 'synthetic') {
        return fail({ code: 'invalid_field', field: 'provenance' })
      }
    }
  }
  // A valid seal alone cannot establish how a separately built profile changed.
  if (candidate.value.retrieval !== baseline.value.retrieval) {
    const on = buildRetrieval(run.realm, baseline.value, candidate.value)
    if (!on.ok) return on

    return on.value.hash === run.candidate ? { ok: true, value: true } : fail({ code: 'invalid_field', field: 'candidate' })
  }
  const added = candidate.value.lessons[baseline.value.lessons.length]
  if (!added) return fail({ code: 'invalid_field', field: 'candidate' })
  const expected = buildCandidate(run.realm, baseline.value, lessons.get(added), candidate.value)
  if (!expected.ok) return expected
  if (expected.value.candidate.hash !== run.candidate) return fail({ code: 'invalid_field', field: 'candidate' })
  return { ok: true, value: true }
}

// The same profile, giving each task only the lessons that fit it. Turning it
// off again is a rollback, so there is nothing to build for that.
export const buildRetrieval = (realm: string, input: unknown, identity: { id: string; created: string }): Result<Profile> => {
  const baseline = parseRecord(input, realm, 'profile')
  if (!baseline.ok) return baseline
  const { hash: _previous, ...profile } = baseline.value
  if (profile.retrieval !== 'none') return fail({ code: 'invalid_field', field: 'retrieval' })
  if (profile.lessons.length === 0) return fail({ code: 'invalid_field', field: 'lessons' })
  if (identity.id === profile.id) return fail({ code: 'invalid_field', field: 'id' })

  return seal<'profile'>({ ...profile, id: identity.id, created: identity.created, model: { ...profile.model }, lessons: [...profile.lessons], retrieval: 'asks-1' })
}

export const buildCandidate = (
  realm: string,
  baselineInput: unknown,
  lessonInput: unknown,
  identity: { id: string; created: string },
): Result<Candidate> => {
  const baseline = parseRecord(baselineInput, realm, 'profile')
  if (!baseline.ok) return baseline
  const parsed = parseRecord(lessonInput, realm, 'lesson')
  if (!parsed.ok) return parsed

  const lesson = parsed.value
  const { hash: _previous, ...profile } = baseline.value
  if (profile.role !== lesson.role) return fail({ code: 'invalid_field', field: 'role' })
  if (lesson.state !== 'eligible') return fail({ code: 'invalid_field', field: 'state' })
  if (lesson.provenance === 'synthetic' && profile.provenance !== 'synthetic') {
    return fail({ code: 'invalid_field', field: 'provenance' })
  }
  if (profile.lessons.includes(lesson.hash)) return fail({ code: 'invalid_field', field: 'lessons' })
  if (!identity || identity.id === profile.id) return fail({ code: 'invalid_field', field: 'id' })

  const fields: Unsealed<'profile'> = {
    ...profile,
    id: identity.id,
    created: identity.created,
    model: { ...profile.model },
    lessons: [...profile.lessons, lesson.hash],
  }
  const sealed = seal<'profile'>(fields)
  if (!sealed.ok) return sealed
  return {
    ok: true,
    value: {
      candidate: sealed.value,
      diff: { field: 'lessons', before: [...profile.lessons], after: [...fields.lessons] },
    },
  }
}
