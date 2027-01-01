import { describe, expect, it } from 'vitest'

import { searchIndex } from './search_index'
import type { Part } from './search_index'

const part = (ref: string, title: string, text: string, over: Partial<Part> = {}): Part => ({ kind: 'note', ref, title, text, line: 1, ...over })
const indexOf = (...parts: Part[]) => {
  const index = searchIndex()
  for (const one of parts) index.put(`${one.kind} ${one.ref}`, '1', [one])

  return index
}
const refs = (found: { ref: string }[]) => found.map(one => one.ref)

describe('finding', () => {
  it('puts the one that holds most of the words first', () => {
    const index = indexOf(part('a', 'Meeting', 'the calendar week starts on Monday'), part('b', 'Ideas', 'dark colors for the calendar'), part('c', 'Books', 'nothing of it'))

    expect(refs(index.find('when does the calendar week start'))).toEqual(['a', 'b'])
  })

  it('counts a word in the title for more than one in the text', () => {
    const index = indexOf(part('a', 'Ideas', 'a backup each night, and other things'), part('b', 'Backup', 'every night, and other things'))

    expect(refs(index.find('backup'))[0]).toBe('b')
  })

  it('counts a rare word for more than one that is everywhere', () => {
    const index = indexOf(part('a', 'One', 'quest quest quest quest'), part('b', 'Two', 'quest and certificate'), ...Array.from({ length: 8 }, (_, i) => part(`n${i}`, 'More', 'a quest')))

    expect(refs(index.find('quest certificate'))[0]).toBe('b')
  })

  it('finds a word that was typed wrong, and says what it took it for', () => {
    const index = indexOf(part('a', 'Calendar', 'the week'))

    expect(refs(index.find('calender'))).toEqual(['a'])
    expect(index.find('calendar week')[0]!.score).toBeGreaterThan(index.find('calender week')[0]!.score)
  })

  it('finds a longer word by its beginning', () => {
    expect(refs(indexOf(part('a', 'Certificates', 'for signing')).find('certif'))).toEqual(['a'])
  })

  it('finds nothing for words that are nowhere, or for none at all', () => {
    const index = indexOf(part('a', 'Calendar', 'the week'))

    expect(index.find('zebra')).toEqual([])
    expect(index.find('')).toEqual([])
    expect(index.find('the and of')).toEqual([])
  })

  it('says how much of the question each one holds', () => {
    const index = indexOf(part('a', 'Calendar', 'the week starts on Monday'), part('b', 'Terminal', 'week'))
    const [first, second] = index.find('calendar week monday')

    expect(first!.held).toBeCloseTo(1)
    expect(second!.held).toBeLessThan(0.5)
  })

  it('looks only at the kinds that were asked for', () => {
    const index = indexOf(part('a', 'Calendar', 'x'), part('b', 'Calendar', 'x', { kind: 'quest' }))

    expect(refs(index.find('calendar', { kinds: ['quest'] }))).toEqual(['b'])
  })

  it('shows one of several parts of the same thing, the best one', () => {
    const index = searchIndex()
    index.put('file a', '1', [part('a.ts', 'a.ts', 'nothing here', { kind: 'file', line: 1 }), part('a.ts', 'a.ts', 'the gate is merged', { kind: 'file', line: 40 })])

    expect(index.find('merge gate')).toMatchObject([{ ref: 'a.ts', line: 40 }])
  })

  it('takes words from before for less than the new ones', () => {
    const index = indexOf(part('a', 'Session', 'an old session counts as live for 90 seconds'), part('b', 'Shorter', 'a shorter title'))

    expect(refs(index.find('shorter title words', { before: 'how long does an old session count as live' }))).toEqual(expect.arrayContaining(['a', 'b']))
    expect(refs(index.find('shorter title words', { before: 'how long does an old session count as live' }))[0]).toBe('b')
  })
})

it('finds the same thing said in other words, for less than the words themselves', () => {
  const index = indexOf(part('a', 'Opening slowly', 'measured ten starts'), part('b', 'Groceries', 'milk'), part('c', 'Chat store', 'how many messages are kept, older ones are dropped'))

  expect(refs(index.find('the app should be faster'))).toEqual(['a'])
  expect(refs(index.find('does it throw away messages'))[0]).toBe('c')
  const exact = indexOf(part('a', 'Opening slowly', 'x'), part('d', 'A faster start', 'x'))
  expect(refs(exact.find('faster'))[0]).toBe('d')
})

it('leans on what was said before when the new words say little by themselves', () => {
  const index = indexOf(part('a', 'Session rules', 'an old session counts as live for 90 seconds, no shorter'), part('b', 'Export', 'shorter shorter'), part('c', 'Session list', 'a session'))
  const before = 'how long does an old session count as live'

  const found = index.find('why not shorter?', { before })
  expect(found[0]?.ref).toBe('a')
  expect(found.find(one => one.ref === 'b')?.held).toBeLessThan(0.3)
})

describe('keeping it fresh', () => {
  it('reads a source again only when its stamp is another', () => {
    const index = searchIndex()
    expect(index.put('note a', '1', [part('a', 'Old', 'x')])).toBe(true)
    expect(index.has('note a', '1')).toBe(true)
    expect(index.put('note a', '1', [part('a', 'Never read', 'x')])).toBe(false)
    expect(index.has('note a', '2')).toBe(false)
    index.put('note a', '2', [part('a', 'New', 'x')])

    expect(index.find('old')).toEqual([])
    expect(refs(index.find('new'))).toEqual(['a'])
  })

  it('forgets the sources that are gone', () => {
    const index = indexOf(part('a', 'Calendar', 'x'), part('b', 'Calendar', 'x'))
    index.keepOnly('note ', new Set(['note b']))

    expect(refs(index.find('calendar'))).toEqual(['b'])
    expect(index.size()).toBe(1)
  })

  it('stays the same size however often one thing changes', () => {
    const index = indexOf(...Array.from({ length: 50 }, (_, i) => part(`n${i}`, `Title ${i}`, 'some text')))
    for (let i = 0; i < 2_000; i += 1) index.put('note n1', `s${i}`, [part('n1', 'Calendar', `text ${i}`)])

    expect(index.size()).toBe(50)
    expect(index.room()).toBeLessThan(200)
    expect(refs(index.find('calendar'))).toEqual(['n1'])
  })
})
