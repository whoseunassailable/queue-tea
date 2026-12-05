import type { RealmRef } from '../../../shared/engine_api'
import { t } from '../../l10n/en'

// The game's totals (level, streak, gold, stage, badges) add up every realm's
// record. While one can't be read they're unknown: the sum of the rest would
// look like progress lost. `line` says which record, and `open` is the realm to
// go to, where its record can be tried again or put right.
export type Totals<T> = { kind: 'known'; game: T } | { kind: 'unknown'; line: string; count: number; open: RealmRef }

export const totalsOf = <T>(game: T, unreadable: readonly RealmRef[]): Totals<T> => {
  const [first] = unreadable
  if (first === undefined) return { kind: 'known', game }

  return { kind: 'unknown', line: t.unreadable.line(unreadable.map(realm => realm.name)), count: unreadable.length, open: first }
}
