import type { Activation, Hash, ModelPin, Profile, Unsealed } from '../entities/records'
import { fail, type Result, type TeachError } from '../entities/teach_error'
import type { EvidenceRepo } from '../repositories/evidence_repo'
import type { LearningStore } from '../repositories/learning_store'
import type { ProfileRegistry } from '../repositories/profile_registry'
import { activationId, type Standing, standing } from '../services/activation'
import { seal } from '../services/parse'
import { ageProblem, modelProblem, notKnown, type Qualification, runsOutAt, type Unknown } from '../services/qualification'
import { type Review, reviewComparison } from '../services/review'
import { type ComparisonIds, loadComparison, type Stored } from './review_experiment'

export type ActivationDeps = { store: LearningStore; evidence: EvidenceRepo; registry: ProfileRegistry; now: () => number }

// What the person saw when they approved: the result, by hash, and the newest
// approval or rollback. The receipt names the manifest, which pins both
// profiles, the evaluator and the policy, so these three bind all of it.
export type ApproveRequest = { ids: ComparisonIds; seen: { receipt: Hash; scores: Hash; head: Hash | null } }
export type RollbackRequest = { role: string; head: Hash }

export type InUse = {
  // original: no approved lesson is in use. on-hold: one is, but it must not
  // be used until it is reviewed again or rolled back.
  status: 'original' | 'active' | 'on-hold'
  // Null when nothing was ever approved, or the profile no longer reads.
  profile: Profile | null
  head: Hash | null
  since: string | null
  canRollBack: boolean
  // The profile a rollback would restore.
  before: Hash | null
  // Why it is on hold: what the review found, or the record that no longer checks out.
  blockers: string[]
  error: TeachError | null
}

type Checked = { stored: Stored; review: Review; blockers: string[] }

const stale = (role: string, history: Standing) => fail({ code: 'stale', kind: 'activation', id: activationId(role, (history.head?.seq ?? 0) + 1) })

// review is the whole gate. Tests swap it to get past the missing protected
// evaluator; everything else uses the functions exported below, which can't.
export const activationUseCases = (review: typeof reviewComparison) => {
  // The comparison as it stands now: its records, the review, and the evidence behind its lessons.
  const check = async (d: ActivationDeps, realm: string, ids: ComparisonIds): Promise<Result<Checked>> => {
    const stored = await loadComparison(d.store, realm, ids)
    if (!stored.ok) return stored
    const reviewed = review(realm, stored.value)
    if (!reviewed.ok) return reviewed
    const sources = [...new Set(stored.value.lessons.flatMap(l => l.sources))]
    const found = await Promise.all(sources.map(id => d.evidence.get(realm, id)))
    const isMissing = found.some(e => e === null || !e.ok)

    return { ok: true, value: { stored: stored.value, review: reviewed.value, blockers: [...reviewed.value.blockers, ...(isMissing ? ['evidence-missing'] : [])] } }
  }

  const add = (d: ActivationDeps, realm: string, role: string, at: Standing, fields: Pick<Activation, 'action' | 'from' | 'to' | 'undoes' | 'approved'>) => {
    const seq = (at.head?.seq ?? 0) + 1
    const record: Unsealed<'activation'> = {
      version: 1, kind: 'activation', id: activationId(role, seq), realm, provenance: 'user-reported', created: new Date(d.now()).toISOString(),
      role, seq, previous: at.head?.hash ?? null, ...fields,
    }

    return seal<'activation'>(record)
  }

  // Puts a candidate in use because a person said so. Everything is checked
  // again under the lock: a request made from an old screen, sent twice, or
  // for a comparison against another profile than the one in use, is stale.
  const approve = async (d: ActivationDeps, realm: string, { ids, seen }: ApproveRequest): Promise<Result<Activation>> => {
    const experiment = await d.store.get(realm, 'experiment', ids.experiment)
    if (experiment === null) return fail({ code: 'invalid_field', field: 'experiment' })
    if (!experiment.ok) return experiment
    const { role } = experiment.value

    return d.registry.append(realm, role, async history => {
      const at = standing(history, role)
      if (!at.ok) return at
      if ((at.value.head?.hash ?? null) !== seen.head) return stale(role, at.value)
      const checked = await check(d, realm, ids)
      if (!checked.ok) return checked
      const { stored, blockers } = checked.value
      const { policy, scores, receipt } = stored
      if (receipt.hash !== seen.receipt || (scores?.hash ?? null) !== seen.scores) return stale(role, at.value)
      if (blockers.length > 0 || policy === null || scores === null) return fail({ code: 'not_approvable', blockers })
      // Before any approval the profile in use is the original, which has no lessons.
      const isInUse = at.value.current === null ? stored.baseline.lessons.length === 0 : at.value.current === stored.baseline.hash
      if (!isInUse) return stale(role, at.value)

      return add(d, realm, role, at.value, {
        action: 'approve', from: stored.baseline.hash, to: stored.candidate.hash, undoes: null,
        approved: {
          ids: {
            experiment: stored.experiment.id, policy: policy.id, baseline: stored.baseline.id, candidate: stored.candidate.id,
            lessons: stored.lessons.map(l => l.id), receipt: receipt.id, scores: scores.id,
          },
          manifest: stored.experiment.hash, policy: policy.hash, receipt: receipt.hash, scores: scores.hash,
        },
      })
    })
  }

  // Takes back the newest approval still in force, restoring by hash the exact profile it replaced.
  const rollBack = async (d: ActivationDeps, realm: string, { role, head }: RollbackRequest): Promise<Result<Activation>> =>
    d.registry.append(realm, role, async history => {
      const at = standing(history, role)
      if (!at.ok) return at
      if (at.value.head?.hash !== head) return stale(role, at.value)
      const last = at.value.inForce.at(-1)
      if (last === undefined) return fail({ code: 'illegal_transition', kind: 'activation', action: 'rollback', from: 'original' })
      const profile = await d.registry.profile(realm, last.from)
      if (profile === null) return fail({ code: 'invalid_field', field: 'profile' })
      if (!profile.ok) return profile

      return add(d, realm, role, at.value, { action: 'rollback', from: last.to, to: last.from, undoes: last.hash, approved: null })
    })

  // The approval in force, checked again as if it were asked for now.
  const look = async (d: ActivationDeps, realm: string, role: string): Promise<Result<{ at: Standing; last: Activation | null; checked: Result<Checked> | null }>> => {
    const history = await d.registry.history(realm, role)
    if (!history.ok) return history
    const at = standing(history.value, role)
    if (!at.ok) return at
    const last = at.value.inForce.at(-1) ?? null
    if (last === null || last.approved === null) return { ok: true, value: { at: at.value, last, checked: null } }
    const { ids, manifest, receipt, scores } = last.approved
    const checked = await check(d, realm, ids)
    // The same ids must still hold the records that were approved.
    const isSame =
      !checked.ok || (checked.value.stored.experiment.hash === manifest && checked.value.stored.receipt.hash === receipt && checked.value.stored.scores?.hash === scores)

    return { ok: true, value: { at: at.value, last, checked: isSame ? checked : fail({ code: 'invalid_field', field: 'approved' }) } }
  }

  const inUse = async (d: ActivationDeps, realm: string, role: string): Promise<Result<InUse>> => {
    const found = await look(d, realm, role)
    if (!found.ok) return found
    const { at, last, checked } = found.value
    const profile = at.current === null ? null : ((await d.registry.profile(realm, at.current)) ?? fail({ code: 'invalid_field', field: 'profile' }))
    const error = checked !== null && !checked.ok ? checked.error : profile !== null && !profile.ok ? profile.error : null
    const blockers = checked?.ok ? checked.value.blockers : []

    return {
      ok: true,
      value: {
        status: last === null ? 'original' : error === null && blockers.length === 0 ? 'active' : 'on-hold',
        profile: profile?.ok ? profile.value : null,
        head: at.head?.hash ?? null,
        since: at.head?.created ?? null,
        canRollBack: last !== null,
        before: last?.from ?? null,
        blockers,
        error,
      },
    }
  }

  // Worked out from the records each time and never saved, so it can't go
  // stale. installed is what is on this computer now, null when that couldn't be read.
  const qualificationOf = async (d: ActivationDeps, realm: string, role: string, installed: readonly ModelPin[] | null): Promise<Result<Qualification>> => {
    const found = await look(d, realm, role)
    if (!found.ok) return found
    const { at, last, checked } = found.value
    const unknown = (why: Unknown, blockers?: readonly string[]) => ({ ok: true, value: notKnown(realm, role, why, blockers) }) as const
    if (last === null || checked === null) return unknown(at.head === null ? 'never-approved' : 'rolled-back')
    if (!checked.ok) return unknown('records-changed')
    const { stored, review: { verdict }, blockers } = checked.value
    if (blockers.length > 0 || stored.policy === null || verdict === null) return unknown('on-hold', blockers)
    const runsOut = runsOutAt(stored.experiment, stored.receipt)
    const problem = ageProblem(runsOut, d.now()) ?? modelProblem(stored.candidate.model, installed)
    if (problem !== null) return unknown(problem)

    return {
      ok: true,
      value: Object.freeze({
        version: 2,
        realm,
        role,
        state: 'qualified',
        profile: last.to,
        model: Object.freeze({ ...stored.candidate.model }),
        families: Object.freeze([...stored.policy.target]),
        evaluator: Object.freeze({ ...stored.experiment.evaluator }),
        receipt: stored.receipt.hash,
        approval: last.hash,
        approved: last.created,
        until: new Date(runsOut).toISOString(),
        gain: verdict.gain,
        interval: verdict.interval === null ? null : Object.freeze([...verdict.interval] as const),
        templates: verdict.templates,
      }),
    }
  }

  return { approve, rollBack, inUse, qualificationOf }
}

export const { approve, rollBack, inUse, qualificationOf } = activationUseCases(reviewComparison)
