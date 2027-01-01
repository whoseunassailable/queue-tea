import { describe, expect, it } from 'vitest'

import { keptMessage } from './kept_message'

const card = { id: 'k', action: { kind: 'start', questIds: ['q'] }, title: 'Start this quest', lines: ['Q'], state: 'waiting', outcome: null }
const job = { order: 'Test it', status: 'done', steps: 2, did: [{ kind: 'reading', target: 'a.ts' }], changed: ['a.ts'], started: 1, finished: 2, canGoOn: true, folder: '/p' }
const message = (over: object = {}) => ({ id: 'm', at: 1, from: 'brewquest', to: null, text: 'Hello', ...over })

describe('a message as it was kept', () => {
  it('comes back whole', () => {
    const whole = message({ card, job, quests: [{ id: 'q', title: 'Q', state: 'ready', note: null }], files: ['a.ts'], open: 'a.ts', by: 'gpt-oss', isFailed: true })
    expect(keptMessage(whole)).toEqual(whole)
  })

  it.each([
    { kind: 'add', title: 'X', description: null }, { kind: 'addMany', quests: [{ title: 'X', description: null, priority: 'mid', criteria: [] }] }, { kind: 'putBack', questIds: [] },
    { kind: 'priority', questId: 'q', to: 'high' }, { kind: 'edit', questId: 'q', title: 'X' }, { kind: 'tell', questId: 'q', words: 'x' }, { kind: 'remember', text: 'x' }, { kind: 'send', helper: 'tea-dd', order: 'x', folder: '/p' },
  ])('knows the card $kind', action => expect(keptMessage(message({ card: { ...card, action } }))?.card?.action).toEqual(action))

  it.each([{}, { ...card, lines: 'x' }, { ...card, state: 'odd' }, { ...card, action: { kind: 'rm' } }, { ...card, action: { kind: 'start', questIds: 'q' } }, { ...card, action: { kind: 'send', helper: 'nobody', order: 'x' } }, null])('loses a card it can’t read, not its words', broken => {
    expect(keptMessage(message({ card: broken }))).toEqual(message())
  })

  it('loses other parts it can’t read', () => {
    expect(keptMessage(message({ job: {}, quests: 'x', files: [1], open: 2, by: 3 }))).toEqual(message())
  })

  it('is none without words or a speaker', () => {
    for (const odd of [null, 'x', message({ text: 1 }), message({ from: 'nobody' }), message({ at: 'x' })]) expect(keptMessage(odd)).toBeNull()
  })
})
