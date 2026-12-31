import { describe, expect, it } from 'vitest'

import { closed, kept, NO_TABS, opened, pathsOf, picked, removed, renamed, split } from './editor_tabs'
import type { Pane, Tabs } from './editor_tabs'

/** A pane from its paths; one that starts with `~` is a preview. */
const pane = (paths: string[], active: string | null): Pane => ({
  tabs: paths.map(p => ({ path: p.replace('~', ''), isPreview: p.startsWith('~') })),
  active,
})
const one = (paths: string[], active: string | null): Tabs => ({ panes: [pane(paths, active)], focused: 0 })
const two = (first: Pane, second: Pane, focused: number): Tabs => ({ panes: [first, second], focused })

describe('opening a file', () => {
  it('starts with one empty pane', () => {
    expect(NO_TABS).toEqual({ panes: [{ tabs: [], active: null }], focused: 0 })
  })

  it('makes the first tab active', () => {
    expect(opened(NO_TABS, 'a', false)).toEqual(one(['a'], 'a'))
    expect(opened(NO_TABS, 'a', true)).toEqual(one(['~a'], 'a'))
  })

  it('puts a new tab directly after the active one', () => {
    expect(opened(one(['a', 'b', 'c'], 'a'), 'd', false)).toEqual(one(['a', 'd', 'b', 'c'], 'd'))
  })

  it('puts a new tab at the end when nothing is active', () => {
    expect(opened(one(['a', 'b'], null), 'c', false)).toEqual(one(['a', 'b', 'c'], 'c'))
  })

  it("gives a new preview the old preview's place, not the place after the active tab", () => {
    expect(opened(one(['a', '~b', 'c', 'd'], 'c'), 'e', true)).toEqual(one(['a', '~e', 'c', 'd'], 'e'))
    expect(opened(one(['~a', 'b'], 'b'), 'c', true)).toEqual(one(['~c', 'b'], 'c'))
  })

  it('leaves the preview tab alone when the new tab is not a preview', () => {
    expect(opened(one(['~a', 'b'], 'a'), 'c', false)).toEqual(one(['~a', 'c', 'b'], 'c'))
  })

  it('makes a tab that is there active, without a second one', () => {
    expect(opened(one(['a', 'b', 'c'], 'a'), 'c', false)).toEqual(one(['a', 'b', 'c'], 'c'))
  })

  it('keeps a preview when it is opened for good, and never makes a kept tab a preview again', () => {
    expect(opened(one(['a', '~b'], 'a'), 'b', false)).toEqual(one(['a', 'b'], 'b'))
    expect(opened(one(['a', '~b'], 'a'), 'b', true)).toEqual(one(['a', '~b'], 'b'))
    expect(opened(one(['a', '~b'], 'b'), 'a', true)).toEqual(one(['a', '~b'], 'a'))
  })

  it('works in the focused pane only, even when the other one has the path', () => {
    const from = two(pane(['a', '~b'], 'a'), pane(['c'], 'c'), 1)

    expect(opened(from, 'a', true)).toEqual(two(pane(['a', '~b'], 'a'), pane(['c', '~a'], 'a'), 1))
  })
})

describe('keeping and picking a tab', () => {
  it('keeps the path in every pane and nothing else', () => {
    expect(kept(two(pane(['~a', 'b'], 'b'), pane(['~a'], 'a'), 1), 'a')).toEqual(two(pane(['a', 'b'], 'b'), pane(['a'], 'a'), 1))
    expect(kept(one(['~a', 'b'], 'b'), 'b')).toEqual(one(['~a', 'b'], 'b'))
  })

  it('makes the picked tab active and focuses its pane', () => {
    expect(picked(two(pane(['a', '~b'], 'a'), pane(['c'], 'c'), 1), 0, 'b')).toEqual(two(pane(['a', '~b'], 'b'), pane(['c'], 'c'), 0))
  })

  it('changes nothing for a pane or a path it does not know', () => {
    const from = two(pane(['a'], 'a'), pane(['b'], 'b'), 0)

    expect(picked(from, 1, 'a')).toEqual(from)
    expect(picked(from, 2, 'a')).toEqual(from)
    expect(picked(from, -1, 'a')).toEqual(from)
  })
})

describe('closing a tab', () => {
  it('leaves the active tab active when another one closes', () => {
    expect(closed(one(['a', 'b', 'c'], 'c'), 0, 'a')).toEqual(one(['b', 'c'], 'c'))
  })

  it('makes the tab that now stands at its place active', () => {
    expect(closed(one(['a', 'b', 'c'], 'b'), 0, 'b')).toEqual(one(['a', 'c'], 'c'))
  })

  it('makes the one before it active when it was last', () => {
    expect(closed(one(['a', 'b', 'c'], 'c'), 0, 'c')).toEqual(one(['a', 'b'], 'b'))
  })

  it('leaves the only pane empty with nothing active', () => {
    expect(closed(one(['a'], 'a'), 0, 'a')).toEqual(NO_TABS)
  })

  it('takes an emptied pane away when there are two, and focuses the one left', () => {
    const from = two(pane(['a'], 'a'), pane(['b', 'c'], 'c'), 1)

    expect(closed(from, 0, 'a')).toEqual(one(['b', 'c'], 'c'))
    expect(closed(two(pane(['b', 'c'], 'c'), pane(['a'], 'a'), 1), 1, 'a')).toEqual(one(['b', 'c'], 'c'))
  })

  it('closes the path in that pane only, and keeps the focus when the pane stays', () => {
    const from = two(pane(['a', 'b'], 'a'), pane(['a', 'c'], 'a'), 1)

    expect(closed(from, 1, 'a')).toEqual(two(pane(['a', 'b'], 'a'), pane(['c'], 'c'), 1))
  })

  it('changes nothing for a pane or a path it does not know', () => {
    const from = two(pane(['a'], 'a'), pane(['b'], 'b'), 1)

    expect(closed(from, 0, 'b')).toEqual(from)
    expect(closed(from, 2, 'a')).toEqual(from)
    expect(closed(from, -1, 'a')).toEqual(from)
  })
})

describe('splitting the editor', () => {
  it('adds a second pane with only the active path, kept, and focuses it', () => {
    expect(split(one(['a', '~b'], 'b'))).toEqual(two(pane(['a', '~b'], 'b'), pane(['b'], 'b'), 1))
  })

  it('changes nothing with two panes or nothing active', () => {
    const both = two(pane(['a'], 'a'), pane(['b'], 'b'), 0)

    expect(split(both)).toEqual(both)
    expect(split(NO_TABS)).toEqual(NO_TABS)
    expect(split(one(['a'], null))).toEqual(one(['a'], null))
  })
})

describe('files that are renamed or removed', () => {
  it('follow a folder that lies inside another', () => {
    expect(renamed(one(['src/parts/a', 'src/partsb'], 'src/parts/a'), 'src/parts', 'src/bits')).toEqual(one(['src/bits/a', 'src/partsb'], 'src/bits/a'))
    expect(removed(one(['src/parts/a', 'src/partsb'], 'src/parts/a'), 'src/parts')).toEqual(one(['src/partsb'], 'src/partsb'))
  })

  it('lead on to the nearest tab that stays, the right one first', () => {
    expect(removed(one(['src/a', 'src/b', 'c', 'd'], 'src/b'), 'src')).toEqual(one(['c', 'd'], 'c'))
    expect(removed(one(['c', 'src/a', 'src/b'], 'src/b'), 'src')).toEqual(one(['c'], 'c'))
  })

  it('renames a file in every tab and every active path', () => {
    expect(renamed(two(pane(['a', '~b'], 'b'), pane(['b'], 'b'), 1), 'b', 'z')).toEqual(two(pane(['a', '~z'], 'z'), pane(['z'], 'z'), 1))
  })

  it("renames what is inside a folder, and not a folder whose name starts the same", () => {
    expect(renamed(one(['src/a', 'src/lib/b', 'src2/a', 'lib/src/a'], 'src/lib/b'), 'src', 'app')).toEqual(one(['app/a', 'app/lib/b', 'src2/a', 'lib/src/a'], 'app/lib/b'))
  })

  it('removes a file from every pane, by the rules of closing', () => {
    expect(removed(two(pane(['a', 'b', 'c'], 'b'), pane(['d', 'b'], 'b'), 1), 'b')).toEqual(two(pane(['a', 'c'], 'c'), pane(['d'], 'd'), 1))
  })

  it('removes everything inside a folder, and not what only starts the same', () => {
    expect(removed(one(['src2/a', 'src/a', 'src/lib/b', 'lib/src/a'], 'src/a'), 'src')).toEqual(one(['src2/a', 'lib/src/a'], 'lib/src/a'))
    expect(removed(one(['src2/a', 'src/a', 'src/lib/b'], 'src/a'), 'src')).toEqual(one(['src2/a'], 'src2/a'))
  })

  it('removes from the second pane too when the first one goes away', () => {
    expect(removed(two(pane(['src/a'], 'src/a'), pane(['src/b', 'c'], 'src/b'), 1), 'src')).toEqual(one(['c'], 'c'))
  })

  it('has one empty pane when both end up empty', () => {
    expect(removed(two(pane(['src/a'], 'src/a'), pane(['src/a', 'src/b'], 'src/b'), 1), 'src')).toEqual(NO_TABS)
  })
})

describe('the tabs as a whole', () => {
  it('gives each open path once, first pane first, in tab order', () => {
    expect(pathsOf(two(pane(['b', 'a'], 'a'), pane(['c', 'a', 'd'], 'c'), 0))).toEqual(['b', 'a', 'c', 'd'])
    expect(pathsOf(NO_TABS)).toEqual([])
  })

  it('are never changed in place', () => {
    const changes: Record<string, (from: Tabs) => unknown> = {
      'opened, for a new tab': from => opened(from, 'new', true),
      'opened, for a tab that is there': from => opened(from, 'src/b', false),
      'kept': from => kept(from, 'src/b'),
      'closed': from => closed(from, 0, 'src/a'),
      'picked': from => picked(from, 1, 'src/b'),
      'split': from => split({ ...from, panes: from.panes.slice(0, 1) }),
      'renamed': from => renamed(from, 'src', 'app'),
      'removed': from => removed(from, 'src'),
    }
    for (const [by, change] of Object.entries(changes)) {
      const from = two(pane(['src/a', '~src/b', 'c'], 'src/a'), pane(['c', '~src/b'], 'c'), 0)
      const before = structuredClone(from)

      change(from)

      expect({ by, from }).toEqual({ by, from: before })
    }
  })
})
