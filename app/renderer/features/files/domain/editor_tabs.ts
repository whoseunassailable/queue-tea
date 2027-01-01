export type Tab = { path: string; isPreview: boolean }
export type Pane = { tabs: Tab[]; active: string | null }
export type Tabs = { panes: Pane[]; focused: number }
export const NO_TABS: Tabs = { panes: [{ tabs: [], active: null }], focused: 0 }

export const opened = (
  from: Tabs,
  path: string,
  isPreview: boolean
) => {
  const paneIndex = from.focused
  if (paneIndex < 0 || paneIndex >= from.panes.length) return from
  const oldPane = from.panes[paneIndex] as Pane
  const tabs = oldPane.tabs
  const existingIndex = tabs.findIndex(t => t.path === path)
  if (existingIndex !== -1) {
    const oldTab = tabs[existingIndex] as Tab
    const newIsPreview = isPreview ? oldTab.isPreview : false
    const newTab: Tab = { ...oldTab, isPreview: newIsPreview }
    const newTabs: Tab[] = [...tabs]
    newTabs[existingIndex] = newTab
    const newPane: Pane = { tabs: newTabs, active: path }
    const newPanes: Pane[] = [...from.panes]
    newPanes[paneIndex] = newPane
    return { panes: newPanes, focused: paneIndex }
  }
  const previewIndex = tabs.findIndex(t => t.isPreview)
  const activeIndex = oldPane.active
    ? tabs.findIndex(t => t.path === oldPane.active)
    : -1
  let position: number
  if (isPreview && previewIndex !== -1) {
    position = previewIndex
  } else if (activeIndex < 0) {
    position = tabs.length
  } else {
    position = activeIndex + 1
  }
  const newTab: Tab = { path, isPreview: isPreview }
  const newTabs: Tab[] = [...tabs]
  if (isPreview && previewIndex !== -1) {
    newTabs.splice(position, 1, newTab)
  } else {
    newTabs.splice(position, 0, newTab)
  }
  const newPane: Pane = { tabs: newTabs, active: path }
  const newPanes: Pane[] = [...from.panes]
  newPanes[paneIndex] = newPane
  return { panes: newPanes, focused: paneIndex }
}

export const kept = (from: Tabs, path: string) => {
  let changed = false
  const newPanes: Pane[] = from.panes.map(pane => {
    const newTabs = pane.tabs.map(tab => {
      if (tab.path !== path || !tab.isPreview) return tab
      changed = true
      return { ...tab, isPreview: false }
    })
    return { ...pane, tabs: newTabs }
  })
  if (!changed) return from
  return { panes: newPanes, focused: from.focused }
}

export const closed = (from: Tabs, pane: number, path: string) => {
  if (pane < 0 || pane >= from.panes.length) return from
  const oldPane = from.panes[pane] as Pane
  const idx = oldPane.tabs.findIndex(t => t.path === path)
  if (idx === -1) return from
  const newTabs = [...oldPane.tabs]
  newTabs.splice(idx, 1)
  let newActive: string | null
  if (oldPane.active === path) {
    if (newTabs.length === 0) newActive = null
    else if (idx < newTabs.length) newActive = newTabs[idx]!.path
    else newActive = newTabs[idx - 1]!.path
  } else newActive = oldPane.active
  const newPane: Pane = { tabs: newTabs, active: newActive }
  const newPanes: Pane[] = [...from.panes]
  newPanes[pane] = newPane
  if (newTabs.length === 0 && from.panes.length === 2) {
    const remaining = newPanes.filter((_, i) => i !== pane)
    return { panes: remaining, focused: 0 }
  }
  return { panes: newPanes, focused: from.focused }
}

export const picked = (from: Tabs, pane: number, path: string) => {
  if (pane < 0 || pane >= from.panes.length) return from
  const target = from.panes[pane] as Pane
  const hasPath = target.tabs.some(t => t.path === path)
  if (!hasPath) return from
  const newPanes: Pane[] = [...from.panes]
  newPanes[pane] = { ...target, active: path }
  return { panes: newPanes, focused: pane }
}

export const split = (from: Tabs) => {
  if (from.panes.length !== 1) return from
  const base = from.panes[0] as Pane
  if (!base.active) return from
  const newTab: Tab = { path: base.active, isPreview: false }
  const newPane: Pane = { tabs: [newTab], active: base.active as string }
  return { panes: [base, newPane], focused: 1 }
}

// The path itself, or anything in it when it is a folder.
export const isWithin = (path: string, place: string): boolean => path === place || path.startsWith(`${place}/`)

// A path once what it names, or a folder it is in, has another name.
export const movedTo = (path: string, before: string, after: string): string => (isWithin(path, before) ? after + path.slice(before.length) : path)

export const renamed = (from: Tabs, before: string, after: string): Tabs => {
  if (!pathsOf(from).some(path => isWithin(path, before))) return from
  const moved = (path: string): string => movedTo(path, before, after)
  const panes = from.panes.map(pane => ({ tabs: pane.tabs.map(tab => ({ ...tab, path: moved(tab.path) })), active: pane.active === null ? null : moved(pane.active) }))

  return { panes, focused: from.focused }
}

export const removed = (from: Tabs, path: string): Tabs => {
  if (!pathsOf(from).some(one => isWithin(one, path))) return from
  const panes = from.panes.map((pane): Pane => {
    const stays = (tab: Tab) => !isWithin(tab.path, path)
    const tabs = pane.tabs.filter(stays)
    if (pane.active === null || !isWithin(pane.active, path)) return { tabs, active: pane.active }
    // The nearest tab that stays, the right one first.
    const at = pane.tabs.findIndex(tab => tab.path === pane.active)
    const next = pane.tabs.slice(at).find(stays) ?? pane.tabs.slice(0, at).findLast(stays)

    return { tabs, active: next?.path ?? null }
  })
  const filled = panes.filter(pane => pane.tabs.length > 0)

  return filled.length === 0 ? NO_TABS : { panes: filled, focused: filled.length === 1 ? 0 : from.focused }
}

export const pathsOf = (from: Tabs) => {
  const seen = new Set<string>()
  const result: string[] = []
  from.panes.forEach(pane => {
    pane.tabs.forEach(tab => {
      if (!seen.has(tab.path)) {
        seen.add(tab.path)
        result.push(tab.path)
      }
    })
  })
  return result
}
