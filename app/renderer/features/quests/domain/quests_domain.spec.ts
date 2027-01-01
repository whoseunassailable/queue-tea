import { describe, expect, it } from 'vitest'

import type { BoardEntry } from '../../../../shared/engine_api'
import { t } from '../../../l10n/en'
import { quest } from '../../../test_support'
import { isTyping, questKeyOf } from '../presentation/state_management/quest_keys'
import { openRow, rowsOf, stepFrom } from './board'
import { asksCriteriaMode, emptyQuestForm, logPathError, partChoicesOf, partModeOf, questOf, sealError, sealOf, tickPart, titleError, validateQuest, withCriteriaMode, withQuestPart } from './quest_form'

const press = (key: string, over: Partial<KeyboardEvent> = {}) => ({ key, metaKey: false, ctrlKey: false, altKey: false, ...over })

describe('the New quest form', () => {
  it('wants a title, in the field’s own words', () => {
    expect(titleError('   ')).toBe('Title is required.')
    expect(titleError('x'.repeat(201))).toBe('Title must be 200 characters or fewer.')
    expect(titleError('Fine')).toBe(undefined)
  })

  it('wants Part of answered when the answer was left open', () => {
    expect(validateQuest({ ...emptyQuestForm([]), title: 'A' })).toEqual({ part: 'Pick a saga, or choose On its own.' })
    expect(validateQuest({ ...emptyQuestForm(['none']), title: 'A' })).toEqual({})
  })

  it('wants a saga title only once New saga is picked', () => {
    expect(validateQuest({ ...emptyQuestForm(['new']), title: 'A' })).toEqual({ sagaTitle: 'Saga title is required.' })
    expect(validateQuest({ ...emptyQuestForm(['new']), title: 'A', sagaTitle: 'S' })).toEqual({})
  })

  it('turns the form into a quest', () => {
    const form = { ...emptyQuestForm(['t-1']), title: ' A ', description: ' Why ', criteria: 'One\n\n  Two  \n' }

    expect(questOf(form)).toEqual({ title: 'A', priority: 'mid', difficulty: 'medium', parent: { kind: 'task', id: 't-1' }, description: 'Why', criteria: ['One', 'Two'], criteriaByParent: null, helpers: ['commit-chai-n', 'mocha-mockup', 'chai-pter', 'tea-dd', 'tea-cide'] })
    expect(questOf({ ...emptyQuestForm(['none']), title: 'A' }).parent).toEqual({ kind: 'none' })
    expect(questOf({ ...emptyQuestForm(['new']), title: 'A', sagaTitle: ' S ' }).parent).toEqual({ kind: 'new', title: 'S' })
  })

  it('ticks: On its own clears the sagas, a saga clears On its own, and sagas keep the order they were ticked', () => {
    expect(tickPart(['t-1'], 'none')).toEqual(['none'])
    expect(tickPart(['none'], 't-2')).toEqual(['t-2'])
    expect(tickPart(['t-2'], 't-1')).toEqual(['t-2', 't-1'])
    expect(tickPart(['t-2', 't-1'], 't-2')).toEqual(['t-1'])
    expect(tickPart(['none'], 'none')).toEqual([])
  })

  it('reads On its own as alone, and anything else, nothing ticked too, as In a saga', () => {
    expect(partModeOf(['none'])).toBe('alone')
    expect(partModeOf([])).toBe('saga')
    expect(partModeOf(['t-1', 'new'])).toBe('saga')
  })

  it('a quest picked to become a saga swaps for the last one picked, and keeps the sagas ticked', () => {
    const quests = ['q-1', 'q-2']

    expect(withQuestPart(['none'], quests, 'q-1')).toEqual(['q-1'])
    expect(withQuestPart(['t-1', 'q-1'], quests, 'q-2')).toEqual(['t-1', 'q-2'])
    expect(withQuestPart(['t-1', 'q-2'], quests, null)).toEqual(['t-1'])
  })

  it('lists sagas, the active one first, and puts quests without chapters behind the select', () => {
    const offered = {
      features: [
        { id: 'insole', title: 'Insole', detail: '0/6 done', progress: { done: 0, total: 6 } },
        { id: 'mana', title: 'Mana', detail: null },
        { id: 'notes', title: 'Notes', detail: '2/5 done', progress: { done: 2, total: 5 } },
      ],
      lone: [{ id: 'docs', title: 'Docs', detail: null }],
    }

    const { sagas, quests } = partChoicesOf(offered, 'notes')
    expect(sagas).toEqual([
      { id: 'notes', title: 'Notes', isActive: true, done: 2, total: 5 },
      { id: 'insole', title: 'Insole', isActive: false, done: 0, total: 6 },
    ])
    expect(quests.map(quest => quest.id)).toEqual(['mana', 'docs'])
    // A quest the board picked joins where it belongs, once.
    expect(partChoicesOf(offered, null, { id: 'big', title: 'Big', detail: null, progress: { done: 1, total: 2 } }).sagas[0]?.id).toBe('big')
    expect(partChoicesOf(offered, null, { id: 'docs', title: 'Docs', detail: null }).quests.map(quest => quest.id)).toEqual(['mana', 'docs'])
  })

  it('asks one set or a set each only with two sagas or more, a new one counted', () => {
    expect(asksCriteriaMode(emptyQuestForm(['t-1']))).toBe(false)
    expect(asksCriteriaMode(emptyQuestForm(['t-1', 'new']))).toBe(true)
    expect(asksCriteriaMode(emptyQuestForm(['none']))).toBe(false)
  })

  it('files two sagas and a new one as several, with one set of criteria for all of them', () => {
    const form = { ...emptyQuestForm(['t-1', 't-2', 'new']), title: 'Sign in', sagaTitle: ' Guests ', criteria: 'Tests pass' }

    expect(questOf(form)).toMatchObject({ parent: { kind: 'several', ids: ['t-1', 't-2'], title: 'Guests' }, criteria: ['Tests pass'], criteriaByParent: null })
    expect(questOf({ ...form, parts: ['t-1', 't-2'] }).parent).toEqual({ kind: 'several', ids: ['t-1', 't-2'], title: null })
  })

  it('a set for each saga starts from what was written for all, and files a list for each, the new one by its key', () => {
    const form = withCriteriaMode({ ...emptyQuestForm(['t-1', 'new']), title: 'Sign in', sagaTitle: 'Admins', criteria: 'Tests pass' }, 'each')

    expect(form.criteriaFor).toEqual({ 't-1': 'Tests pass', new: 'Tests pass' })
    const quest = questOf({ ...form, criteriaFor: { 't-1': 'Users land on home\n', new: ' Admins see the log ' } })
    expect([quest.criteria, quest.criteriaByParent]).toEqual([[], { 't-1': ['Users land on home'], new: ['Admins see the log'] }])
    // Back to one saga, the sets aren't asked and the one box is used.
    expect(questOf({ ...form, parts: ['t-1'] })).toMatchObject({ parent: { kind: 'task', id: 't-1' }, criteria: ['Tests pass'], criteriaByParent: null })
  })
})

describe('the Seal form', () => {
  it('wants a quest or a reason', () => {
    expect(sealError({ waitFor: null, reason: '  ' })).toBe('Pick a quest to wait for, or write a reason.')
    expect(sealError({ waitFor: 'x', reason: '' })).toBe(undefined)
    expect(sealError({ waitFor: null, reason: 'Later' })).toBe(undefined)
  })

  it('says which', () => {
    expect(sealOf({ waitFor: 'x', reason: '' })).toEqual({ waitFor: 'x' })
    expect(sealOf({ waitFor: null, reason: ' Later ' })).toEqual({ reason: 'Later' })
  })
})

describe('the task log path', () => {
  it('takes the default path in a realm on a Windows drive', () => {
    expect(logPathError('docs/task_log.md', 'D:\\p\\mine')).toBe(undefined)
  })

  it('refuses a folder written with a backslash, as with a slash', () => {
    expect(logPathError('docs\\', 'D:\\p\\mine')).toBe(t.finish.pathBad)
    expect(logPathError('docs/', 'D:\\p\\mine')).toBe(t.finish.pathBad)
  })

  it('refuses a Windows path into a parent folder', () => {
    expect(logPathError('..\\x.md', 'D:\\p\\mine')).toBe(t.finish.pathOutside)
  })

  it('refuses a NUL character, as main does', () => {
    expect(logPathError('docs/a\0b.md', 'D:\\p\\mine')).toBe(t.finish.pathBad)
  })

  it('takes the default path in a POSIX realm', () => {
    expect(logPathError('docs/task_log.md', '/p/mine')).toBe(undefined)
  })
})

describe('the board as rows', () => {
  const saga: BoardEntry = {
    kind: 'saga',
    quest: quest({ id: 'saga' }),
    chapters: [quest({ id: 'star', title: 'Star', isStar: true, why: 'urgent' }), quest({ id: 'two' })],
    progress: { done: 0, total: 2, current: 0, blocked: 0 },
    hasStar: true,
    shared: [],
  }

  it('puts chapters directly under their saga', () => {
    expect(rowsOf([saga]).map(r => [r.quest.id, r.isChapter])).toEqual([
      ['saga', false],
      ['star', true],
      ['two', true],
    ])
  })

  it('a folded saga hides its chapters and keeps the ★ on show', () => {
    const rows = rowsOf([saga], ['saga'])

    expect(rows.map(r => r.quest.id)).toEqual(['saga'])
    expect(rows[0]?.foldedStar?.title).toBe('Star')
  })

  it('opens the picked quest, else the ★, else the first', () => {
    const rows = rowsOf([saga])

    expect(openRow(rows, 'two')?.quest.id).toBe('two')
    expect(openRow(rows, undefined)?.quest.id).toBe('star')
    expect(openRow(rows, 'gone')?.quest.id).toBe('star')
    expect(openRow([], undefined)).toBe(null)
  })

  it('steps through the rows and stops at the ends', () => {
    const rows = rowsOf([saga])

    expect(stepFrom(rows, 'star', 1)?.quest.id).toBe('two')
    expect(stepFrom(rows, 'two', 1)?.quest.id).toBe('two')
    expect(stepFrom(rows, 'saga', -1)?.quest.id).toBe('saga')
    expect(stepFrom([], undefined, 1)).toBe(null)
  })
})

describe('the keys', () => {
  it('are the terminal’s letters', () => {
    expect(questKeyOf(press('f'))).toEqual({ kind: 'playNext' })
    expect(questKeyOf(press('k'))).toEqual({ kind: 'seal' })
    expect(questKeyOf(press('u'))).toEqual({ kind: 'unseal' })
    expect(questKeyOf(press('p'))).toEqual({ kind: 'partOf' })
    expect(questKeyOf(press('a'))).toEqual({ kind: 'activeSaga' })
    expect(questKeyOf(press('x'))).toEqual({ kind: 'remove' })
    expect(questKeyOf(press('Backspace'))).toEqual({ kind: 'remove' })
  })

  it('1 to 5 set the priority, urgent to low', () => {
    expect(questKeyOf(press('1'))).toEqual({ kind: 'priority', priority: 'urgent' })
    expect(questKeyOf(press('5'))).toEqual({ kind: 'priority', priority: 'low' })
    expect(questKeyOf(press('6'))).toBe(null)
    expect(questKeyOf(press('0'))).toBe(null)
  })

  it('open the session with ⌘ or Ctrl and Return', () => {
    expect(questKeyOf(press('Enter', { metaKey: true }))).toEqual({ kind: 'open' })
    expect(questKeyOf(press('Enter', { ctrlKey: true }))).toEqual({ kind: 'open' })
    expect(questKeyOf(press('Enter'))).toEqual({ kind: 'detail' })
  })

  it('leave anything with ⌘ alone', () => {
    expect(questKeyOf(press('k', { metaKey: true }))).toBe(null)
    expect(questKeyOf(press('1', { ctrlKey: true }))).toBe(null)
  })

  it('know a text field when they are in one', () => {
    expect(isTyping({ tagName: 'INPUT' } as unknown as EventTarget)).toBe(true)
    expect(isTyping({ tagName: 'TEXTAREA' } as unknown as EventTarget)).toBe(true)
    expect(isTyping({ tagName: 'BUTTON' } as unknown as EventTarget)).toBe(false)
    expect(isTyping(null)).toBe(false)
  })
})
