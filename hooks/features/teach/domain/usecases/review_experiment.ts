import type { Experiment, LearningKind, Lesson, Policy, Profile, Receipt, RecordOf, Scores } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import type { LearningStore } from '../repositories/learning_store'
import { readScores } from '../services/receipt'
import { type Review, reviewComparison } from '../services/review'

// The stored records of one comparison, by id. policy and scores are null for an exploratory run.
export type ComparisonIds = {
  experiment: string
  policy: string | null
  baseline: string
  candidate: string
  // Every lesson either profile lists.
  lessons: readonly string[]
  receipt: string
  scores: string | null
}

const need = async <K extends LearningKind>(store: LearningStore, realm: string, kind: K, id: string, field: string): Promise<Result<RecordOf<K>>> =>
  (await store.get(realm, kind, id)) ?? fail({ code: 'invalid_field', field })

// Keeps the rows an evaluator sent for a receipt already stored. A sheet that
// is tampered with, or for another run or receipt, is refused and not kept.
export const keepScores = async (
  store: LearningStore, realm: string, ids: Pick<ComparisonIds, 'experiment' | 'receipt'>, reply: unknown,
): Promise<Result<Scores>> => {
  const experiment = await need(store, realm, 'experiment', ids.experiment, 'experiment')
  if (!experiment.ok) return experiment
  const receipt = await need(store, realm, 'receipt', ids.receipt, 'receipt')
  if (!receipt.ok) return receipt
  const scores = readScores(reply, experiment.value, receipt.value)

  return scores.ok ? store.put(scores.value, null) : scores
}

export type Stored = {
  experiment: Experiment
  policy: Policy | null
  baseline: Profile
  candidate: Profile
  lessons: Lesson[]
  receipt: Receipt
  scores: Scores | null
}

// The records of one comparison as the store holds them, or the first that is missing or damaged.
export const loadComparison = async (store: LearningStore, realm: string, ids: ComparisonIds): Promise<Result<Stored>> => {
  const experiment = await need(store, realm, 'experiment', ids.experiment, 'experiment')
  if (!experiment.ok) return experiment
  const policy = ids.policy === null ? null : await need(store, realm, 'policy', ids.policy, 'policy')
  if (policy !== null && !policy.ok) return policy
  const baseline = await need(store, realm, 'profile', ids.baseline, 'baseline')
  if (!baseline.ok) return baseline
  const candidate = await need(store, realm, 'profile', ids.candidate, 'candidate')
  if (!candidate.ok) return candidate
  const lessons: Lesson[] = []
  for (const id of ids.lessons) {
    const lesson = await need(store, realm, 'lesson', id, 'lessons')
    if (!lesson.ok) return lesson
    lessons.push(lesson.value)
  }
  const receipt = await need(store, realm, 'receipt', ids.receipt, 'receipt')
  if (!receipt.ok) return receipt
  const scores = ids.scores === null ? null : await need(store, realm, 'scores', ids.scores, 'scores')
  if (scores !== null && !scores.ok) return scores

  return {
    ok: true,
    value: {
      experiment: experiment.value,
      policy: policy?.value ?? null,
      baseline: baseline.value,
      candidate: candidate.value,
      lessons,
      receipt: receipt.value,
      scores: scores?.value ?? null,
    },
  }
}

// Reviews a comparison from the store. It changes nothing: approval reviews
// again at the moment it acts, and goes on only when no blocker is left.
export const reviewExperimentUseCase = async (store: LearningStore, realm: string, ids: ComparisonIds): Promise<Result<Review>> => {
  const stored = await loadComparison(store, realm, ids)

  return stored.ok ? reviewComparison(realm, stored.value) : stored
}
