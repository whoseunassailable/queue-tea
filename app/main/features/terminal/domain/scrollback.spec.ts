import { describe, expect, it } from 'vitest'

import { added, EMPTY_SCROLLBACK, SCROLLBACK_CHARS, since } from './scrollback'
import type { Scrollback } from './scrollback'

const from = (texts: string[], limit?: number): Scrollback => texts.reduce((all, text) => added(all, text, limit), EMPTY_SCROLLBACK)
const ROCKET = '\u{1F680}'

describe('keeping what a terminal printed', () => {
  it('starts with nothing', () => {
    expect(EMPTY_SCROLLBACK).toEqual({ chunks: [], chars: 0, next: 0 })
  })

  it('adds each text as one chunk with the next number', () => {
    expect(from(['one', 'three'])).toEqual({ chunks: [{ seq: 0, text: 'one' }, { seq: 1, text: 'three' }], chars: 8, next: 2 })
  })

  it('gives the same object back for empty text', () => {
    const one = from(['one'])

    expect(added(one, '')).toBe(one)
    expect(added(EMPTY_SCROLLBACK, '')).toBe(EMPTY_SCROLLBACK)
  })

  it('never changes what it was given', () => {
    const full = from(['aaaa', 'bbbb'], 10)

    added(full, 'cccc', 10)
    added(full, 'd'.repeat(20), 10)

    expect(full).toEqual({ chunks: [{ seq: 0, text: 'aaaa' }, { seq: 1, text: 'bbbb' }], chars: 8, next: 2 })
    expect(EMPTY_SCROLLBACK).toEqual({ chunks: [], chars: 0, next: 0 })
  })
})

describe('when there is too much', () => {
  it('keeps everything that is exactly at the limit', () => {
    expect(from(['aaaa', 'bbbbbb'], 10)).toEqual({ chunks: [{ seq: 0, text: 'aaaa' }, { seq: 1, text: 'bbbbbb' }], chars: 10, next: 2 })
  })

  it('drops the oldest chunk whole once it is over', () => {
    expect(from(['aaaa', 'bbbb', 'ccc'], 10)).toEqual({ chunks: [{ seq: 1, text: 'bbbb' }, { seq: 2, text: 'ccc' }], chars: 7, next: 3 })
  })

  it('drops as many as it takes', () => {
    // 12 characters, then 10, then 8, then 6.
    expect(from(['aa', 'bb', 'cc', 'dddddd'], 7)).toEqual({ chunks: [{ seq: 3, text: 'dddddd' }], chars: 6, next: 4 })
  })

  it('keeps the last characters of a single chunk that is over the limit', () => {
    expect(from(['abcdefgh'], 5)).toEqual({ chunks: [{ seq: 0, text: 'defgh' }], chars: 5, next: 1 })
    expect(from(['aa', 'abcdefgh'], 5)).toEqual({ chunks: [{ seq: 1, text: 'defgh' }], chars: 5, next: 2 })
  })

  it('drops the half of a character that a cut would leave at the start', () => {
    // The second halves here are 0xDE80, 0xDC00 and 0xDFFF.
    for (const char of [ROCKET, '\u{10000}', '\u{103FF}']) expect({ char, kept: from([`ab${char}cd`], 3) }).toEqual({ char, kept: { chunks: [{ seq: 0, text: 'cd' }], chars: 2, next: 1 } })
  })

  it('keeps a character of two halves that fits', () => {
    expect(from([`ab${ROCKET}cd`], 4)).toEqual({ chunks: [{ seq: 0, text: `${ROCKET}cd` }], chars: 4, next: 1 })
  })

  it('has room for a million characters when no limit is given', () => {
    const million = from(['a'.repeat(1_000_000)])

    expect(SCROLLBACK_CHARS).toBe(1_000_000)
    expect([million.chunks.length, million.chars]).toEqual([1, 1_000_000])
    expect(added(million, 'b')).toEqual({ chunks: [{ seq: 1, text: 'b' }], chars: 1, next: 2 })
    expect(from(['a'.repeat(1_000_001)]).chars).toBe(1_000_000)
  })
})

describe('catching up', () => {
  const all = from(['one ', 'two ', 'three'])
  const cut = from(['aaaa', 'bbbb', 'cccc', 'dddd'], 8)

  it('gives everything from the start', () => {
    expect(since(all, 0)).toEqual({ text: 'one two three', next: 3, isCut: false })
  })

  it('gives the chunk with that number and those after it', () => {
    expect(since(all, 1)).toEqual({ text: 'two three', next: 3, isCut: false })
    expect(since(all, 2)).toEqual({ text: 'three', next: 3, isCut: false })
  })

  it('gives nothing new to one who has seen it all', () => {
    expect(since(all, 3)).toEqual({ text: '', next: 3, isCut: false })
  })

  it('gives nothing for a number that is not there yet', () => {
    expect(since(all, 9)).toEqual({ text: '', next: 3, isCut: false })
  })

  it('says when something not seen yet was dropped', () => {
    expect(since(cut, 0)).toEqual({ text: 'ccccdddd', next: 4, isCut: true })
    expect(since(cut, 1)).toEqual({ text: 'ccccdddd', next: 4, isCut: true })
  })

  it('does not say so when only what was seen was dropped', () => {
    expect(since(cut, 2)).toEqual({ text: 'ccccdddd', next: 4, isCut: false })
    expect(since(cut, 3)).toEqual({ text: 'dddd', next: 4, isCut: false })
  })

  it('has nothing and dropped nothing before anything was printed', () => {
    expect(since(EMPTY_SCROLLBACK, 0)).toEqual({ text: '', next: 0, isCut: false })
  })
})
