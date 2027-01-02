import { describe, expect, it, vi } from 'vitest'

import { fewOf, needFirst } from './few'

const itemsOf = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `q${i}` }))
const ids = (items: readonly { id: string }[]) => items.map(item => item.id).join(' ')

const LARGE = 10_000
const WELL_UNDER_A_SECOND_MS = 500
const timed = <T>(run: () => T) => {
  const started = performance.now()
  const result = run()

  return { result, ms: performance.now() - started }
}

describe('the first few of a list', () => {
  it('are the first ones, in their order, when it is folded', () => {
    expect(ids(fewOf(itemsOf(6), 3, false, null).shown)).toBe('q0 q1 q2')
  })

  it('are all of them, in their order, when it is open', () => {
    expect(ids(fewOf(itemsOf(6), 3, true, null).shown)).toBe('q0 q1 q2 q3 q4 q5')
  })

  it('are all of them when there are as many as the first few, or fewer', () => {
    expect(ids(fewOf(itemsOf(3), 3, false, null).shown)).toBe('q0 q1 q2')
    expect(ids(fewOf(itemsOf(2), 3, false, null).shown)).toBe('q0 q1')
  })

  it('are none of an empty list', () => {
    expect(fewOf([], 3, false, null)).toEqual({ shown: [], total: 0, canFold: false })
    expect(fewOf([], 0, false, 'q1')).toEqual({ shown: [], total: 0, canFold: false })
  })

  it('come with how many there are in all, folded or open', () => {
    expect(fewOf(itemsOf(6), 3, false, null).total).toBe(6)
    expect(fewOf(itemsOf(6), 3, true, null).total).toBe(6)
    expect(fewOf(itemsOf(6), 3, false, 'q5').total).toBe(6)
  })

  it('come with a button only when there are more than the first few, open or not', () => {
    for (const isOpen of [false, true]) {
      expect(fewOf(itemsOf(4), 3, isOpen, null).canFold, `4 items, 3 first, open: ${isOpen}`).toBe(true)
      expect(fewOf(itemsOf(3), 3, isOpen, null).canFold, `3 items, 3 first, open: ${isOpen}`).toBe(false)
    }
  })
})

describe('the item that is open now', () => {
  it.each(['q3', 'q5', 'q9'])('shows after the first few when it is not one of them (%s)', kept => {
    expect(ids(fewOf(itemsOf(10), 3, false, kept).shown)).toBe(`q0 q1 q2 ${kept}`)
  })

  it.each(['q0', 'q1', 'q2'])('is not added again, or moved, when it is one of the first few (%s)', kept => {
    expect(ids(fewOf(itemsOf(10), 3, false, kept).shown)).toBe('q0 q1 q2')
  })

  it('changes nothing when no item has its id', () => {
    expect(ids(fewOf(itemsOf(10), 3, false, 'gone').shown)).toBe('q0 q1 q2')
    expect(ids(fewOf(itemsOf(10), 3, false, '').shown)).toBe('q0 q1 q2')
  })

  it('shows when its id is an empty string, which is an id and not null', () => {
    const items = [...itemsOf(4), { id: '' }]

    expect(fewOf(items, 3, false, '').shown.map(item => item.id)).toEqual(['q0', 'q1', 'q2', ''])
  })

  it('is not added again, or moved, when the list is open or fits', () => {
    expect(ids(fewOf(itemsOf(6), 3, true, 'q5').shown)).toBe('q0 q1 q2 q3 q4 q5')
    expect(ids(fewOf(itemsOf(3), 3, false, 'q1').shown)).toBe('q0 q1 q2')
  })
})

describe('a first few of 0 or less', () => {
  it.each([0, -1, -4])('shows nothing but the open item when folded (%d)', first => {
    expect(fewOf(itemsOf(6), first, false, null)).toEqual({ shown: [], total: 6, canFold: true })
    expect(ids(fewOf(itemsOf(6), first, false, 'q4').shown)).toBe('q4')
  })

  it('has no button on an empty list, when it is negative too', () => {
    expect(fewOf([], -1, false, null).canFold).toBe(false)
  })
})

describe('what is handed in', () => {
  it('is not changed by folding, opening or keeping an item', () => {
    const items = Object.freeze(itemsOf(6))

    fewOf(items, 3, false, 'q5')
    fewOf(items, 3, true, 'q5')
    fewOf(items, 9, false, null)

    expect(ids(items)).toBe('q0 q1 q2 q3 q4 q5')
  })

  it('is never what shows: that is always a new array', () => {
    const items = itemsOf(3)

    expect(fewOf(items, 2, true, null).shown, 'open').not.toBe(items)
    expect(fewOf(items, 3, false, null).shown, 'every item fits').not.toBe(items)
    expect(fewOf(items, 2, false, null).shown, 'folded').not.toBe(items)
  })
})

describe('the highest need first', () => {
  const needs = (...all: number[]) => all.map((need, i) => ({ id: `q${i}`, need }))

  it('puts the highest first and the lowest last', () => {
    expect(ids(needFirst(needs(2, 10, 9, -3, 0), item => item.need))).toBe('q1 q2 q0 q4 q3')
  })

  it('keeps the order of those with the same need', () => {
    expect(ids(needFirst(needs(1, 2, 1, 2, 1, 2), item => item.need))).toBe('q1 q3 q5 q0 q2 q4')
    expect(ids(needFirst(itemsOf(5), () => 7))).toBe('q0 q1 q2 q3 q4')
  })

  it('asks the need of each item once', () => {
    const items = needs(3, 1, 4, 1, 5, 9, 2, 6)
    const needOf = vi.fn((item: { need: number }) => item.need)

    needFirst(items, needOf)

    expect(needOf.mock.calls.map(([item]) => item)).toHaveLength(items.length)
    expect(new Set(needOf.mock.calls.map(([item]) => item))).toEqual(new Set(items))
  })

  it('gives a new array and leaves the one it was handed alone', () => {
    const items = Object.freeze(needs(1, 2, 3))
    const sorted = needFirst(items, item => item.need)

    expect(sorted).not.toBe(items)
    expect(ids(items)).toBe('q0 q1 q2')
    expect(needFirst(Object.freeze(needs(1)), item => item.need)).toEqual([{ id: 'q0', need: 1 }])
  })

  it('gives a new empty array for an empty one', () => {
    const none: { id: string }[] = []
    const sorted = needFirst(none, () => 1)

    expect(sorted).toEqual([])
    expect(sorted).not.toBe(none)
  })
})

describe('a list of ten thousand', () => {
  it('folds to the first few and the open one at its very end, well under a second', () => {
    const items = itemsOf(LARGE)
    const { result, ms } = timed(() => fewOf(items, 5, false, `q${LARGE - 1}`))

    expect(ids(result.shown)).toBe(`q0 q1 q2 q3 q4 q${LARGE - 1}`)
    expect(result.total).toBe(LARGE)
    expect(ms).toBeLessThan(WELL_UNDER_A_SECOND_MS)
  })

  it('opens to all of them, in their order, well under a second', () => {
    const items = itemsOf(LARGE)
    const { result, ms } = timed(() => fewOf(items, 5, true, 'q7'))

    expect(ids(result.shown)).toBe(ids(items))
    expect(ms).toBeLessThan(WELL_UNDER_A_SECOND_MS)
  })

  it('goes highest need first, ties in order, asking each need once, well under a second', () => {
    const items = Array.from({ length: LARGE }, (_, i) => ({ id: `q${i}`, need: i % 10 }))
    const needOf = vi.fn((item: { need: number }) => item.need)
    const { result, ms } = timed(() => needFirst(items, needOf))
    const expected = Array.from({ length: 10 }, (_, i) => items.filter(item => item.need === 9 - i)).flat()

    expect(ids(result)).toBe(ids(expected))
    expect(needOf).toHaveBeenCalledTimes(LARGE)
    expect(ms).toBeLessThan(WELL_UNDER_A_SECOND_MS)
  })
})
