import { describe, expect, it } from 'vitest'

import { questNamed } from './quest_names'

const quests = [{ id: 't-1', title: 'TCH-1 — Build the parser' }, { id: 't-10', title: 'TCH-10 — Create lesson' }, { id: 't-11', title: 'TCH-11 — Validate lesson' }, { id: 't-12', title: 'Parser' }]
const found = (words: string) => {
  const match = questNamed(words, quests)

  return match.kind === 'one' ? match.quest.id : match.kind === 'many' ? match.quests.map(quest => quest.id) : null
}

describe('the quest someone means', () => {
  it.each([
    ['t-10', 't-10'],
    ['parser', 't-12'],
    ['TCH-1', 't-1'],
    ['tch 10', 't-10'],
    ['create lesson', 't-10'],
    ['lesson', ['t-10', 't-11']],
    ['the lesson', null],
    ['“build parser”', 't-1'],
    ['—', null],
    ['nothing like it', null],
  ])('%j', (words, ids) => {
    expect(found(words)).toEqual(ids)
  })
})
