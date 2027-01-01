import { describe, expect, it } from 'vitest'

import { terminal } from '../../../test_support'
import { DOCK, dockHeight, tabNames, tabsOf } from './dock'

describe('the dock', () => {
  it('stays between its least height and its part of the window, even in a tiny one', () => {
    expect(dockHeight(300, 900)).toBe(300)
    expect(dockHeight(10, 900)).toBe(DOCK.least)
    expect(dockHeight(5_000, 1_000)).toBe(700)
    expect(dockHeight(300, 100)).toBe(DOCK.least)
  })

  it('takes less of a window that shows one column', () => {
    expect(dockHeight(5_000, 1_000, true)).toBe(400)
    expect(dockHeight(300, 1_000, true)).toBe(300)
  })

  it('shows only the realm’s terminals, in their order', () => {
    const all = [terminal({ id: 'a' }), terminal({ id: 'b', realm: 'other' }), terminal({ id: 'c' })]
    expect(tabsOf(all, 'demo').map(tab => tab.id)).toEqual(['a', 'c'])
    expect(tabsOf(all, 'empty')).toEqual([])
  })

  it('names a quest’s terminal after it, and numbers the second of a name', () => {
    const tabs = [terminal({ id: 'a', name: 'Zsh' }), terminal({ id: 'b', name: 'Zsh' }), terminal({ id: 'c', name: 'Claude Code', questId: 'q' }), terminal({ id: 'd', name: 'Codex', questId: 'gone' })]
    expect([...tabNames(tabs, id => (id === 'q' ? 'Parser' : null)).values()]).toEqual(['Zsh', 'Zsh (2)', 'Claude Code · Parser', 'Codex'])
  })
})
