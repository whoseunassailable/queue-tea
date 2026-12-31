import { describe, expect, it } from 'vitest'

import { mentionAt, mentionsFor, withMention } from './mentions'
import type { Mentionable } from './mentions'

describe('the mention the caret is in', () => {
  it('is what stands between the @ and the caret', () => {
    expect(mentionAt('hi @tea', 7)).toEqual({ from: 3, to: 7, typed: 'tea' })
  })

  it('has nothing typed yet right after the @', () => {
    expect(mentionAt('@', 1)).toEqual({ from: 0, to: 1, typed: '' })
    expect(mentionAt('hi @tea', 4)).toEqual({ from: 3, to: 7, typed: '' })
  })

  it('goes on to the end of the word after the caret', () => {
    expect(mentionAt('ask @tea-dd2 now', 7)).toEqual({ from: 4, to: 12, typed: 'te' })
    expect(mentionAt('@tea, hi', 2)).toEqual({ from: 0, to: 4, typed: 't' })
  })

  it('may hold letters, digits and -', () => {
    expect(mentionAt('@Tea-dd2', 8)).toEqual({ from: 0, to: 8, typed: 'Tea-dd2' })
  })

  it('may start after a line break', () => {
    expect(mentionAt('hi\n@mo', 6)).toEqual({ from: 3, to: 6, typed: 'mo' })
  })

  it('is the one the caret is at when there are several', () => {
    expect(mentionAt('@tea @mo', 8)).toEqual({ from: 5, to: 8, typed: 'mo' })
    expect(mentionAt('@tea @mo', 4)).toEqual({ from: 0, to: 4, typed: 'tea' })
  })

  it.each([
    ['there is no @', 'hi tea', 6],
    ['the @ is inside a word', 'me@home', 7],
    ['the @ comes after a sign', '(@tea', 5],
    ['a second @ stands in the word', '@tea@mo', 7],
    ['a space stands between the @ and the caret', '@tea now', 8],
    ['another sign stands between the @ and the caret', '@tea.x', 6],
    ['an underscore stands between the @ and the caret', '@tea_x', 6],
    ['the caret is before the @', 'hi @tea', 2],
    ['the caret is directly before the @', '@tea', 0],
    ['the text is empty', '', 0],
    ['the caret is below 0', '@tea', -1],
    ['the caret is past the end', '@tea', 5],
  ])('is none when %s', (_, text, caret) => {
    expect(mentionAt(text, caret)).toBeNull()
  })
})

describe('the helpers that fit', () => {
  const all: Mentionable[] = [
    { id: 'tea-ch', name: 'Tea-ch' },
    { id: 'mocha-mockup', name: 'Mocha Mockup' },
    { id: 'tea-dd', name: 'Tea-DD' },
    { id: 'chai-pter', name: 'Chai-pter' },
    { id: 'brewquest', name: 'BrewQuest' },
  ]
  const idsFor = (typed: string) => mentionsFor(typed, all).map(m => m.id)

  it('are all of them, in their order, with nothing typed', () => {
    expect(mentionsFor('', all)).toEqual(all)
  })

  it('are those that start with it before those that hold it elsewhere, each in their order', () => {
    expect(idsFor('ch')).toEqual(['chai-pter', 'tea-ch', 'mocha-mockup'])
    expect(idsFor('tea')).toEqual(['tea-ch', 'tea-dd'])
  })

  it('are found in any case, with - and spaces left out on both sides', () => {
    expect(idsFor('TEAD')).toEqual(['tea-dd'])
    expect(idsFor('te-ad')).toEqual(['tea-dd'])
    expect(idsFor('mocha-mock')).toEqual(['mocha-mockup'])
    expect(idsFor('mocham')).toEqual(['mocha-mockup'])
  })

  it('are found by name or by id, each once', () => {
    const two: Mentionable[] = [{ id: 'abc', name: 'Xylo' }, { id: 'k-xy', name: 'Other' }, { id: 'xy1', name: 'Zed' }]

    expect(mentionsFor('xy', two).map(m => m.id)).toEqual(['abc', 'xy1', 'k-xy'])
    expect(mentionsFor('zed', two).map(m => m.id)).toEqual(['xy1'])
  })

  it('are none when nothing holds it', () => {
    expect(idsFor('zz')).toEqual([])
  })
})

describe('putting the name in', () => {
  it('adds a space at the end of the text and puts the caret after it', () => {
    expect(withMention('hi @te', { from: 3, to: 6, typed: 'te' }, 'Tea-DD')).toEqual({ text: 'hi @Tea-DD ', caret: 11 })
  })

  it('adds no second space when one follows', () => {
    expect(withMention('hi @te there', { from: 3, to: 6, typed: 'te' }, 'Tea-DD')).toEqual({ text: 'hi @Tea-DD there', caret: 11 })
  })

  it('takes the place of the whole word, past the caret', () => {
    expect(withMention('@teach me', { from: 0, to: 6, typed: 'te' }, 'Mocha Mockup')).toEqual({ text: '@Mocha Mockup me', caret: 14 })
  })

  it('adds the space before a sign too', () => {
    expect(withMention('@te, hi', { from: 0, to: 3, typed: 'te' }, 'Tea-DD')).toEqual({ text: '@Tea-DD , hi', caret: 8 })
  })
})
