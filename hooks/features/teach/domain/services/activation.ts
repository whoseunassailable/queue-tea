import type { Activation, Hash } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import { sha256, utf8 } from './sha256'

// A role is free text, so its ids and file names carry a digest of it.
export const activationPrefix = (role: string): string => `act-${sha256(utf8(role)).slice(0, 16)}-`
export const activationId = (role: string, seq: number): string => activationPrefix(role) + String(seq).padStart(8, '0')

export type Standing = {
  // The newest approval or rollback, which the next one must name.
  head: Activation | null
  // The profile in use, null when nothing was ever approved.
  current: Hash | null
  // The approvals still in force, newest last. A rollback takes back the last one.
  inForce: Activation[]
}

// Replays a role's whole history, oldest first. A history that skips,
// repeats or contradicts itself is an error, never a guess at a profile.
export const standing = (history: readonly Activation[], role: string): Result<Standing> => {
  const inForce: Activation[] = []
  let head: Activation | null = null
  for (const next of history) {
    const last = inForce.at(-1)
    const isNext =
      next.role === role && next.seq === (head?.seq ?? 0) + 1 && next.previous === (head?.hash ?? null) && (head === null || next.from === head.to)
    const isRollback = next.action === 'rollback'
    if (!isNext || (isRollback && (last === undefined || next.undoes !== last.hash || next.to !== last.from))) {
      return fail({ code: 'invalid_field', field: 'history' })
    }
    if (isRollback) inForce.pop()
    else inForce.push(next)
    head = next
  }

  return { ok: true, value: { head, current: head?.to ?? null, inForce } }
}
