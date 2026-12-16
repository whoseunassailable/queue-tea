import type { LearningKind, LearningRecord, RecordOf } from '../entities/records'
import type { Result } from '../entities/teach_error'

// Saves immutable, versioned lessons, profiles, experiments and receipts.
export type LearningStore = {
  // expected is the state read before the change, or null for a new id; anything else is a stale error.
  put: <R extends LearningRecord>(record: R, expected: string | null) => Promise<Result<R>>
  get: <K extends LearningKind>(realm: string, kind: K, id: string) => Promise<Result<RecordOf<K>> | null>
}
