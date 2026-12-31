import { describe, expect, it } from 'vitest'

import { TOOLS, wishOf } from './chat_tools'
import type { KnownQuest } from './chat_tools'

const known: KnownQuest[] = [{ id: 'a', title: 'Build the parser', state: 'queued' }, { id: 'b', title: 'Create lesson', state: 'current' }, { id: 'c', title: 'Create lesson page', state: 'done' }]
const wish = (name: string, given: Record<string, unknown>) => wishOf({ function: { name, arguments: given } }, known)

describe('what a model may ask for', () => {
  it('has no tool that finishes, commits, merges, deletes or types into a terminal', () => {
    expect(TOOLS.map(tool => tool.function.name)).toEqual(['read_file', 'search_files', 'read_quest', 'read_changes', 'open_file', 'start_quests', 'put_back', 'set_priority', 'add_quest', 'send_helper'])
    for (const name of ['finish_quest', 'commit', 'delete_file', 'run_command', 'constructor']) expect(wish(name, {}).kind).toBe('wrong')
  })

  it('reads at once, and only offers what changes something', () => {
    expect(wish('read_file', { path: './src\\a.ts' })).toEqual({ kind: 'look', look: { kind: 'file', path: 'src/a.ts' } })
    expect(wish('search_files', { text: 'x' })).toEqual({ kind: 'look', look: { kind: 'search', text: 'x' } })
    expect(wish('read_quest', { quest: 'parser' })).toEqual({ kind: 'look', look: { kind: 'quest', questId: 'a' } })
    expect(wish('open_file', { path: 'a.ts' })).toEqual({ kind: 'open', path: 'a.ts' })
    expect(wish('start_quests', { quests: ['Build the parser', 'a'] })).toEqual({ kind: 'act', action: { kind: 'start', questIds: ['a'] } })
    expect(wish('put_back', { quests: ['Create lesson'] })).toEqual({ kind: 'act', action: { kind: 'putBack', questIds: ['b'] } })
    expect(wish('set_priority', { quest: 'a', to: 'high' })).toEqual({ kind: 'act', action: { kind: 'priority', questId: 'a', to: 'high' } })
    expect(wish('add_quest', { title: ' New ', description: '' })).toEqual({ kind: 'act', action: { kind: 'add', title: 'New', description: null } })
    expect(wish('send_helper', { helper: 'tea-dd', order: 'Test it' })).toEqual({ kind: 'act', action: { kind: 'send', helper: 'tea-dd', order: 'Test it' } })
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
