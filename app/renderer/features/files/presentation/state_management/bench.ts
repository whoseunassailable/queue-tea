import { useEffect, useState } from 'preact/hooks'

import type { Place } from '../../../../../shared/files'
import { NO_TABS } from '../../domain/editor_tabs'
import type { Tabs } from '../../domain/editor_tabs'
import type { Look } from '../widgets/file_view'
import { keyOfPlace } from './file_store'

export type Side = 'files' | 'search' | 'changes'
// How a place's editor was left: its tabs, the open folders, and what was opened last.
export type Bench = { tabs: Tabs; open: ReadonlySet<string>; side: Side; recent: readonly string[]; looks: Readonly<Record<string, Look>> }
const FIRST: Bench = { tabs: NO_TABS, open: new Set(), side: 'files', recent: [], looks: {} }
export const RECENT_KEPT = 30

// Kept by the app beside the files, so leaving the page and coming back finds
// the same tabs.
export const benches = () => {
  const all = new Map<string, Bench>()

  return { of: (place: Place): Bench => all.get(keyOfPlace(place)) ?? FIRST, keep: (place: Place, bench: Bench) => void all.set(keyOfPlace(place), bench) }
}
export type Benches = ReturnType<typeof benches>

export const useBench = (kept: Benches, place: Place): [Bench, (change: (was: Bench) => Bench) => void] => {
  const key = keyOfPlace(place)
  const [state, setState] = useState(() => ({ key, bench: kept.of(place) }))
  const bench = state.key === key ? state.bench : kept.of(place)
  useEffect(() => setState({ key, bench: kept.of(place) }), [key])

  return [
    bench,
    change => {
      const next = change(kept.of(place))
      kept.keep(place, next)
      setState({ key, bench: next })
    },
  ]
}
