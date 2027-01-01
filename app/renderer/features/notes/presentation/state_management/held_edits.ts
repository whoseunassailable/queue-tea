import type { NoteChange } from '../../../../../shared/notes'

// A note's edits that couldn't be saved yet, and the stamp they were made over.
export type Held = { change: NoteChange; stamp: string }

// Kept by note for each realm while the app runs, so neither another note nor
// another page loses them. Keyed by the engine, so each window, and each test,
// has its own.
const kept = new WeakMap<object, Map<string, Record<string, Held>>>()

export const heldEdits = (engine: object, realm: string): Record<string, Held> => kept.get(engine)?.get(realm) ?? {}

// What's held once this note's edits are kept, or let go with null.
export const holdEdits = (engine: object, realm: string, id: string, held: Held | null): Record<string, Held> => {
  const was = heldEdits(engine, realm)
  if (held === null && !(id in was)) return was
  const { [id]: _before, ...others } = was
  const next = held === null ? others : { ...others, [id]: held }
  const realms = kept.get(engine) ?? new Map<string, Record<string, Held>>()
  realms.set(realm, next)
  kept.set(engine, realms)

  return next
}
