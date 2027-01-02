// The screens on the toolbar, in the order they show. ⌘1 opens the first, ⌘2
// the second, and so on. The window's tabs, the command palette and the menu
// bar all number them from this one list, so they never disagree. The order is
// the day's: Home, then planning and doing (Plan, Quests, Designs, Branches,
// Notes), then looking back (Chronicle, which holds mana and time too). The
// Calendar came last and sits last, so no digit a hand knows moved. ⌘9 is free.
export const TAB_ORDER = ['home', 'plan', 'quests', 'designs', 'branches', 'notes', 'chronicle', 'calendar'] as const

export type TabId = (typeof TAB_ORDER)[number]

// The shortcut digit for a tab: ⌘ and this.
export const tabKeyOf = (tab: TabId): string => String(TAB_ORDER.indexOf(tab) + 1)
