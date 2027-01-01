import { describe, expect, it } from 'vitest'

import { READING, TOOLS, wishOf } from './chat_tools'
import type { KnownQuest } from './chat_tools'

const known: KnownQuest[] = [{ id: 'a', title: 'Build the parser', state: 'queued' }, { id: 'b', title: 'Create lesson', state: 'current' }, { id: 'c', title: 'Create lesson page', state: 'done' }]
const wish = (name: string, given: Record<string, unknown>) => wishOf({ function: { name, arguments: given } }, known)

describe('what a model may ask for', () => {
  it('has no tool that finishes, commits, merges, deletes or types into a terminal', () => {
    expect(TOOLS.map(tool => tool.function.name)).toEqual(['list_files', 'read_file', 'search_files', 'read_quest', 'read_changes', 'recent_commits', 'read_diff', 'find_notes', 'search_talk', 'show_to_person', 'start_quests', 'put_back', 'set_priority', 'edit_quest', 'add_quests', 'tell_session', 'remember', 'ask_helper', 'send_helper'])
    for (const name of ['finish_quest', 'commit', 'delete_file', 'run_command', 'constructor']) expect(wish(name, {}).kind).toBe('wrong')
  })

  it('reads at once, and only offers what changes something', () => {
    expect(wish('read_file', { path: './src\\a.ts' })).toEqual({ kind: 'look', look: { kind: 'file', path: 'src/a.ts', from: 1 } })
    expect(wish('search_files', { text: 'x' })).toEqual({ kind: 'look', look: { kind: 'search', text: 'x' } })
    expect(wish('read_quest', { quest: 'parser' })).toEqual({ kind: 'look', look: { kind: 'quest', questId: 'a' } })
    expect(wish('show_to_person', { path: 'a.ts' })).toEqual({ kind: 'open', path: 'a.ts' })
    expect(wish('start_quests', { quests: ['Build the parser', 'a'] })).toEqual({ kind: 'act', action: { kind: 'start', questIds: ['a'] } })
    expect(wish('put_back', { quests: ['Create lesson'] })).toEqual({ kind: 'act', action: { kind: 'putBack', questIds: ['b'] } })
    expect(wish('set_priority', { quest: 'a', to: 'high' })).toEqual({ kind: 'act', action: { kind: 'priority', questId: 'a', to: 'high' } })
    expect(wish('add_quest', { title: ' New ', description: '' })).toEqual({ kind: 'act', action: { kind: 'add', title: 'New', description: null, priority: 'mid', criteria: [] } })
    expect(wish('send_helper', { helper: 'tea-dd', order: 'Test it' })).toEqual({ kind: 'act', action: { kind: 'send', helper: 'tea-dd', order: 'Test it' } })
  })

  it('looks around as far as it needs to', () => {
    expect(wish('list_files', { folder: './src/' })).toEqual({ kind: 'look', look: { kind: 'folder', path: 'src' } })
    expect(wish('list_files', {})).toEqual({ kind: 'look', look: { kind: 'folder', path: '' } })
    expect(wish('read_file', { path: 'a.ts', from_line: '120' })).toEqual({ kind: 'look', look: { kind: 'file', path: 'a.ts', from: 120 } })
    expect(wish('recent_commits', {})).toEqual({ kind: 'look', look: { kind: 'commits' } })
    expect(wish('read_diff', { commit: 'ab12cd3' })).toEqual({ kind: 'look', look: { kind: 'diff', commit: 'ab12cd3', questId: null, path: null } })
    expect(wish('read_diff', { quest: 'Create lesson', path: 'a.ts', commit: '' })).toEqual({ kind: 'look', look: { kind: 'diff', commit: null, questId: 'b', path: 'a.ts' } })
    expect(wish('find_notes', { text: '' })).toEqual({ kind: 'look', look: { kind: 'notes', text: '' } })
    expect(wish('search_talk', { text: 'timer' })).toEqual({ kind: 'look', look: { kind: 'talk', text: 'timer' } })
  })

  it('offers to change a quest, and only the parts that were named', () => {
    expect(wish('edit_quest', { quest: 'a', title: 'Build it', description: '', done_when: ['It parses', ' '] })).toEqual({ kind: 'act', action: { kind: 'edit', questId: 'a', title: 'Build it', criteria: ['It parses'] } })
    expect(wish('edit_quest', { quest: 'a' }).kind).toBe('wrong')
    expect(wish('edit_quest', { quest: 'c', title: 'x' }).kind).toBe('wrong')
  })

  it('offers several quests on one card, with what shows each is done', () => {
    expect(wish('add_quests', { quests: [{ title: 'One', description: 'First', priority: 'High', done_when: ['It runs'] }, { title: 'Two' }] })).toEqual({ kind: 'act', action: { kind: 'addMany', quests: [{ title: 'One', description: 'First', priority: 'high', criteria: ['It runs'] }, { title: 'Two', description: null, priority: 'mid', criteria: [] }] } })
    expect(wish('add_quests', { quests: [{ title: 'One' }] })).toEqual({ kind: 'act', action: { kind: 'add', title: 'One', description: null, priority: 'mid', criteria: [] } })
  })

  it('does not offer a quest that is there already', () => {
    expect(wish('add_quests', { quests: [{ title: 'build the parser' }] })).toMatchObject({ kind: 'wrong', why: expect.stringContaining('already') })
  })

  it('offers words for the session of a running quest, and something to remember', () => {
    expect(wish('tell_session', { quest: 'Create lesson', words: 'Use the new parser' })).toEqual({ kind: 'act', action: { kind: 'tell', questId: 'b', words: 'Use the new parser' } })
    expect(wish('tell_session', { quest: 'a', words: 'x' }).kind).toBe('wrong')
    expect(wish('remember', { text: 'Tests first' })).toEqual({ kind: 'act', action: { kind: 'remember', text: 'Tests first' } })
  })

  // A model knows the helpers by the names it was given, not by their ids.
  it.each([['Chai-pter', 'chai-pter'], ['@Tea-DD', 'tea-dd'], ['Commit Chai-n', 'commit-chai-n'], ['queue-tea:mocha-mockup', 'mocha-mockup'], ['Tea‑Concile', 'tea-concile']])('sends %s by any of its names', (helper, id) => {
    expect(wish('send_helper', { helper, order: 'x' })).toEqual({ kind: 'act', action: { kind: 'send', helper: id, order: 'x' } })
  })

  it('takes a priority however it is written', () => {
    expect(wish('set_priority', { quest: 'a', to: ' Urgent' })).toEqual({ kind: 'act', action: { kind: 'priority', questId: 'a', to: 'urgent' } })
  })

  it.each([
    ['start_quests', { quests: ['Create lesson'] }, 'not in the backlog'],
    ['start_quests', { quests: ['Build the parser', 'Nothing'] }, 'no quest called "Nothing"'],
    ['start_quests', { quests: 'all' }, 'as a list'],
    ['put_back', { quests: ['Build the parser'] }, 'not running'],
    ['read_quest', { quest: 'create' }, 'fits several quests'],
    ['set_priority', { quest: 'a', to: 'highest' }, 'one of urgent'],
    ['add_quest', { title: '' }, 'title'],
    ['send_helper', { helper: 'tea-cide', order: 'x' }, 'one of'],
    ['send_helper', { helper: 'tea-dd', order: ' ' }, 'complete order'],
    ['read_file', { path: 7 }, 'path'],
  ])('tells the model what was wrong with %s %j', (name, given, why) => {
    const said = wish(name, given)
    expect(said.kind === 'wrong' ? said.why : said).toContain(why)
  })
})

it('takes the calls a model makes out of habit', () => {
  // gpt-oss learned to read with a tool called open.
  for (const name of ['open_file', 'open']) expect(wishOf({ function: { name, arguments: { path: 'a.ts', line_start: 80, line_end: 200 } } }, [])).toEqual({ kind: 'look', look: { kind: 'file', path: 'a.ts', from: 80 } })
  expect(wishOf({ function: { name: 'add_quests', arguments: { quests: ['Oil the hinge'] } } }, [])).toMatchObject({ kind: 'act', action: { kind: 'add', title: 'Oil the hinge', criteria: [] } })
})

it('has what only reads apart from what offers something', () => {
  expect(READING.map(one => one.function.name)).toEqual(['list_files', 'read_file', 'search_files', 'read_quest', 'read_changes', 'recent_commits', 'read_diff', 'find_notes', 'search_talk', 'show_to_person', 'ask_helper'])
})

it('leaves no letter nobody sees in an order, and keeps an emoji whole', () => {
  const unseen = ['\u200b', '\u200c', '\u200d', '\u200f', '\u061c', '\u00ad', '\u2028', '\u3164', '\ufe0f', '\u{e0101}', '\u115f', '\u034f', '\u180e', '\u2800']
  expect(wishOf({ function: { name: 'send_helper', arguments: { helper: 'tea-dd', order: `Test${unseen.join('')} it \u2764\ufe0f` } } }, [])).toMatchObject({ action: { order: 'Test it \u2764\ufe0f' } })
})

describe('quests that are only on a card', () => {
  const planned = [{ title: 'Dark mode', description: null, priority: 'mid' as const, criteria: [] }, { title: 'Export the chat', description: 'As a file', priority: 'mid' as const, criteria: ['A file is saved'] }]
  const edit = (given: object) => wishOf({ function: { name: 'edit_quest', arguments: given as Record<string, unknown> } }, [], planned)

  it('can be changed there, and the whole card comes again', () => {
    expect(edit({ quest: 'Export', done_when: ['It opens in a browser'] })).toEqual({ kind: 'act', action: { kind: 'addMany', quests: [planned[0], { ...planned[1], criteria: ['It opens in a browser'] }] } })
    expect(edit({ quest: 'Nothing', description: 'x' }).kind).toBe('wrong')
  })

  it('may be named by quest in place of title, as some models do', () => {
    expect(wishOf({ function: { name: 'add_quests', arguments: { quests: [{ quest: 'Dark mode' }] } } }, [])).toMatchObject({ kind: 'act', action: { kind: 'add', title: 'Dark mode' } })
  })
})
