import { describe, expect, it } from 'vitest'

import { MOST_SCROLLS, scrollKey, scrollOf, stepTo, withScroll } from './scroll_memory'
import type { Scrolls } from './scroll_memory'

// So many boxes, 'box 0' the oldest, each at its number plus one.
const boxes = (count: number): Scrolls => new Map(Array.from({ length: count }, (_, i) => [`box ${i}`, i + 1]))
const entries = (all: Scrolls) => [...all.entries()]

describe('the most places kept', () => {
  it('is 300', () => {
    expect(MOST_SCROLLS).toBe(300)
  })
})

describe('the key of a box', () => {
  // Every string of up to two of these, so a separator, or the character that
  // escapes it, stands at the start, the end and on its own.
  const stringsOf = (...characters: string[]) => [...new Set(['', ...characters, ...characters.flatMap(one => characters.map(two => one + two))])]
  const clashOf = (realms: (string | null)[], rest: string[]) => {
    const seen = new Map<string, string>()
    for (const realm of realms)
      for (const page of rest)
        for (const box of rest) {
          const [key, set] = [scrollKey(realm, page, box), JSON.stringify([realm, page, box])]
          if (seen.has(key)) return `${seen.get(key)} and ${set} share a key`
          seen.set(key, set)
        }

    return null
  }

  it('is the same each time for the same realm, page and box', () => {
    expect(scrollKey('demo', 'home', 'list')).toBe(scrollKey('demo', 'home', 'list'))
    expect(scrollKey(null, 'home', 'list')).toBe(scrollKey(null, 'home', 'list'))
  })

  it.each(['/', ':', '::', '|', '-', '--', '_', '.', ',', ';', '#', '@', '~', '>', ' ', '\n', '\t', '\0', '\u001f', '"', "'", '","', '[', '%', '%2F', '1', '1:', 'é', '🍵'])('is never shared by two different sets, with %j in the names', separator => {
    const names = stringsOf('a', separator, '\\')

    expect(clashOf([null, ...names], names)).toBeNull()
  })

  it('tells no realm from a realm with any name, the empty one and "null" too', () => {
    const names = ['', 'null', '"null"', 'undefined', 'none', '0', '\0', '-', '~', 'home']

    expect(clashOf([null, ...names], names)).toBeNull()
  })

  it('tells half characters apart, which not every encoding can hold', () => {
    const names = ['\ud800', '\ud801', '\udc00', '\ufffd', '\\ud800']

    expect(clashOf([null, ...names], names)).toBeNull()
  })
})

describe('keeping a place', () => {
  it('gives a new map with the place in it, and leaves the one it was handed alone', () => {
    const before: Scrolls = new Map([['a', 10]])
    const after = withScroll(before, 'b', 20)

    expect(after).not.toBe(before)
    expect(entries(after)).toEqual([['a', 10], ['b', 20]])
    expect(entries(before)).toEqual([['a', 10]])
  })

  it('leaves the map it was handed alone when it replaces, takes out or drops a place', () => {
    const before = boxes(MOST_SCROLLS)
    const copy = entries(before)

    withScroll(before, 'box 3', 999)
    withScroll(before, 'box 3', 0)
    withScroll(before, 'new', 5)

    expect(entries(before)).toEqual(copy)
  })

  it('rounds the place to a whole number', () => {
    expect(withScroll(new Map(), 'a', 12.4).get('a')).toBe(12)
    expect(withScroll(new Map(), 'a', 12.6).get('a')).toBe(13)
    expect(withScroll(new Map(), 'a', 0.6).get('a')).toBe(1)
  })

  it.each([0, 0.4, -0.4, -1, -500, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])('takes the key out for a top of %d, and keeps the others in order', top => {
    const before: Scrolls = new Map([['a', 10], ['b', 20], ['c', 30]])

    expect(entries(withScroll(before, 'b', top))).toEqual([['a', 10], ['c', 30]])
  })

  it.each([0, 0.4, -7, Number.NaN, Number.POSITIVE_INFINITY])('gives back the same map for a top of %d when the key is not there', top => {
    const before: Scrolls = new Map([['a', 10]])

    expect(withScroll(before, 'b', top)).toBe(before)
  })

  it('moves a key that was there to the end, as the newest', () => {
    const before: Scrolls = new Map([['a', 10], ['b', 20], ['c', 30]])

    expect(entries(withScroll(before, 'a', 11))).toEqual([['b', 20], ['c', 30], ['a', 11]])
  })

  it('keeps all of them at exactly the most', () => {
    const after = withScroll(boxes(MOST_SCROLLS - 1), 'new', 5)

    expect(after.size).toBe(MOST_SCROLLS)
    expect(after.has('box 0'), 'the oldest place stays').toBe(true)
  })

  it('lets only the oldest go when one more than the most is kept', () => {
    const after = withScroll(boxes(MOST_SCROLLS), 'new', 5)

    expect(entries(after)).toEqual([...entries(boxes(MOST_SCROLLS)).slice(1), ['new', 5]])
  })

  it('lets none go when a key that was there is kept again in a full map', () => {
    const after = withScroll(boxes(MOST_SCROLLS), 'box 0', 77)

    expect(entries(after)).toEqual([...entries(boxes(MOST_SCROLLS)).slice(1), ['box 0', 77]])
  })

  it('counts a place that was scrolled again as new, so the next oldest goes', () => {
    const after = withScroll(withScroll(boxes(MOST_SCROLLS), 'box 0', 77), 'new', 5)

    expect(after.get('box 0')).toBe(77)
    expect(after.has('box 1'), 'the oldest place is still there').toBe(false)
    expect(after.size).toBe(MOST_SCROLLS)
  })

  it('lets as many go as it takes when it is handed a map far over the most', () => {
    const after = withScroll(boxes(MOST_SCROLLS + 150), 'new', 5)

    expect(entries(after)).toEqual([...entries(boxes(MOST_SCROLLS + 150)).slice(151), ['new', 5]])
  })
})

describe('the place kept for a box', () => {
  it('is the one under its key', () => {
    expect(scrollOf(new Map([['a', 10], ['b', 20]]), 'b')).toBe(20)
  })

  it('is 0 when there is none', () => {
    expect(scrollOf(new Map([['a', 10]]), 'b')).toBe(0)
    expect(scrollOf(new Map(), 'a')).toBe(0)
  })
})

describe('how far a box can go now', () => {
  it('is all the way with more room than it wants', () => {
    expect(stepTo(300, 1000)).toEqual({ top: 300, isThere: true })
  })

  it('is all the way with exactly the room it wants', () => {
    expect(stepTo(300, 300)).toEqual({ top: 300, isThere: true })
  })

  it('is as far as there is room, and not there yet, with one pixel too few', () => {
    expect(stepTo(300, 299)).toEqual({ top: 299, isThere: false })
  })

  it('is 0, and not there yet, with no room', () => {
    expect(stepTo(300, 0)).toEqual({ top: 0, isThere: false })
  })

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])('counts a room of %d as 0', room => {
    expect(stepTo(300, room)).toEqual({ top: 0, isThere: false })
  })

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])('is 0 and there when %d is wanted, whatever the room', wanted => {
    for (const room of [500, 0, -1, Number.NaN]) expect(stepTo(wanted, room), `with a room of ${room}`).toEqual({ top: 0, isThere: true })
  })
})
