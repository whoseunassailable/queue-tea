import type { Hash } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import { standing } from '../services/activation'
import { type Asker, type Cue, lessonsFor, type LessonsFor, type Shelved } from '../services/retrieval'
import { type ActivationDeps, type activationUseCases, type InUse } from './activation'

// What the profile in use gives this task. The approval is checked again
// first, as a review would, so a lesson that was rolled back, rejected or
// lost its evidence gives nothing. A lesson's tags are the families the
// comparison that proved it was for.
export const retrieveLessons = async (
  gate: Pick<ReturnType<typeof activationUseCases>, 'inUse'>, d: ActivationDeps, cue: Cue, ask: Asker,
): Promise<Result<LessonsFor & { status: InUse['status'] }>> => {
  const now = await gate.inUse(d, cue.realm, cue.role)
  if (!now.ok) return now
  const { status, profile } = now.value
  if (status !== 'active' || profile === null) return { ok: true, value: { status, picked: [], left: [] } }
  const history = await d.registry.history(cue.realm, cue.role)
  if (!history.ok) return history
  const at = standing(history.value, cue.role)
  if (!at.ok) return at

  const shelf = new Map<Hash, Shelved>()
  for (const { approved } of at.value.inForce) {
    if (approved === null) continue
    const policy = await d.store.get(cue.realm, 'policy', approved.ids.policy)
    if (policy?.ok !== true) return policy ?? fail({ code: 'invalid_field', field: 'policy' })
    for (const id of approved.ids.lessons) {
      const lesson = await d.store.get(cue.realm, 'lesson', id)
      if (lesson?.ok !== true) return lesson ?? fail({ code: 'invalid_field', field: 'lesson' })
      // The approval that first brought a lesson is the one that proved it.
      if (!shelf.has(lesson.value.hash)) shelf.set(lesson.value.hash, { lesson: lesson.value, tags: policy.value.target })
    }
  }
  const held: Shelved[] = []
  for (const hash of profile.lessons) {
    const one = shelf.get(hash)
    if (one === undefined) return fail({ code: 'invalid_field', field: 'lessons' })
    held.push(one)
  }
  const found = await lessonsFor(profile.retrieval, cue, held, ask)

  return found.ok ? { ok: true, value: { status, ...found.value } } : found
}
