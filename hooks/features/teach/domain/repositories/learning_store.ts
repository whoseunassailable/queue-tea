import type { Experiment, LearningKind, LearningRecord, Lesson, Profile, RecordOf } from '../entities/records'
import type { Result } from '../entities/teach_error'

// Saves immutable, versioned lessons, profiles, experiments and receipts.
export type LearningStore = {
  // Under one lock, check the Realm's current profiles and lessons, then
  // compare and save from pinned to running only if the check succeeds.
  start: (running: Experiment, check: (records: readonly (Profile | Lesson)[]) => Result<true>) => Promise<Result<Experiment>>
  // expected is the state read before the change, or null for a new id; anything else is a stale error.
  put: <R extends LearningRecord>(record: R, expected: string | null) => Promise<Result<R>>
  get: <K extends LearningKind>(realm: string, kind: K, id: string) => Promise<Result<RecordOf<K>> | null>
}
