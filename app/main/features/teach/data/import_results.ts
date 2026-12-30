import type { Lesson } from '../../../../../hooks/features/teach/domain/entities/records'
import { fail, type Result } from '../../../../../hooks/features/teach/domain/entities/teach_error'
import { type FiledComparison, idOf } from '../domain/academy_file'
import type { TeachStore } from './teach_store'

export type Kept = { lesson: string; isNew: boolean }

// Saves one comparison read from a file, part by part, each before what names
// it. A part this Academy already holds is left as it is, so the same file
// twice adds nothing, and one that stopped halfway is finished by the next try.
// A lesson the person rejected here stays rejected. newLesson gives the id for
// a lesson this Academy hasn't got; the file's own could be taken.
export const keepComparison = async (store: TeachStore, realm: string, filed: FiledComparison, newLesson: () => Promise<string>): Promise<Result<Kept>> => {
  const { learning } = store
  // Refused before anything is saved: a comparison's name is part of what its receipt vouches for.
  const { experiment, receipt, scores, policy } = filed
  const held = await learning.get(realm, 'experiment', experiment.id)
  if (held !== null && !held.ok) return held
  if (held !== null && (held.value.hash !== experiment.hash || held.value.state !== experiment.state || held.value.provenance !== experiment.provenance)) return fail({ code: 'stale', kind: 'experiment', id: experiment.id })

  for (const evidence of filed.evidence) {
    const saved = await store.evidence.add(evidence)
    if (!saved.ok) return saved
  }
  let shown = ''
  for (const lesson of filed.lessons) {
    const known: Lesson | undefined = (await store.list('lesson')).records.find(l => l.hash === lesson.hash)
    shown = known?.id ?? await newLesson()
    if (known !== undefined) continue
    const saved = await learning.put({ ...lesson, id: shown }, null)
    if (!saved.ok) return saved
  }
  const profiles = (await store.list('profile')).records
  for (const profile of [filed.baseline, filed.candidate]) {
    if (profiles.some(p => p.hash === profile.hash)) continue
    const saved = await learning.put({ ...profile, id: idOf('profile-', profile.hash) }, null)
    if (!saved.ok) return saved
  }
  if (!(await store.list('policy')).records.some(p => p.hash === policy.hash)) {
    const saved = await learning.put({ ...policy, id: idOf('policy-', policy.hash) }, null)
    if (!saved.ok) return saved
  }
  for (const record of [...(held === null ? [experiment] : []), receipt, scores]) {
    const own = await learning.get(realm, record.kind, record.id)
    if (own !== null && (!own.ok || own.value.hash === record.hash)) {
      if (!own.ok) return own
      continue
    }
    const saved = await learning.put(record, null)
    if (!saved.ok) return saved
  }

  return { ok: true, value: { lesson: shown, isNew: held === null } }
}
