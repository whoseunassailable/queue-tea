import { describe, expect, it } from 'vitest'

import type { ChatAction, ChatCard, ChatMessage } from '../../../../shared/chat'
import { meansCard, replacedBy } from './chat_turns'
import { keptMessage } from './kept_message'
import { readWords } from './read_words'

const card = (action: ChatAction, id = 'c'): ChatCard => ({ id, action, title: 'T', lines: [], state: 'waiting', outcome: null })
const message = (action: ChatAction, id = 'c'): ChatMessage => ({ id: `m-${id}`, at: 1, from: 'brewquest', to: null, text: '', card: card(action, id) })
const step = { title: 'One', description: null, priority: 'mid' as const, criteria: [], points: 2, waitsFor: [], after: [] }
const PLAN: ChatAction = { kind: 'plan', title: 'Voice', goal: null, sagaId: null, steps: [step, { ...step, title: 'Two', points: null, waitsFor: [0], after: ['a'] }] }
const NOTE: ChatAction = { kind: 'note', title: 'Clean PC', body: 'Try it.', folder: 'Inbox' }
const MORE: ChatAction = { kind: 'noteAdd', noteId: 'n', title: 'Ideas', text: 'Voice' }
const EVENT: ChatAction = { kind: 'event', event: { title: 'Call', when: { kind: 'timed', start: '2027-01-04T15:00', end: '2027-01-04T16:00', zone: 'UTC' }, place: null, notes: null } }
const AWAY: ChatAction = { kind: 'event', event: { title: 'Away', when: { kind: 'allDay', startDay: '2027-01-04', endDay: '2027-01-05' }, place: 'Lisbon', notes: 'x' } }

describe('kept on this computer', () => {
  it.each([PLAN, NOTE, MORE, EVENT, AWAY, { kind: 'edit', questId: 'a', priority: 'high', due: '2027-01-10', waitsFor: ['b'] }] as ChatAction[])('$kind comes back as it was', action => {
    const one = { ...message(action), notes: [{ id: 'n', title: 'Ideas' }], choices: ['HTML', 'PDF'] }
    expect(keptMessage(JSON.parse(JSON.stringify(one)))).toEqual(one)
  })

  it.each([
    { ...PLAN, steps: [{ ...step, waitsFor: [5] }] },
    { ...PLAN, steps: [{ ...step, waitsFor: [0] }] },
    { ...PLAN, steps: 'x' },
    { ...NOTE, body: 1 },
    { kind: 'event', event: { ...(EVENT as { event: object }).event, when: { kind: 'timed', start: 'later' } } },
    { kind: 'edit', questId: 'a', due: 'soon' },
  ])('one that can’t be right loses its card and keeps its words: %#', action => {
    expect(keptMessage({ ...message(NOTE), text: 'Here.', card: { ...card(NOTE), action } })).toMatchObject({ text: 'Here.' })
    expect(keptMessage({ ...message(NOTE), card: { ...card(NOTE), action } })).not.toHaveProperty('card')
  })
})

describe('a newer card', () => {
  it('takes the place of an older plan with the same goal or a step of it', () => {
    expect(replacedBy([message(PLAN)], { ...PLAN, title: 'Talking', steps: [step] } as ChatAction)).toEqual(['c'])
    expect(replacedBy([message(PLAN)], { ...PLAN, steps: [{ ...step, title: 'Other' }] } as ChatAction)).toEqual(['c'])
    expect(replacedBy([message(PLAN)], { ...PLAN, title: 'Other', steps: [{ ...step, title: 'Other' }] } as ChatAction)).toEqual([])
  })
  it('of a note or an event does so by its title, but a second addition is a second addition', () => {
    expect(replacedBy([message(NOTE)], { ...NOTE, body: 'Better.' } as ChatAction)).toEqual(['c'])
    expect(replacedBy([message(MORE)], { ...MORE, text: 'Something else' } as ChatAction)).toEqual([])
    expect(replacedBy([message(EVENT)], EVENT)).toEqual(['c'])
  })
  it('is agreed to in the words for it', () => {
    for (const [words, action] of [['save it', NOTE], ['ok add it', MORE], ['put it in', EVENT], ['create it', PLAN], ['file them', PLAN]] as const) expect(meansCard(words, card(action)), words).toBe(words !== 'put it in')
  })
})

describe('words for a note', () => {
  it.each([
    ['note: test the update on a clean PC', 'test the update on a clean PC'],
    ['Make a note: buy pears', 'buy pears'],
    ['make a note that Ana said yes', 'Ana said yes'],
    ['take a note: x\ny', 'x\ny'],
    ['write this down: call Ana', 'call Ana'],
  ])('%j', (typed, text) => expect(readWords(typed).asked).toEqual({ kind: 'note', text }))

  it.each(['write a note about the terminal test', 'make a note of that', 'note that one down', 'add a note to my ideas'])('%j is for a mind', typed => expect(readWords(typed).asked).toBeNull())
})
