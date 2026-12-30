import type { ExperimentState, Kind, LessonState, TeachRecord } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'

type Move<S> = { from: readonly S[]; to: S }

// The only actions a record takes. Every kind but lessons and experiments has none:
// activation is the registry's pointer, and an outcome comes from the evaluator.
const LESSON: Record<string, Move<LessonState>> = {
  review: { from: ['draft'], to: 'reviewed' },
  admit: { from: ['reviewed'], to: 'eligible' },
  reject: { from: ['draft', 'reviewed', 'eligible'], to: 'rejected' },
  supersede: { from: ['reviewed', 'eligible'], to: 'superseded' },
}
const EXPERIMENT: Record<string, Move<ExperimentState>> = {
  start: { from: ['pinned'], to: 'running' },
  finish: { from: ['running'], to: 'finished' },
  cancel: { from: ['pinned', 'running'], to: 'cancelled' },
  interrupt: { from: ['running'], to: 'interrupted' },
}
const MOVES: Record<Kind, Record<string, Move<string>>> = {
  evidence: {},
  lesson: LESSON,
  profile: {},
  experiment: EXPERIMENT,
  receipt: {},
  policy: {},
  scores: {},
  activation: {},
}

// The record after an untrusted action, with the same hash (state isn't hashed).
export const transition = <R extends TeachRecord>(record: R, action: string): Result<R> => {
  const table = MOVES[record.kind]
  const move = Object.hasOwn(table, action) ? table[action] : undefined
  if (move === undefined) return fail({ code: 'unsupported_action', kind: record.kind, action })
  const from = 'state' in record ? record.state : ''
  if (!move.from.includes(from)) return fail({ code: 'illegal_transition', kind: record.kind, action, from })

  return { ok: true, value: { ...record, state: move.to } }
}
