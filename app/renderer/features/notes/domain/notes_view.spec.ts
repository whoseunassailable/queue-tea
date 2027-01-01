import { lexer } from 'marked'
import type { Token, Tokens } from 'marked'
import { describe, expect, it } from 'vitest'

import type { ReadableView } from '../../workspace/state_management/workspace_store'
import { NOTE_TYPES } from '../../../../shared/notes'
import { t } from '../../../l10n/en'
import { activeQuest, note, projectView, quest } from '../../../test_support'
import type { QuestLine } from './notes_view'
import { BREW_MOODS, brewMoodOf, byName, captureOf, dailyBodyOf, dayError, folderError, folderNameError, foldersOf, isDay, journalOf, linkOptionsOf, linkQueryAt, matches, questGroupsOf, questLineOf, questLinesOf, tagsError, tagsOf, templateChange, titleError, toggleTaskAt, unmarked, withLink, linkPicksOf, sheetMoodOf } from './notes_view'

describe('days', () => {
  it.each(['2026-11-17', '2024-02-29', '2026-12-31', '2027-01-01'])('%s is a day', title => {
    expect(isDay(title)).toBe(true)
  })

  it.each(['2026-02-30', '2026-02-29', '2026-13-01', '2026-00-10', '2026-11-00', '2026-11-32', '2026-11-7', ' 2026-11-17', '2026-11-17 2', '2026/11/17', 'Plan', ''])('%j is not a day', title => {
    expect(isDay(title)).toBe(false)
  })

  it('a blank day is required, a day that is not a date says how to write one, and a real day passes', () => {
    expect(dayError('')).toBe('Day is required.')
    expect(dayError('   ')).toBe('Day is required.')
    expect(dayError('2026-02-30')).toBe('Enter a day as a date, like 2026-11-17.')
    expect(dayError('tomorrow')).toBe('Enter a day as a date, like 2026-11-17.')
    expect(dayError(' 2026-11-17 ')).toBeUndefined()
  })
})

describe('the daily template', () => {
  it('a new day starts from the built-in text when the realm has no Daily template note', () => {
    expect(dailyBodyOf([note({ title: 'Plan', body: '# {{date}}' })], '2026-11-17')).toBe(t.notebook.templates.daily)
  })

  it('a Daily template note in any case gives its text, with the day and title put in for every placeholder', () => {
    const notes = [note({ id: 'tpl', title: 'daily TEMPLATE', body: '# {{date}}\n\n{{ title }} · {{  date }} · {{title}}' })]

    expect(dailyBodyOf(notes, '2026-11-17', 'Standup')).toBe('# 2026-11-17\n\nStandup · 2026-11-17 · Standup')
    expect(dailyBodyOf(notes, '2026-11-17')).toBe('# 2026-11-17\n\n2026-11-17 · 2026-11-17 · 2026-11-17')
  })

  it('a blank Daily template note falls back to the built-in text', () => {
    expect(dailyBodyOf([note({ title: 'Daily template', body: '  \n\t\n' })], '2026-11-17')).toBe(t.notebook.templates.daily)
  })

  it('an archived Daily template note is ignored', () => {
    expect(dailyBodyOf([note({ title: 'Daily template', body: 'Old {{date}}', isArchived: true })], '2026-11-17')).toBe(t.notebook.templates.daily)
  })

  it('a title holding $& or $1 goes in as it is written', () => {
    const notes = [note({ title: 'Daily template', body: '{{title}} on {{date}}' })]

    expect(dailyBodyOf(notes, '2026-11-17', 'Costs $& and $1 and $$')).toBe('Costs $& and $1 and $$ on 2026-11-17')
  })
})

describe('the journal', () => {
  const rows = (notes: Parameters<typeof journalOf>[0], query: string) => journalOf(notes, query).map(group => [group.folder, group.notes.map(n => n.title)])

  it('lists only live notes titled with a real day, newest first, one group per month', () => {
    const notes = [
      note({ id: 'a', title: '2026-10-31' }),
      note({ id: 'b', title: '2026-11-03', folder: 'Ideas' }),
      note({ id: 'c', title: '2025-12-24' }),
      note({ id: 'd', title: '2026-11-17' }),
      note({ id: 'e', title: '2026-11-10', isArchived: true }),
      note({ id: 'f', title: '2026-11-17 2' }),
      note({ id: 'g', title: '2026-02-30' }),
      note({ id: 'h', title: 'Daily template' }),
    ]

    expect(rows(notes, '')).toEqual([
      ['Nov 2026', ['2026-11-17', '2026-11-03']],
      ['Oct 2026', ['2026-10-31']],
      ['Dec 2025', ['2025-12-24']],
    ])
  })

  it('search keeps the days whose title, text or tags match', () => {
    const notes = [note({ id: 'a', title: '2026-11-17', body: 'Standup went well' }), note({ id: 'b', title: '2026-11-16', tags: ['standup'] }), note({ id: 'c', title: '2026-10-02' })]

    expect(rows(notes, 'standup')).toEqual([['Nov 2026', ['2026-11-17', '2026-11-16']]])
    expect(rows(notes, '2026-10')).toEqual([['Oct 2026', ['2026-10-02']]])
    expect(rows(notes, 'missing')).toEqual([])
  })

  it('is empty with no days', () => {
    expect(journalOf([note()], '')).toEqual([])
  })
})

describe('note templates', () => {
  it.each(NOTE_TYPES)('starts a %s note with its own text and leaves the folder alone', type => {
    const patch = templateChange(type, 'My note', [], 'me', '2026-11-07')

    expect(patch).toEqual({ type, body: t.notebook.templates[type] })
    expect(patch.body!.length).toBeGreaterThan(20)
  })

  it('gives an untitled daily note today’s next free title, leaving a chosen title alone', () => {
    const notes = [note({ title: '2026-11-07' }), note({ id: 'next', title: '2026-11-07 2' })]

    expect(templateChange('daily', 'Untitled 2', notes, 'me', '2026-11-07').title).toBe('2026-11-07 3')
    expect(templateChange('daily', 'My journal', notes, 'me', '2026-11-07').title).toBeUndefined()
    expect(templateChange('idea', 'Untitled', notes, 'me', '2026-11-07').title).toBeUndefined()
  })

  it('a Daily note starts from the realm’s Daily template, with today and its title put in', () => {
    const notes = [note({ id: 'tpl', title: 'Daily template', body: '# {{date}} · {{title}}' }), note({ id: 'taken', title: '2026-11-07' })]

    expect(templateChange('daily', 'Untitled', notes, 'me', '2026-11-07')).toEqual({ type: 'daily', title: '2026-11-07 2', body: '# 2026-11-07 · 2026-11-07 2' })
    expect(templateChange('daily', 'My journal', notes, 'me', '2026-11-07')).toEqual({ type: 'daily', body: '# 2026-11-07 · My journal' })
    expect(templateChange('idea', 'Untitled', notes, 'me', '2026-11-07').body).toBe(t.notebook.templates.idea)
  })
})

describe('quick capture', () => {
  it('makes the line the title when it fits, with no body', () => {
    expect(captureOf('  Try a graph view  ')).toEqual({ title: 'Try a graph view', folder: 'Inbox', body: '' })
    expect(captureOf('   ')).toBeNull()
  })

  it('cleans what a title cannot hold, and keeps the whole text as the body', () => {
    expect(captureOf('Link [[Plan]] #idea\nmore')).toEqual({ title: 'Link Plan idea', folder: 'Inbox', body: 'Link [[Plan]] #idea\nmore' })
    const long = captureOf(`${'word '.repeat(30)}end`)!
    expect(long.title.length).toBeLessThanOrEqual(81)
    expect(long.title.endsWith('…')).toBe(true)
  })
})

describe('checks', () => {
  it('a title is required, short enough, and free of link marks', () => {
    expect(titleError(' ')).toBe('Title is required.')
    expect(titleError('a|b')).toMatch(/can't have/)
    expect(titleError('x'.repeat(201))).toMatch(/200/)
    expect(titleError('Fine')).toBeUndefined()
  })

  it('a folder is one level', () => {
    expect(folderError('a/b')).toBe('A folder is one level, so leave out /.')
    expect(folderError('Research')).toBeUndefined()
  })

  it('a renamed folder must have a name within the folder limits', () => {
    expect(folderNameError('  ')).toBe(t.notebook.folderRequired)
    expect(folderNameError('a/b')).toBe(t.notebook.folderSlash)
    expect(folderNameError('x'.repeat(61))).toBe(t.notebook.folderLong)
    expect(folderNameError('Plans')).toBeUndefined()
  })

  it('tags come from commas, without # or repeats, with spaces as -', () => {
    expect(tagsOf('#a, b, a, ,, deep work')).toEqual(['a', 'b', 'deep-work'])
    expect(tagsError(Array.from({ length: 21 }, (_, i) => `t${i}`).join(','))).toMatch(/20/)
  })
})

describe('the link picker', () => {
  it('opens on [[ before the caret, on the same line, until it is closed', () => {
    expect(linkQueryAt('See [[Pl', 8)).toEqual({ start: 6, query: 'Pl' })
    expect(linkQueryAt('See [[', 6)).toEqual({ start: 6, query: '' })
    expect(linkQueryAt('See [[Plan]] ', 13)).toBeNull()
    expect(linkQueryAt('[[a\nb', 5)).toBeNull()
  })

  it('puts the title in and closes the link, over a ]] already there', () => {
    expect(withLink('See [[Pl and', 6, 8, 'Plan')).toEqual({ body: 'See [[Plan]] and', caret: 12 })
    expect(withLink('See [[]]', 6, 6, 'Plan')).toEqual({ body: 'See [[Plan]]', caret: 12 })
  })
})

describe('ticking a box in the Read view', () => {
  const body = ['- [ ] one', '- [x] two', '  - [ ] nested', '', '1. [ ] ordered', '', '> [!warning] Careful', '> - [ ] quoted', '', '```', '- [ ] not a task, in code', '```', '- [ ]', '* [ ] star'].join('\n')
  // The boxes marked draws, in the order it draws them.
  const boxes = (tokens: Token[]): Tokens.ListItem[] =>
    tokens.flatMap(token => [...(token.type === 'list_item' && (token as Tokens.ListItem).task ? [token as Tokens.ListItem] : []), ...boxes([...('items' in token ? (token.items as Token[]) : []), ...('tokens' in token && token.type !== 'list_item' ? (token.tokens as Token[]) : []), ...(token.type === 'list_item' ? ((token as Tokens.ListItem).tokens ?? []) : [])])])

  it('counts the lines in the order marked draws the boxes, leaving out code and empty boxes', () => {
    const drawn = boxes(lexer(body)).map(item => item.text.split('\n')[0])

    expect(drawn).toEqual(['one', 'two', 'nested', 'ordered', 'quoted', 'star'])
    drawn.forEach((text, i) => {
      const changed = toggleTaskAt(body, i).split('\n').filter((line, n) => line !== body.split('\n')[n])
      expect(changed).toHaveLength(1)
      expect(changed[0]).toContain(text)
    })
  })

  it('ticks an open box and opens a ticked one, keeping the rest of the line', () => {
    expect(toggleTaskAt('- [ ] one', 0)).toBe('- [x] one')
    expect(toggleTaskAt('  - [X] two', 0)).toBe('  - [ ] two')
    expect(toggleTaskAt('- [ ] one', 3)).toBe('- [ ] one')
  })
})

describe('the picker’s order', () => {
  it('puts titles starting with the text first, then a word starting with it, then anywhere', () => {
    const notes = [note({ id: '1', title: 'Misplan' }), note({ id: '2', title: 'The plan' }), note({ id: '3', title: 'Plan B' }), note({ id: '4', title: 'Planet', isArchived: true }), note({ id: 'me', title: 'Plan me' })]

    expect(linkOptionsOf(notes, 'pla', 'me', 8).map(n => n.title)).toEqual(['Plan B', 'The plan', 'Misplan'])
  })
})

describe('quests in the link picker', () => {
  const line = (title: string | null, state: QuestLine['state']): QuestLine => ({ title, state, priority: 'mid', difficulty: 'medium' })

  it('keeps three of eight rows for quests, then fills unused space from either side', () => {
    const notes = Array.from({ length: 10 }, (_, i) => note({ id: `n-${i}`, title: `Plan ${i}` }))
    const quests = new Map(Array.from({ length: 10 }, (_, i) => [`t-${i}`, line(`Plan quest ${i}`, 'waiting')]))
    const picks = linkPicksOf(notes, quests, '', 'here', 8, 3)
    expect([picks.notes.length, picks.quests.length]).toEqual([5, 3])
    const fewNotes = linkPicksOf(notes.slice(0, 1), quests, '', 'here', 8, 3)
    expect([fewNotes.notes.length, fewNotes.quests.length]).toEqual([1, 7])
    const fewQuests = linkPicksOf(notes, new Map([...quests].slice(0, 1)), '', 'here', 8, 3)
    expect([fewQuests.notes.length, fewQuests.quests.length]).toEqual([7, 1])
    expect(linkPicksOf([], quests, '', 'here', 8, 3).quests).toHaveLength(8)
    expect(linkPicksOf(notes, new Map(), '', 'here', 8, 3).notes).toHaveLength(8)
  })

  it('ranks matching titles before state, then active, waiting and sealed, excluding done and gone', () => {
    const quests = new Map([
      ['t-1', line('Misplan', 'active')], ['t-2', line('The plan', 'active')],
      ['t-3', line('Plan sealed', 'sealed')], ['t-4', line('Plan waiting', 'waiting')],
      ['t-5', line('Plan active', 'active')], ['t-6', line('Plan done', 'done')],
      ['t-7', line(null, 'gone')], ['t-8', line('Other', 'waiting')],
    ])
    expect(linkPicksOf([], quests, ' PLA ', 'here', 8, 3).quests.map(q => q.id)).toEqual(['t-5', 't-4', 't-3', 't-2', 't-1'])
    expect(linkPicksOf([], quests, 'no match', 'here', 8, 3)).toEqual({ notes: [], quests: [] })
  })

  it('offers a same-titled note and quest, while omitting archived, current and reserved note titles', () => {
    const notes = [note({ id: 'here' }), note({ id: 'old', isArchived: true }), note({ id: 'reserved', title: 'quest:t-abc' }), note({ id: 'plan', title: 'Plan' })]
    const picks = linkPicksOf(notes, new Map([['t-abc', line('Plan', 'waiting')]]), '', 'here', 8, 3)
    expect(picks.notes.map(n => n.id)).toEqual(['plan'])
    expect(picks.quests.map(q => q.id)).toEqual(['t-abc'])
    expect(withLink('See [[pl]] after', 6, 8, 'quest:t-abc|Plan')).toEqual({ body: 'See [[quest:t-abc|Plan]] after', caret: 24 })
  })
})

describe('the list', () => {
  it('shows pins once at the top, newest first, with a real folder named Pinned kept separate', () => {
    const notes = [note({ id: 'old', isPinned: true, updated: '1' }), note({ id: 'new', folder: 'Inbox', isPinned: true, updated: '2' }), note({ id: 'inbox', folder: 'Inbox' }), note({ id: 'named', folder: 'Pinned' })]

    expect(foldersOf(notes, '', false).map(g => [g.folder, g.notes.map(n => n.id)])).toEqual([[null, ['new', 'old']], ['Inbox', ['inbox']], ['Pinned', ['named']]])
  })

  it('searches pinned notes too, and archived pins show in their own folder', () => {
    const notes = [note({ id: 'pin', isPinned: true, tags: ['special'] }), note({ id: 'archive', isPinned: true, isArchived: true, folder: 'Old' })]

    expect(foldersOf(notes, '#special', false).map(g => [g.folder, g.notes.map(n => n.id)])).toEqual([[null, ['pin']]])
    expect(foldersOf(notes, 'missing', false)).toEqual([])
    expect(foldersOf(notes, '', true).map(g => [g.folder, g.notes.map(n => n.id)])).toEqual([['Old', ['archive']]])
  })

  it('a #word in search matches tags only', () => {
    expect(matches(note({ body: '#security in text', tags: [] }), '#security')).toBe(false)
    expect(matches(note({ tags: ['security'] }), '#sec')).toBe(true)
  })

  it('puts Inbox first, then folders A to Z, newest note first, and searches every word', () => {
    const notes = [note({ id: 'z', folder: 'Zeta' }), note({ id: 'i1', folder: 'Inbox', updated: '1' }), note({ id: 'i2', folder: 'Inbox', updated: '2', tags: ['x'] }), note({ id: 'a', folder: 'Alpha', isArchived: true })]

    expect(foldersOf(notes, '', false).map(g => [g.folder, g.notes.map(n => n.id)])).toEqual([
      ['Inbox', ['i2', 'i1']],
      ['Zeta', ['z']],
    ])
    expect(foldersOf(notes, '', true).map(g => g.folder)).toEqual(['Alpha'])
    expect(foldersOf(notes, 'bug #x', false).flatMap(g => g.notes.map(n => n.id))).toEqual(['i2'])
  })

  it('orders notes saved at the same moment by title, with numbers as numbers', () => {
    const titles = ['Note 10', 'Note 3', 'Note 1', 'Note 11', 'Note 2', 'Note 20']
    const notes = titles.map((title, at) => note({ id: `n${at}`, title, folder: 'Inbox' }))

    expect(foldersOf(notes, '', false)[0]!.notes.map(n => n.title)).toEqual(['Note 1', 'Note 2', 'Note 3', 'Note 10', 'Note 11', 'Note 20'])
  })

  it('a newer note still comes before an older one, whatever its title', () => {
    const notes = [note({ id: 'a', title: 'Note 1', updated: '1' }), note({ id: 'b', title: 'Note 2', updated: '2' })]

    expect(foldersOf(notes, '', false)[0]!.notes.map(n => n.title)).toEqual(['Note 2', 'Note 1'])
  })

  it('orders folders with numbers as numbers, after Inbox', () => {
    const notes = ['Week 10', 'Week 2', 'Inbox', 'Week 1'].map(folder => note({ id: folder, folder }))

    expect(foldersOf(notes, '', false).map(g => g.folder)).toEqual(['Inbox', 'Week 1', 'Week 2', 'Week 10'])
  })

  it('compares names as a person reads them', () => {
    expect(['Step 10', 'Step 9', 'step 1', 'Alpha'].sort(byName)).toEqual(['Alpha', 'step 1', 'Step 9', 'Step 10'])
  })
})

describe('where a filed quest is now', () => {
  it('reads it from the queue: waiting, sealed, in progress, done, or gone', () => {
    const view = projectView('a-000001', {
      ready: [{ kind: 'saga', quest: quest({ id: 'p' }), chapters: [quest({ id: 'c' })], progress: { done: 0, total: 1 } as never, hasStar: false, shared: [] }],
      sealed: [{ kind: 'quest', quest: quest({ id: 's' }) }],
      activeQuests: [activeQuest({ id: 'c', title: 'c' })],
      victories: [{ id: 'd', title: 'Done one', finished: '', minutes: 1, xp: 1 }],
    }) as ReadableView
    const lines = questLinesOf(view)

    expect(['p', 'c', 's', 'd', 'x'].map(id => questLineOf(lines, id).state)).toEqual(['waiting', 'active', 'sealed', 'done', 'gone'])
  })
})

describe('BrewQuest’s moods', () => {
  const calm = { activity: null, reaction: null, isNear: false } as const

  it('has the seven moods, each once', () => {
    expect([...BREW_MOODS].sort()).toEqual(['confused', 'error', 'hover', 'idle', 'success', 'thinking', 'working'])
  })

  it('is idle with nothing going on, and hovers while the pointer is near', () => {
    expect(brewMoodOf(calm)).toBe('idle')
    expect(brewMoodOf({ ...calm, isNear: true })).toBe('hover')
  })

  it('shows what it is busy with over the pointer', () => {
    expect(brewMoodOf({ ...calm, activity: 'thinking', isNear: true })).toBe('thinking')
    expect(brewMoodOf({ ...calm, activity: 'working', isNear: true })).toBe('working')
  })

  it('shows a reaction over the pointer, so filing that ends under it still cheers', () => {
    expect(brewMoodOf({ ...calm, reaction: 'success', isNear: true })).toBe('success')
    expect(brewMoodOf({ ...calm, reaction: 'confused', isNear: true })).toBe('confused')
  })

  it('lets a new step hide an old success or puzzle, but never an error', () => {
    expect(brewMoodOf({ ...calm, activity: 'thinking', reaction: 'success' })).toBe('thinking')
    expect(brewMoodOf({ ...calm, activity: 'working', reaction: 'confused' })).toBe('working')
    expect(brewMoodOf({ activity: 'working', reaction: 'error', isNear: true })).toBe('error')
  })

  it('in the review sheet, works while filing, is upset when filing failed and puzzled with nothing to file', () => {
    const sheet = { isFiling: false, hasFailed: false, isEmpty: false }
    expect(sheetMoodOf(sheet)).toBe('idle')
    expect(sheetMoodOf({ ...sheet, isFiling: true, hasFailed: true })).toBe('working')
    expect(sheetMoodOf({ ...sheet, hasFailed: true })).toBe('error')
    expect(sheetMoodOf({ ...sheet, isEmpty: true })).toBe('confused')
  })
})

describe('the quests a note filed, grouped', () => {
  it('puts checklist quests under the parent before them, and drafted ones under the quest they were filed under', () => {
    const groups = questGroupsOf([
      { id: 't-own', item: null },
      { id: 't-1', item: 'Scan' },
      { id: 't-new', item: null, key: 'd-abcd1234.g1', under: null },
      { id: 't-2', item: null, key: 'd-abcd1234.q1', under: 't-new' },
      { id: 't-3', item: null, key: 'd-abcd1234.q2', under: 't-old' },
      { id: 't-4', item: null, key: 'd-abcd1234.q3', under: null },
      { id: 't-5', item: null, key: 'd-abcd1234.q4', under: 't-old' },
      { id: 't-6', item: null, key: 'd-abcd1234.q5', under: null },
    ])

    expect(groups.map(group => [group.parent?.id ?? null, group.children.map(child => child.id)])).toEqual([
      ['t-own', ['t-1']],
      ['t-new', ['t-2']],
      ['t-old', ['t-3', 't-5']],
      [null, ['t-4', 't-6']],
    ])
  })
})

it.each([
  ['A pear is **ripe** after 12 days. See [[Frost plan]].', 'A pear is ripe after 12 days. See Frost plan.'],
  ['- [ ] ask _Ana_ about `cold_room` and [the door](https://x.test)', 'ask Ana about cold_room and the door'],
  ['## A head', 'A head'],
  ['> 1. ~~old~~ new', 'old new'],
  ['snake_case_stays and 2 * 3 * 4 too', 'snake_case_stays and 2 * 3 * 4 too'],
])('“%s” without its marks', (line, plain) => expect(unmarked(line)).toBe(plain))
