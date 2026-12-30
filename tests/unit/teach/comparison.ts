// One comparison's records, sealed and pinned to each other the way a real run leaves them.

import type { Lesson, Row, Unsealed } from '../../../hooks/features/teach/domain/entities/records'
import { seal } from '../../../hooks/features/teach/domain/services/parse'
import { reviewComparison } from '../../../hooks/features/teach/domain/services/review'
import type { ComparisonIds } from '../../../hooks/features/teach/domain/usecases/review_experiment'
import { BASELINE, EXPERIMENT, LESSON, must, POLICY, RECEIPT, row, SCORES } from './fixtures'

// Twenty templates the lesson fixes, one family it leaves alone and a critical task that holds.
export const rowsOf = (templates = 20): Row[] => [
  ...Array.from({ length: templates }, (_, t) => row(`fixed-${t}`, false, true, { template: `t${t}` })),
  row('other-1', true, true, { family: 'stale-list' }),
  row('must-keep', true, true, { family: 'guarded', critical: true }),
]

export type Change = {
  model?: Partial<Unsealed<'profile'>['model']>
  candidate?: Partial<Unsealed<'profile'>>
  baseline?: Partial<Unsealed<'profile'>>
  // Lessons the baseline already lists.
  earlier?: Lesson[]
  lesson?: Partial<Unsealed<'lesson'>>
  policy?: Partial<Unsealed<'policy'>>
  experiment?: Partial<Unsealed<'experiment'>>
  receipt?: Partial<Unsealed<'receipt'>>
  scores?: Partial<Unsealed<'scores'>>
}

// A real, finished comparison with every pin known, and one part changed at a time.
export const comparison = (change: Change = {}) => {
  const lesson = must(seal<'lesson'>({ ...LESSON, state: 'eligible', ...change.lesson }))
  const model = { ...BASELINE.model, quantization: 'Q4_K_M', ...change.model }
  const baseline = must(seal<'profile'>({ ...BASELINE, model, lessons: (change.earlier ?? []).map(l => l.hash), ...change.baseline }))
  const candidate = must(seal<'profile'>({ ...BASELINE, model, id: 'profile-candidate', lessons: [...baseline.lessons, lesson.hash], ...change.candidate }))
  const policy = must(seal<'policy'>({ ...POLICY, ...change.policy }))
  const experiment = must(
    seal<'experiment'>({
      ...EXPERIMENT, provenance: 'observed', state: 'finished', baseline: baseline.hash, candidate: candidate.hash,
      evaluator: { ...EXPERIMENT.evaluator, policy: policy.hash }, ...change.experiment,
    }),
  )
  const receipt = must(seal<'receipt'>({ ...RECEIPT, manifest: experiment.hash, pairs: { improved: 20, regressed: 0, tied: 2, invalid: 0 }, ...change.receipt }))
  const scores = must(seal<'scores'>({ ...SCORES, manifest: experiment.hash, receipt: receipt.hash, rows: rowsOf(), ...change.scores }))

  return { experiment, policy, baseline, candidate, lessons: [...(change.earlier ?? []), lesson], receipt, scores }
}

// The real review, less the two blockers that stand until a protected evaluator and a larger call cap exist.
export const openReview: typeof reviewComparison = (...args) => {
  const review = reviewComparison(...args)

  return review.ok ? { ok: true, value: { ...review.value, blockers: review.value.blockers.filter(b => b !== 'evaluator-not-protected' && b !== 'too-many-calls') } } : review
}

export const idsOf = (parts: ReturnType<typeof comparison>): ComparisonIds => ({
  experiment: parts.experiment.id,
  policy: parts.policy.id,
  baseline: parts.baseline.id,
  candidate: parts.candidate.id,
  lessons: parts.lessons.map(l => l.id),
  receipt: parts.receipt.id,
  scores: parts.scores.id,
})
