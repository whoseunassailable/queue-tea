import { describe, expect, it } from 'vitest'

import type { CardState, ChatAction, ChatMessage } from '../../../../shared/chat'
import { helpersNamed, isSmallTalk, isStop, meansCard, onlyAsks, opinionOf, replacedBy, waitingCards, yesOrNo } from './chat_turns'

const message = (id: string, from: ChatMessage['from'], action?: ChatAction, state: CardState = 'waiting'): ChatMessage => ({
  id, at: 1, from, to: null, text: id, ...(action === undefined ? {} : { card: { id: `card-${id}`, action, title: 't', lines: [], state, outcome: null } }),
})
const start = (...questIds: string[]): ChatAction => ({ kind: 'start', questIds })
const priority = (questId: string): ChatAction => ({ kind: 'priority', questId, to: 'high' })

describe('a typed yes or no', () => {
  it.each([
    ['yes', ['yes', 'Yes.', 'yep', 'yes please', 'do it', 'Go ahead!', 'ok', 'okay', 'sure', 'yes, do it', 'sounds good']],
    ['no', ['no', 'No.', 'nope', 'not now', "don't", 'no thanks', 'cancel', 'never mind']],
  ] as const)('is %s', (said, all) => {
    for (const words of all) expect(yesOrNo(words), words).toBe(said)
  })

  it('is nothing else, least of all a question or a yes with more behind it', () => {
    for (const words of ['yes?', 'ok?', 'yes but only the first', 'do it tomorrow', 'no, start the other one', 'yesterday', 'is it ok', '']) expect(yesOrNo(words), words).toBeNull()
  })
})

it('hears a plain stop', () => {
  for (const words of ['stop', 'Stop!', 'stop it', 'stop working', 'please stop']) expect(isStop(words), words).toBe(true)
  for (const words of ['stop?', 'stop the parser', "don't stop", 'stopping']) expect(isStop(words), words).toBe(false)
})

describe('the helpers a message names', () => {
  it('are each there once, in their order', () => {
    expect(helpersNamed('@Tea-DD and @Mocha Mockup, what would you do? @tea-dd first')).toEqual(['tea-dd', 'mocha-mockup'])
  })
  it('are none in an address or a word that only begins like one', () => {
    for (const words of ['me@tea-dd', '@tea-ddx', 'Tea-DD', '']) expect(helpersNamed(words), words).toEqual([])
  })
})

describe('the cards a yes could mean', () => {
  it('are those of the last answer, and only the ones that wait', () => {
    const talk = [message('1', 'you'), message('2', 'brewquest', start('a')), message('3', 'you'), message('4', 'brewquest', start('b')), message('5', 'brewquest', priority('c'), 'done')]
    expect(waitingCards(talk).map(card => card.id)).toEqual(['card-4'])
    // A helper that spoke after it may have asked something itself.
    expect(waitingCards([...talk, message('6', 'tea-dd')])).toEqual([])
  })
  it('are none once something else was said', () => {
    expect(waitingCards([message('1', 'brewquest', start('a')), message('2', 'you'), message('3', 'brewquest')])).toEqual([])
  })
})

describe('an older card for the same thing', () => {
  it('is replaced by the newer one', () => {
    const talk = [message('1', 'brewquest', start('a')), message('2', 'brewquest', priority('a')), message('3', 'brewquest', priority('b')), message('4', 'brewquest', start('z'), 'done')]
    expect(replacedBy(talk, start('b', 'a'))).toEqual(['card-1'])
    expect(replacedBy(talk, { kind: 'priority', questId: 'b', to: 'low' })).toEqual(['card-3'])
    expect(replacedBy(talk, { kind: 'add', title: 'X', description: null })).toEqual([])
  })
  it('stays when it is about other quests', () => {
    expect(replacedBy([message('1', 'brewquest', start('a'))], start('b'))).toEqual([])
  })
})

describe('a yes that names what the card does', () => {
  const card = (action: ChatAction) => message('1', 'brewquest', action).card!
  it('is a yes to that card', () => {
    for (const words of ['ok start that one', 'start it', 'Yes, start them!', 'please start it now']) expect(meansCard(words, card(start('a'))), words).toBe(true)
    expect(meansCard('add them', card({ kind: 'addMany', quests: [] }))).toBe(true)
    expect(meansCard('pause it', card({ kind: 'putBack', questIds: ['a'] }))).toBe(true)
  })
  it('is none to another kind of card, or with more in it', () => {
    expect(meansCard('add it', card(start('a')))).toBe(false)
    for (const words of ['start the other one', 'start it tomorrow', 'start it?', "don't start it", 'start']) expect(meansCard(words, card(start('a'))), words).toBe(false)
  })
})

it('tells a question for an opinion from an ask', () => {
  for (const words of ['which quest would you start first and why?', 'should we pause it?', 'What changed lately?', 'is the chat too crowded? what would you cut', 'why 150 and not less?', 'which one first']) expect(onlyAsks(words), words).toBe(true)
  for (const words of ['can you add a quest?', 'could someone write tests for that?', "why don't you start it?", 'how about pausing it?', 'start the parser', 'what a mess. pause it', 'Is it urgent? If not, lower it.', 'what is missing? add it', 'add what is missing', 'I want a dark mode']) expect(onlyAsks(words), words).toBe(false)
})

it('knows words that ask for nothing', () => {
  for (const words of ['thanks', 'Thank you!', 'cool', 'ok thanks', 'great, thanks', 'hi', 'hey there', 'perfect']) expect(isSmallTalk(words), words).toBe(true)
  for (const words of ['thanks, now start it', 'great idea, add it', 'cool it down', 'high', '']) expect(isSmallTalk(words), words).toBe(false)
})

it('takes no “change it” for a yes to a card that changes a quest: it may mean the card', () => {
  const edit = message('1', 'brewquest', { kind: 'edit', questId: 'a', title: 'x' }).card!
  const pause = message('1', 'brewquest', { kind: 'putBack', questIds: ['a'] }).card!
  for (const words of ['change it', 'edit that']) expect(meansCard(words, edit), words).toBe(false)
  expect(meansCard('stop it', pause)).toBe(false)
})

it('hears whose opinion is asked for', () => {
  expect(opinionOf('what does mocha think')).toBe('mocha-mockup')
  expect(opinionOf('And what would Tea-DD say about it?')).toBe('tea-dd')
  expect(opinionOf('what do you think, chai-pter?')).toBe('chai-pter')
  for (const words of ['what do you think?', 'what does the parser think it does', 'what does tea think', 'send mocha to work', 'what does mocha do']) expect(opinionOf(words), words).toBeNull()
})
