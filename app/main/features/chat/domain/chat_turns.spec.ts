import { describe, expect, it } from 'vitest'

import type { CardState, ChatAction, ChatMessage } from '../../../../shared/chat'
import { askOf, asksAnother, wantsHelper, asksWhatNext, asksWhatWasDone, wantsCode, helpersNamed, isSmallTalk, isStop, meansCard, onlyAsks, opinionOf, replacedBy, waitingCards, yesOrNo, goesOnFrom } from './chat_turns'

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
  for (const words of ['which quest would you start first and why?', 'should we pause it?', 'What changed lately?', 'is the chat too crowded? what would you cut', 'why 150 and not less?', 'which one first', 'do we have something for backups already?', 'do you think it is worth it?', 'what is a saga, in one sentence', 'what does the gate do', 'what should i work on today? i only have like 2 hours']) expect(onlyAsks(words), words).toBe(true)
  for (const words of ['can you add a quest?', 'could someone write tests for that?', "why don't you start it?", 'how about pausing it?', 'start the parser', 'what a mess. pause it', 'Is it urgent? If not, lower it.', 'what is missing? add it', 'what is missing, add it', 'what is left goes in a note', 'add what is missing', 'I want a dark mode', 'do you want to start it?', 'do it?']) expect(onlyAsks(words), words).toBe(false)
})

it('knows words that ask for nothing', () => {
  for (const words of ['thanks', 'Thank you!', 'lol ok thanks', 'haha nice', 'got it, thanks', 'cool', 'ok thanks', 'great, thanks', 'hi', 'hey there', 'perfect', 'hey! hows it going?', 'how are you', "what's up", 'good morning!']) expect(isSmallTalk(words), words).toBe(true)
  for (const words of ['thanks, now start it', 'great idea, add it', 'cool it down', 'high', '', 'how is the export going?', "what's up with the build"]) expect(isSmallTalk(words), words).toBe(false)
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

it('tells a question about the work from a wish about the board', () => {
  for (const words of ['how big can a note get', 'wher is the file kept', 'whats left to sign it', 'why not shorter?', 'I want voice input. plan it out', 'explain the finder', 'which file draws it', 'what changed on the search branch', 'show the last commits', 'split the saga into steps', 'do we have backups already?']) expect(wantsCode(words), words).toBe(true)
  for (const words of ['the export should wait until the answer time one is done', 'add voice input to my ideas', 'signing has to be done by january 10', 'pause the search one', 'put a call with ana on monday', 'ok write that up in a note']) expect(wantsCode(words), words).toBe(false)
})

it('hears that they want to be told where to begin', () => {
  for (const words of ['what should i work on today?', "what's next", 'which one first?', 'where do i start', "honestly i'm a bit stuck", 'everything feels like too much today']) expect(asksWhatNext(words), words).toBe(true)
  for (const words of ['what does the finder do', 'start the parser', 'what next week brings', 'why is the build stuck?']) expect(asksWhatNext(words), words).toBe(false)
})

it('knows when they want another idea rather than that one', () => {
  for (const words of ['nah something easier', 'no, something else', 'anything smaller?', 'what else', 'got anything quicker?', 'not that one, another']) expect(asksAnother(words), words).toBe(true)
  for (const words of ['start something', 'add something else to the note about Ana', 'make the button smaller', 'start another helper on the tests']) expect(asksAnother(words), words).toBe(false)
})

it('knows when someone is to be sent, also when it is put as a question', () => {
  for (const words of ['can someone look at whether the page looks right?', 'could one of you check the tests?', 'get somebody to mend it', 'have tea-dd write tests', 'can tea-cide take a look at it']) expect(wantsHelper(words), words).toBe(true)
  for (const words of ['can someone press Merge twice?', 'does somebody use this?', 'what does mocha think?', 'can I check the tests?']) expect(wantsHelper(words), words).toBe(false)
  expect(onlyAsks('can someone look at the page?')).toBe(false)
})

it('reads what kind of thing is asked for', () => {
  const asks: [string, ReturnType<typeof askOf>][] = [
    ['push my stuff to github please', 'theirs'], ['can someone check the tests?', 'helper'],
    ['can you break the website down into steps', 'plan'], ['plan it out for me', 'plan'], ['split the backups saga, it is too big', 'plan'], ['good, turn that into a plan', 'plan'], ['help me plan the import', 'plan'],
    ['the shortcuts page can wait until the trial is over', 'order'], ['only start the docs once the parser is done', 'order'], ['the export comes after the import', 'order'],
    ['start the parser', 'wish'], ['make it high', 'wish'], ['put a call with Ana on Monday after lunch', 'wish'], ['make a note: wait until Ana is back', 'wish'],
    ['lunch with ilse next wednesday 12:30 at the harbour cafe', 'day'], ['call with Ana on friday at 2', 'day'], ['dentist tomorrow 9am', 'day'], ['note: the call on friday at 2 was moved', 'wish'], ['when is the call on friday at 2?', null], ['what is the plan for today?', null], ['why does it wait?', null], ['thanks', null], ['what should i work on today?', null], ['nah something easier', null],
  ]
  for (const [words, kind] of asks) expect(askOf(words), words).toBe(kind)
})

it('knows words too few to stand alone, and what they go on from', () => {
  expect(goesOnFrom('why not shorter?', 'It is live for 90 seconds.')).toBe('It is live for 90 seconds.')
  expect(goesOnFrom('why not shorter?', 'word '.repeat(200))?.length).toBe(301)
  expect(goesOnFrom('where is the calendar file kept now', 'It is live.')).toBeNull()
  expect(goesOnFrom('why?', '')).toBeNull()
})

it('takes a why without its question mark for a question', () => {
  for (const words of ['why dont we have a dark mode', "why don't we have tests here", 'who wrote the finder', 'where is the config kept']) expect(onlyAsks(words), words).toBe(true)
  for (const words of ["why don't we add a dark mode", 'why dont you start it', 'where it says red make it blue']) expect(onlyAsks(words), words).toBe(false)
})

it('knows more ways to ask what to do next', () => {
  for (const words of ['i got two hours, whats worth doing', 'anything worth picking up?', 'what would be worth starting tonight']) expect(asksWhatNext(words), words).toBe(true)
  for (const words of ['is it worth doing?', 'is the dark mode worth it']) expect(asksWhatNext(words), words).toBe(false)
})

it('ties “that” to what was just said, in a short wish', () => {
  for (const words of ['stick that in my calendar please', 'make a note of this for later', 'add them to the backlog']) expect(goesOnFrom(words, 'Omar comes on 4 May.'), words).toBe('Omar comes on 4 May.')
  for (const words of ['the parser is the part that I want to have split up first', 'rename the quest about dark mode']) expect(goesOnFrom(words, 'Omar comes on 4 May.'), words).toBeNull()
})

it('sends what is put in the calendar to the calendar', () => {
  for (const words of ['stick that in my calendar', 'can you add it to the calendar', 'put the trip on the calendar']) expect(askOf(words), words).toBe('day')
  for (const words of ['add a week view to the calendar page', 'what is in the calendar?']) expect(askOf(words), words).not.toBe('day')
})

it('knows when they ask what was finished', () => {
  for (const words of ['what did we get done this week?', 'which quests did i finish lately', 'what have i completed so far', 'what was finished yesterday?']) expect(asksWhatWasDone(words), words).toBe(true)
  for (const words of ['what has to be done this week?', 'is the parser done?', 'finish the parser', 'when will it be done']) expect(asksWhatWasDone(words), words).toBe(false)
})
