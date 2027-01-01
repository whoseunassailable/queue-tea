import { useEffect, useState } from 'preact/hooks'

import type { Place, SearchAsk } from '../../../../../shared/files'
import { NO_TABS } from '../../domain/editor_tabs'
import type { Tabs } from '../../domain/editor_tabs'
import type { Look } from '../widgets/file_view'
import { keyOfPlace } from './file_store'

export type Side = 'files' | 'search' | 'changes'
// How a place's editor was left: its tabs, the open folders, and what was opened last.
export type Bench = { tabs: Tabs; open: ReadonlySet<string>; side: Side; recent: readonly string[]; looks: Readonly<Record<string, Look>> }
const FIRST: Bench = { tabs: NO_TABS, open: new Set(), side: 'files', recent: [], looks: {} }
export const RECENT_KEPT = 30
const FIRST_SEARCH: SearchAsk = { text: '', isRegex: false, isCaseSensitive: false, isWholeWord: false }

// Kept by the app beside the files, so leaving the page and coming back finds
// the same tabs. What is searched for is the realm's: it is looked for in
// whichever of its folders is picked.
export const benches = () => {
  const all = new Map<string, Bench>()
  const searches = new Map<string, SearchAsk>()

  return {
    of: (place: Place): Bench => all.get(keyOfPlace(place)) ?? FIRST,
    keep: (place: Place, bench: Bench) => void all.set(keyOfPlace(place), bench),
    searchIn: (realm: string): SearchAsk => searches.get(realm) ?? FIRST_SEARCH,
    keepSearch: (realm: string, wanted: SearchAsk) => void searches.set(realm, wanted),
  }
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
