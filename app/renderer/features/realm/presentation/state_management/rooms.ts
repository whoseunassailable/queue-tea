import { useState } from 'preact/hooks'

import type { RunTab } from '../widgets/run_pane'

export type Column = 'helpers' | 'chat' | 'quests' | 'files'
// How a realm's Home was left: the quest and the note that were open, which of
// them was in front, the folder Developer was in, and what was hidden.
export type Room = {
  opened: string | null
  front: 'chat' | 'notes' | 'quest'
  runTab: RunTab
  openNote: string | null
  placeQuest: string | null
  isPaneOpen: boolean
  // The one that was picked; without one, the first of what is shown.
  column: Column | null
  // The quests column's two lists, unfolded past their first five.
  isActiveOpen: boolean
  isNextOpen: boolean
  // Names of quests seen in hand, for a folder that outlasts its quest.
  titles: Map<string, string>
}

// Kept by the app, so leaving Home or the realm and coming back finds it again.
export const rooms = () => {
  const all = new Map<string, Room>()

  return {
    of: (realm: string): Room => {
      const room = all.get(realm) ?? { opened: null, front: 'chat', runTab: 'activity', openNote: null, placeQuest: null, isPaneOpen: true, column: null, isActiveOpen: false, isNextOpen: false, titles: new Map() }
      all.set(realm, room)

      return room
    },
  }
}
export type Rooms = ReturnType<typeof rooms>

// State that the room remembers.
export const useKept = <K extends keyof Room>(room: Room, key: K): [Room[K], (next: Room[K]) => void] => {
  const [value, setValue] = useState(() => room[key])

  return [
    value,
    next => {
      room[key] = next
      setValue(() => next)
    },
  ]
}
