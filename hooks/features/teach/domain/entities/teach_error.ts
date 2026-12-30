import type { Kind } from './records'

// Why Tea-ch refused a record or an action. Codes only: the words a person
// reads come from the presentation's text file.
export type TeachError =
  | { code: 'unknown_version'; kind: Kind; found: unknown }
  | { code: 'missing_realm' }
  | { code: 'wrong_realm'; found: string }
  | { code: 'invalid_field'; field: string }
  | { code: 'not_json'; path: string }
  | { code: 'hash_mismatch'; found: unknown }
  | { code: 'unsupported_action'; kind: Kind; action: string }
  | { code: 'illegal_transition'; kind: Kind; action: string; from: string }
  // The stored record changed since it was read, or one with that id already exists.
  | { code: 'stale'; kind: Kind; id: string }
  // The Realm's store is at its cap; only new work is refused.
  | { code: 'storage_full'; limit: 'bytes' | 'records'; used: number; cap: number }
  // Only a done quest's outcome can be imported; found is its state.
  | { code: 'not_done'; found: string }
  // A comparison still running learned from it, so it can't be deleted now.
  | { code: 'in_a_run'; run: string }
  // The comparison checks out but can't be approved; blockers are the review's codes, all of them.
  | { code: 'not_approvable'; blockers: readonly string[] }

export type Result<T> = { ok: true; value: T } | { ok: false; error: TeachError }

export const fail = (error: TeachError): { ok: false; error: TeachError } => ({ ok: false, error })
