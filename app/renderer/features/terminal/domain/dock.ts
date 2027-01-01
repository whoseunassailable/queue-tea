import type { TerminalInfo } from '../../../../shared/terminal'

// The dock's height in pixels, and the most of the window it may take: less
// where one column shows, or the chat over it would be a line or two.
export const DOCK = { height: 260, least: 140, mostPart: 0.7, mostPartNarrow: 0.4, stepPx: 24 } as const

export const mostOf = (room: number, isNarrow = false): number => Math.round(Math.max(DOCK.least, room * (isNarrow ? DOCK.mostPartNarrow : DOCK.mostPart)))
export const dockHeight = (wanted: number, room: number, isNarrow = false): number => Math.round(Math.max(DOCK.least, Math.min(wanted, mostOf(room, isNarrow))))

// A realm's terminals, in the order they were opened.
export const tabsOf = (all: readonly TerminalInfo[], realm: string): TerminalInfo[] => all.filter(terminal => terminal.realm === realm)

// Two terminals of the same name are told apart by a number, the first by none.
export const tabNames = (tabs: readonly TerminalInfo[], questTitle: (id: string) => string | null): Map<string, string> => {
  const seen = new Map<string, number>()

  return new Map(tabs.map(tab => {
    const quest = tab.questId === null ? null : questTitle(tab.questId)
    const name = quest === null ? tab.name : `${tab.name} · ${quest}`
    const count = (seen.get(name) ?? 0) + 1
    seen.set(name, count)

    return [tab.id, count === 1 ? name : `${name} (${count})`]
  }))
}
