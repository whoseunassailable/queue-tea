import { describe, expect, it } from 'vitest'

import { joined, ONE, pickedIn, shownIn, splitWith } from './split'
import type { Side, Split } from './split'

const both = (left: string | null, right: string | null, focus: Side): Split => ({ left, right, focus })
/** One terminal on screen, or none. */
const one = (left: string | null): Split => ({ left, right: null, focus: 'left' })

describe('what is on screen', () => {
  it('starts with nothing asked for', () => {
    expect(ONE).toEqual({ left: null, right: null, focus: 'left' })
  })

  it('is what was asked for while both terminals are open, with the focus where it was', () => {
    expect(shownIn(both('a', 'b', 'left'), ['a', 'b', 'c'])).toEqual(both('a', 'b', 'left'))
    expect(shownIn(both('b', 'a', 'right'), ['a', 'b', 'c'])).toEqual(both('b', 'a', 'right'))
  })

  it('is one terminal when only the left one is asked for, even when a newer one is open', () => {
    expect(shownIn(one('a'), ['a', 'b'])).toEqual(one('a'))
  })

  it('has an empty right side, and the focus on the left, when the right terminal is closed', () => {
    expect(shownIn(both('a', 'closed', 'right'), ['a', 'b'])).toEqual(one('a'))
  })

  it('moves the right terminal to the left when the left one is closed or was never there', () => {
    expect(shownIn(both('closed', 'a', 'right'), ['a', 'b'])).toEqual(one('a'))
    expect(shownIn(both('closed', 'a', 'left'), ['a', 'b'])).toEqual(one('a'))
    expect(shownIn(both(null, 'a', 'right'), ['a', 'b'])).toEqual(one('a'))
  })

  it('has the same terminal once, on the left', () => {
    expect(shownIn(both('a', 'a', 'right'), ['a', 'b'])).toEqual(one('a'))
  })

  it('is the newest terminal when neither side has one', () => {
    expect(shownIn(ONE, ['a', 'b', 'c'])).toEqual(one('c'))
    expect(shownIn(both('closed', 'gone', 'right'), ['a', 'b', 'c'])).toEqual(one('c'))
  })

  it('is nothing, with the focus on the left, when no terminal is open', () => {
    expect(shownIn(ONE, [])).toEqual(ONE)
    expect(shownIn(both('a', 'b', 'right'), [])).toEqual(ONE)
  })
})

describe('picking a terminal', () => {
  it('only moves the focus when the terminal is on screen', () => {
    expect(pickedIn(both('a', 'b', 'left'), ['a', 'b', 'c'], 'b')).toEqual(both('a', 'b', 'right'))
    expect(pickedIn(both('a', 'b', 'right'), ['a', 'b', 'c'], 'a')).toEqual(both('a', 'b', 'left'))
    expect(pickedIn(both('a', 'b', 'right'), ['a', 'b', 'c'], 'b')).toEqual(both('a', 'b', 'right'))
  })

  it('puts another terminal in the place of the one in focus, and leaves the focus there', () => {
    expect(pickedIn(both('a', 'b', 'left'), ['a', 'b', 'c'], 'c')).toEqual(both('c', 'b', 'left'))
    expect(pickedIn(both('a', 'b', 'right'), ['a', 'b', 'c'], 'c')).toEqual(both('a', 'c', 'right'))
  })

  it('keeps one terminal on screen when there was one', () => {
    expect(pickedIn(one('a'), ['a', 'b'], 'b')).toEqual(one('b'))
    expect(pickedIn(ONE, ['a', 'b'], 'a')).toEqual(one('a'))
  })

  it('starts from what is on screen when a terminal of the split is closed', () => {
    expect(pickedIn(both('a', 'closed', 'right'), ['a', 'b'], 'b')).toEqual(one('b'))
    expect(pickedIn(both('closed', 'a', 'right'), ['a', 'b'], 'b')).toEqual(one('b'))
    expect(pickedIn(both('closed', 'a', 'right'), ['a', 'b'], 'a')).toEqual(one('a'))
  })

  it('gives what is on screen for a terminal that is not open, also one the split still names', () => {
    expect(pickedIn(both('a', 'b', 'right'), ['a', 'b'], 'closed')).toEqual(both('a', 'b', 'right'))
    expect(pickedIn(both('a', 'closed', 'left'), ['a', 'b'], 'closed')).toEqual(one('a'))
    expect(pickedIn(both('closed', 'a', 'right'), ['a', 'b'], 'closed')).toEqual(one('a'))
    expect(pickedIn(both('a', 'b', 'right'), [], 'a')).toEqual(ONE)
  })
})

describe('splitting', () => {
  it('puts the terminal on the right and gives it the focus', () => {
    expect(splitWith(one('a'), ['a', 'b'], 'b')).toEqual(both('a', 'b', 'right'))
  })

  it('takes the place of the right terminal, even when the left one has the focus', () => {
    expect(splitWith(both('a', 'b', 'left'), ['a', 'b', 'c'], 'c')).toEqual(both('a', 'c', 'right'))
    expect(splitWith(both('a', 'b', 'right'), ['a', 'b', 'c'], 'c')).toEqual(both('a', 'c', 'right'))
  })

  it('gives the focus to a terminal that is on the right already', () => {
    expect(splitWith(both('a', 'b', 'left'), ['a', 'b'], 'b')).toEqual(both('a', 'b', 'right'))
  })

  it('only gives the focus to a terminal that is on the left already', () => {
    expect(splitWith(both('a', 'b', 'right'), ['a', 'b'], 'a')).toEqual(both('a', 'b', 'left'))
    expect(splitWith(one('a'), ['a', 'b'], 'a')).toEqual(one('a'))
  })

  it('starts from what is on screen: the newest terminal when nothing was asked for', () => {
    expect(splitWith(ONE, ['a', 'b'], 'a')).toEqual(both('b', 'a', 'right'))
    expect(splitWith(ONE, ['a', 'b'], 'b')).toEqual(one('b'))
  })

  it('starts from what is on screen: the right terminal is on the left when the left one is closed', () => {
    expect(splitWith(both('closed', 'a', 'right'), ['a', 'b'], 'b')).toEqual(both('a', 'b', 'right'))
    expect(splitWith(both('closed', 'a', 'right'), ['a', 'b'], 'a')).toEqual(one('a'))
  })

  it('gives what is on screen for a terminal that is not open, also one the split still names', () => {
    expect(splitWith(both('a', 'b', 'left'), ['a', 'b'], 'closed')).toEqual(both('a', 'b', 'left'))
    expect(splitWith(both('a', 'closed', 'right'), ['a', 'b'], 'closed')).toEqual(one('a'))
    expect(splitWith(ONE, [], 'a')).toEqual(ONE)
  })
})

describe('going back to one terminal', () => {
  it('keeps the one in focus, on the left', () => {
    expect(joined(both('a', 'b', 'left'), ['a', 'b', 'c'])).toEqual(one('a'))
    expect(joined(both('a', 'b', 'right'), ['a', 'b', 'c'])).toEqual(one('b'))
  })

  it('starts from what is on screen when the terminal in focus is closed', () => {
    expect(joined(both('a', 'closed', 'right'), ['a', 'b'])).toEqual(one('a'))
    expect(joined(both('closed', 'a', 'left'), ['a', 'b'])).toEqual(one('a'))
  })

  it('is the newest terminal when nothing was asked for, and nothing when none is open', () => {
    expect(joined(ONE, ['a', 'b'])).toEqual(one('b'))
    expect(joined(both('a', 'b', 'right'), [])).toEqual(ONE)
  })
})

describe('the split and the list of terminals', () => {
  it('are never changed in place', () => {
    const changes: Record<string, (split: Split, ids: readonly string[]) => unknown> = {
      'shownIn': shownIn,
      'pickedIn, for one on screen': (split, ids) => pickedIn(split, ids, 'a'),
      'pickedIn, for another one': (split, ids) => pickedIn(split, ids, 'c'),
      'splitWith, for the left one': (split, ids) => splitWith(split, ids, 'a'),
      'splitWith, for another one': (split, ids) => splitWith(split, ids, 'c'),
      'joined': joined,
    }
    const splits = [both('a', 'b', 'right'), both('closed', 'b', 'right'), both('a', 'closed', 'right'), both('a', 'a', 'right'), ONE]
    for (const [by, change] of Object.entries(changes)) {
      for (const from of splits) {
        const split = Object.freeze({ ...from })
        const ids = Object.freeze(['a', 'b', 'c'])

        change(split, ids)

        expect({ by, split, ids }).toEqual({ by, split: from, ids: ['a', 'b', 'c'] })
      }
      change(ONE, ['a', 'b', 'c'])

      expect({ by, ONE }).toEqual({ by, ONE: { left: null, right: null, focus: 'left' } })
    }
  })
})
