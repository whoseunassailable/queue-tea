import type { Hash } from '../entities/records'

// A pointer change for one Realm and helper role; from is the pointer read before it.
export type PointerMove = { realm: string; role: string; from: Hash | null; to: Hash }

// The active profile for each Realm and role. A move whose from no longer holds is stale and changes nothing.
export type ProfileRegistry = {
  active: (realm: string, role: string) => Promise<Hash | null>
  // shortcut: takes the receipt's hash for now; TCH-14 binds a full approval record.
  activate: (move: PointerMove, receipt: Hash) => Promise<'moved' | 'stale'>
  rollback: (move: PointerMove) => Promise<'moved' | 'stale'>
}
