import { describe, expect, it } from 'vitest'

import { toolsFor, wishOf } from './chat_tools'
import type { Around, KnownQuest } from './chat_tools'

const known: KnownQuest[] = [{ id: 'a', title: 'Build the parser', state: 'queued' }, { id: 'b', title: 'Paint the shed', state: 'current' }, { id: 'c', title: 'Old work', state: 'done' }, { id: 'n', title: 'Back up each night', state: 'queued' }]
const around: Around = {
  planned: [], asked: '',
  today: '2026-12-31', zone: 'Europe/Lisbon',
  sagas: [{ id: 's', title: 'Backups' }, { id: 's', title: 'Back up each night' }, { id: 'a', title: 'Build the parser' }],
  notes: [{ id: 'n-1', title: 'Ideas for the chat' }, { id: 'n-2', title: 'Ideas for the board' }, { id: 'n-3', title: 'Meeting with Ana' }],
  wouldLoop: (id, on) => id === 'a' && on === 'n',
}
const wish = (name: string, given: Record<string, unknown>, more: Partial<Around> = {}) => wishOf({ function: { name, arguments: given } }, known, { ...around, ...more })
const why = (name: string, given: Record<string, unknown>) => {
  const said = wish(name, given)

  return said.kind === 'wrong' ? said.why : JSON.stringify(said)
}

describe('finding', () => {
  it('looks everywhere, or only where it was told', () => {
    expect(wish('find', { text: 'old session' })).toEqual({ kind: 'look', look: { kind: 'find', text: 'old session', in: null } })
    expect(wish('find', { text: 'ana', in: 'notes' })).toEqual({ kind: 'look', look: { kind: 'find', text: 'ana', in: ['note'] } })
    expect(wish('find', { text: 'x', in: 'everything' })).toMatchObject({ look: { in: null } })
    expect(why('find', { text: '' })).toContain('words')
  })

  it('reads one note whole, by a name that is nearly its own', () => {
    expect(wish('read_note', { note: 'ana' })).toEqual({ kind: 'look', look: { kind: 'note', noteId: 'n-3' } })
    expect(wish('read_note', { note: '' })).toEqual({ kind: 'look', look: { kind: 'note', noteId: null } })
    expect(why('read_note', { note: 'ideas' })).toContain('Ideas for the chat; Ideas for the board')
  })
})

describe('a note', () => {
  it('is offered with its title, text and folder', () => {
    expect(wish('write_note', { title: ' Update test ', text: 'Try it on a clean PC.\n', folder: 'Release' })).toEqual({ kind: 'act', action: { kind: 'note', title: 'Update test', body: 'Try it on a clean PC.', folder: 'Release' } })
  })

  it('has a title a link can hold, and its first line when none was given', () => {
    expect(wish('write_note', { title: 'A [[b]] | c #1', text: 'x' })).toMatchObject({ action: { title: 'A b c 1' } })
    expect(wish('write_note', { text: '# Clean PC\n\nTry it.' })).toMatchObject({ action: { title: 'Clean PC', folder: 'Inbox' } })
  })

  it('that is there already is added to, not written twice', () => {
    expect(why('write_note', { title: 'ideas for the chat', text: 'x' })).toContain('add_to_note')
  })

  it('needs something in it', () => {
    expect(why('write_note', { title: 'Empty', text: ' ' })).toContain('text')
  })

  it('takes more at its end', () => {
    expect(wish('add_to_note', { note: 'Ideas for the chat', text: 'Voice input' })).toEqual({ kind: 'act', action: { kind: 'noteAdd', noteId: 'n-1', title: 'Ideas for the chat', text: 'Voice input' } })
    expect(why('add_to_note', { note: 'Nothing like it', text: 'x' })).toContain('write_note')
  })
})

describe('a plan', () => {
  const steps = [
    { title: 'Pick a speech engine', description: 'Compare two.', done_when: ['One is chosen'], points: 2 },
    { title: 'Add the button', done_when: ['It records'], waits_for: [1], points: 4, priority: 'high' },
    { title: 'Write the docs', waits_for: ['Add the button', 'Build the parser'] },
  ]

  it('is a goal with steps that wait for each other', () => {
    expect(wish('make_plan', { goal: 'Voice input', why: 'Hands free.', steps })).toEqual({ kind: 'act', action: { kind: 'plan', title: 'Voice input', goal: 'Hands free.', sagaId: null, steps: [
      { title: 'Pick a speech engine', description: 'Compare two.', priority: 'mid', criteria: ['One is chosen'], points: 2, waitsFor: [], after: [] },
      { title: 'Add the button', description: null, priority: 'high', criteria: ['It records'], points: 3, waitsFor: [0], after: [] },
      { title: 'Write the docs', description: null, priority: 'mid', criteria: [], points: null, waitsFor: [1], after: ['a'] },
    ] } })
  })

  it('goes under the saga it is for, or the saga of the quest it splits', () => {
    expect(wish('make_plan', { goal: 'backups', steps })).toMatchObject({ action: { sagaId: 's', title: 'Backups' } })
    expect(wish('make_plan', { goal: 'Back up each night', steps })).toMatchObject({ action: { sagaId: 's' } })
  })

  it('tells the model what doesn’t fit', () => {
    expect(why('make_plan', { goal: 'X', steps: [] })).toContain('steps')
    expect(why('make_plan', { steps })).toContain('goal')
    expect(why('make_plan', { goal: 'X', steps: [{ title: 'One', waits_for: [2] }, { title: 'Two', waits_for: [1] }] })).toContain('each other')
    expect(why('make_plan', { goal: 'X', steps: [{ title: 'One', waits_for: [1] }, { title: 'Two' }] })).toContain('itself')
    expect(why('make_plan', { goal: 'X', steps: [{ title: 'One', waits_for: ['Nowhere'] }, { title: 'Two' }] })).toContain('Nowhere')
    expect(why('make_plan', { goal: 'X', steps: [{ title: 'Build the parser' }, { title: 'Back up each night' }] })).toContain('on the board already')
  })

  it('can wait for a later step, which is then put first', () => {
    expect(wish('make_plan', { goal: 'X', steps: [{ title: 'Second', waits_for: [2] }, { title: 'First' }] })).toMatchObject({ action: { steps: [{ title: 'First', waitsFor: [] }, { title: 'Second', waitsFor: [0] }] } })
  })

  it('of one step is just a quest', () => {
    expect(wish('make_plan', { goal: 'X', steps: [{ title: 'One' }] })).toMatchObject({ action: { kind: 'add', title: 'One' } })
  })
})

describe('when something happens', () => {
  it('a quest gets the day it is due', () => {
    expect(wish('edit_quest', { quest: 'parser', due: 'january 10' })).toEqual({ kind: 'act', action: { kind: 'edit', questId: 'a', due: '2027-01-10' } })
    expect(why('edit_quest', { quest: 'parser', due: 'soon' })).toContain('YYYY-MM-DD')
  })

  it('a quest waits for another, unless they would wait for each other', () => {
    expect(wish('edit_quest', { quest: 'Back up', waits_for: ['parser'] })).toEqual({ kind: 'act', action: { kind: 'edit', questId: 'n', waitsFor: ['a'] } })
    expect(why('edit_quest', { quest: 'parser', waits_for: ['Back up each night'] })).toContain('each other')
    expect(why('edit_quest', { quest: 'Paint the shed', waits_for: ['parser'] })).toContain('running')
    expect(why('edit_quest', { quest: 'parser', waits_for: ['Old work'] })).toContain('finished')
  })

  it('a change of only the priority is the small card for it', () => {
    expect(wish('edit_quest', { quest: 'parser', priority: 'High' })).toEqual({ kind: 'act', action: { kind: 'priority', questId: 'a', to: 'high' } })
    expect(wish('edit_quest', { quest: 'parser', priority: 'high', title: 'Parse' })).toEqual({ kind: 'act', action: { kind: 'edit', questId: 'a', title: 'Parse', priority: 'high' } })
    expect(why('edit_quest', { quest: 'parser', priority: 'highest' })).toContain('one of urgent')
  })

  it('an event has a day, and an hour when no end was said', () => {
    expect(wish('add_event', { title: 'Call Ana', day: 'monday', start: '3pm' })).toEqual({ kind: 'act', action: { kind: 'event', event: { title: 'Call Ana', when: { kind: 'timed', start: '2027-01-04T15:00', end: '2027-01-04T16:00', zone: 'Europe/Lisbon' }, place: null, notes: null } } })
    expect(wish('add_event', { title: 'Late', day: '2027-01-04', start: '23:30' })).toMatchObject({ action: { event: { when: { end: '2027-01-05T00:30' } } } })
    expect(wish('add_event', { title: 'Call', day: 'monday', start: '15:00', end: '15:20' })).toMatchObject({ action: { event: { when: { end: '2027-01-04T15:20' } } } })
    expect(wish('add_event', { title: 'Away', day: 'monday', last_day: 'friday' })).toMatchObject({ action: { event: { when: { kind: 'allDay', startDay: '2027-01-04', endDay: '2027-01-04' } } } })
    expect(wish('add_event', { title: 'Away', day: 'monday', last_day: '2027-01-08' })).toMatchObject({ action: { event: { when: { kind: 'allDay', endDay: '2027-01-08' } } } })
    expect(why('add_event', { title: 'Call', day: 'someday' })).toContain('YYYY-MM-DD')
    expect(why('add_event', { title: 'Call', day: 'monday', start: 'late' })).toContain('HH:MM')
  })
})

describe('asking back', () => {
  it('gives the answers to press', () => {
    expect(wish('ask_person', { question: 'Which one?', choices: ['HTML', ' PDF ', 'HTML'] })).toEqual({ kind: 'choices', question: 'Which one?', choices: ['HTML', 'PDF'] })
    expect(why('ask_person', { question: 'Which?', choices: ['Only one'] })).toContain('two to four')
  })
})

it('takes a priority out of a title, however the quest came', () => {
  expect(wish('add_quests', { quests: ['Draw the button (okay priority)'] })).toMatchObject({ action: { title: 'Draw the button', priority: 'okay' } })
  expect(wish('add_quests', { quests: [{ title: 'Draw the button (high priority)' }] })).toMatchObject({ action: { title: 'Draw the button', priority: 'high' } })
  expect(wish('add_quests', { quests: [{ title: 'Draw the button (low)', priority: 'high' }] })).toMatchObject({ action: { title: 'Draw the button (low)', priority: 'high' } })
})

it('asks about a new quest that is nearly one on the board', () => {
  const add = (title: string) => wishOf({ function: { name: 'add_quests', arguments: { quests: [title] } } }, [{ id: 'e', title: 'Export the chat as one page', state: 'queued' }], around)
  expect(add('Export the chat as one page (HTML)')).toMatchObject({ kind: 'wrong', why: expect.stringContaining('edit_quest') })
  expect(add('Export the chat as a PDF for printing')).toMatchObject({ kind: 'act' })
})

it('reads steps that came as one line each', () => {
  const made = wish('make_plan', { goal: 'Voice', steps: ['1. Draw the button (high priority): beside the box', { description: 'Write the wrapper: starts and stops' }, { description: 'Tell people how to use it. In the docs.' }] })
  expect(made).toMatchObject({ kind: 'act', action: { steps: [
    { title: 'Draw the button', priority: 'high', description: 'beside the box' },
    { title: 'Write the wrapper', priority: 'mid', description: 'starts and stops' },
    { title: 'Tell people how to use it', description: 'In the docs.' },
  ] } })
})

describe('a change nobody asked for', () => {
  const change = (asked: string, given: Record<string, unknown>) => wishOf({ function: { name: 'edit_quest', arguments: { quest: 'Build the parser', ...given } } }, known.map(one => ({ ...one, priority: 'mid' as const })), { ...around, asked })
  it('leaves the words of a quest alone when only its priority, day or order was named', () => {
    expect(change('ok then make it high priority', { description: 'Build the parser, really', done_when: ['It parses'], priority: 'high' })).toEqual({ kind: 'act', action: { kind: 'priority', questId: 'a', to: 'high' } })
    expect(change('the parser has to be done by january 10', { title: 'Build the parser by 10 January', due: '2027-01-10' })).toEqual({ kind: 'act', action: { kind: 'edit', questId: 'a', due: '2027-01-10' } })
  })
  it('keeps them when they were named too, or when little was said', () => {
    expect(change('make it high priority and say in the description that it is for Ana', { description: 'For Ana', priority: 'high' })).toMatchObject({ action: { description: 'For Ana', priority: 'high' } })
    expect(change('yes', { description: 'For Ana', priority: 'high' })).toMatchObject({ action: { description: 'For Ana', priority: 'high' } })
  })
  it('sets no day that was not named, and no priority it has already', () => {
    expect(change('the parser is for Ana and her team', { description: 'For Ana', due: '2027-01-01', priority: 'mid' })).toEqual({ kind: 'act', action: { kind: 'edit', questId: 'a', description: 'For Ana' } })
  })
})

it('says what to do for a quest that waits in the backlog already', () => {
  expect(wish('put_back', { quests: ['Build the parser'] })).toMatchObject({ kind: 'wrong', why: expect.stringMatching(/in the backlog already.*edit_quest.*waits_for/s) })
})

it('sends nobody to push, however the order is written', () => {
  for (const order of ['git push origin main', 'Run git commit -am "x"', 'please git merge task/a']) expect(wish('send_helper', { helper: 'commit-chai-n', order }), order).toMatchObject({ kind: 'wrong' })
  expect(wish('send_helper', { helper: 'tea-dd', order: 'Write a test for the push button' })).toMatchObject({ kind: 'act' })
})

it('starts nothing nobody asked to start', () => {
  const start = (asked: string) => wish('start_quests', { quests: ['Build the parser'] }, { asked })
  for (const asked of ['ok then make it okay priority', 'the export should wait until the parser is done', "honestly i'm stuck, everything feels like too much", 'nah something easier']) expect(start(asked), asked).toMatchObject({ kind: 'wrong' })
  for (const asked of ['ok lets do that one', 'fair. lets go with what you said', 'pause the shed and start the parser instead', 'yes', 'can we get going on the parser', 'I want to work on the parser now']) expect(start(asked), asked).toMatchObject({ kind: 'act' })
})

it('sends nobody to do what only the person does', () => {
  for (const order of ['merge task/x into main', 'Please commit and push this', 'Push the branch.']) expect(wish('send_helper', { helper: 'commit-chai-n', order })).toMatchObject({ kind: 'wrong' })
  expect(wish('send_helper', { helper: 'commit-chai-n', order: 'Write a message for what is there now' })).toMatchObject({ kind: 'act' })
})

it('leaves out a step that is on the board already, and lets the others wait for that quest', () => {
  const made = wish('make_plan', { goal: 'Backups', steps: [{ title: 'Back up each night', done_when: ['x'] }, { title: 'Copy the notes', waits_for: [1] }, { title: 'Pack it', waits_for: [2] }] })
  expect(made).toMatchObject({ kind: 'act', action: { steps: [{ title: 'Copy the notes', waitsFor: [], after: ['n'] }, { title: 'Pack it', waitsFor: [0], after: [] }] } })
  expect(wish('make_plan', { goal: 'Backups', steps: [{ title: 'Back up each night' }] })).toMatchObject({ kind: 'wrong' })
})

describe('a day the person named', () => {
  const on = (asked: string, day: string) => wish('add_event', { title: 'Call Ana', day }, { asked })
  it('has to be that weekday', () => {
    expect(on('put a call with ana on monday', '2027-01-02')).toEqual({ kind: 'wrong', why: 'They said monday, and 2027-01-02 is a saturday. The next monday is 2027-01-04.' })
    expect(on('put a call with ana on monday', '2027-01-04')).toMatchObject({ kind: 'act' })
    expect(on('put a call with ana on monday', '2027-01-11')).toMatchObject({ kind: 'act' })
  })
  it('can be any when they named none, or several', () => {
    expect(on('call ana soon', '2027-01-02')).toMatchObject({ kind: 'act' })
    expect(on('call ana monday or tuesday', '2027-01-02')).toMatchObject({ kind: 'act' })
  })
  it('counts for the day a quest is due too', () => {
    expect(wish('edit_quest', { quest: 'Build the parser', due: '2027-01-02' }, { asked: 'the parser is due friday' })).toMatchObject({ kind: 'wrong' })
  })
})

it('gives a wish about the board no tools for the code', () => {
  const names = toolsFor({ canOffer: true, hasCode: false, isForOthers: false }).map(one => one.function.name)
  for (const name of ['find', 'read_note', 'edit_quest', 'add_to_note', 'read_file', 'show_to_person']) expect(names).toContain(name)
  for (const name of ['search_files', 'list_files', 'read_diff', 'ask_helper']) expect(names).not.toContain(name)
  const asking = toolsFor({ canOffer: false, hasCode: true, isForOthers: true }).map(one => one.function.name)
  expect(asking).toContain('search_files')
  expect(asking).toContain('ask_helper')
  expect(asking).not.toContain('edit_quest')
})

it('reads a plan whose steps have other names for the same things', () => {
  const steps = [{ step: 'Pick an engine', notes: 'Compare two.', criteria: ['One is chosen'] }, { name: 'Draw it', details: 'In the box.', depends_on: [1] }, { step: 3, task: 'Try it', what: 'With Ana.', after: 'Draw it' }]
  expect(wish('make_plan', { goal: 'Voice', steps })).toMatchObject({ action: { steps: [
    { title: 'Pick an engine', description: 'Compare two.', criteria: ['One is chosen'], waitsFor: [] },
    { title: 'Draw it', description: 'In the box.', waitsFor: [0] },
    { title: 'Try it', description: 'With Ana.', waitsFor: [1] },
  ] } })
})

it('offers to start what was asked for in any words, and nothing when nobody said so', () => {
  for (const asked of ['ok then do the first one', 'do number two for me', 'lets do the small one tonight', 'get going with the parser please']) expect(wish('start_quests', { quests: ['Build the parser'] }, { asked }).kind, asked).toBe('act')
  for (const asked of ['hey! lets keep it calm this evening', 'i have two hours, which one is worth it']) expect(wish('start_quests', { quests: ['Build the parser'] }, { asked }), asked).toMatchObject({ kind: 'wrong' })
})

it('sends the helper that was asked for, rather than writing a quest about it', () => {
  const quests = [{ title: 'Write tests for the gate' }]
  expect(wish('add_quests', { quests }, { asked: 'can tea-dd write tests for the gate' })).toMatchObject({ kind: 'wrong', why: expect.stringContaining('send_helper') })
  for (const asked of ['add a quest for tea-dd to write tests for the gate', 'put tests for the gate on the list']) expect(wish('add_quests', { quests }, { asked }).kind, asked).toBe('act')
})

it('puts a step into the plan that waits, last when they say so', () => {
  const step = (title: string) => ({ title, description: 'x', priority: 'mid' as const, criteria: ['x'], points: 2, waitsFor: [], after: [] })
  const plan = { kind: 'plan' as const, title: 'Voice', goal: 'Hands free.', sagaId: null, steps: [step('Draw it'), { ...step('Wire it'), waitsFor: [0] }, step('Try it')] }
  const help = { quests: [{ title: 'Write a help page', description: 'What it does.', done_when: ['It is there'] }] }
  const last = wish('add_quests', help, { plan, asked: 'the last step should be writing a help page' })
  expect(last).toEqual({ kind: 'act', action: { ...plan, steps: [...plan.steps, { title: 'Write a help page', description: 'What it does.', priority: 'mid', criteria: ['It is there'], points: null, waitsFor: [1, 2], after: [] }] } })
  expect(wish('add_quests', help, { plan, asked: 'add a step for a help page' })).toMatchObject({ action: { kind: 'plan', steps: [{}, {}, {}, { waitsFor: [] }] } })
  // A plan of one step is that step, not a plan of its own.
  expect(wish('make_plan', { goal: 'Voice', steps: [{ title: 'Tell people' }] }, { plan, asked: 'add a step for telling people at the end' })).toMatchObject({ action: { kind: 'plan', title: 'Voice', steps: [{}, {}, {}, { title: 'Tell people', waitsFor: [1, 2] }] } })
  // Where else it goes is for the one who planned it to say.
  for (const asked of ['the first step should be a help page', 'put a step for a help page before the second step', 'replace the third step with a help page']) expect(wish('add_quests', help, { plan, asked }), asked).toMatchObject({ kind: 'wrong', why: expect.stringContaining('make_plan') })
  expect(wish('add_quests', { quests: [{ title: 'Draw it' }] }, { plan, asked: 'the last step should be drawing it' })).toMatchObject({ kind: 'wrong' })
  expect(wish('add_quests', help, { plan, asked: 'add a quest for a help page' })).toMatchObject({ action: { kind: 'add' } })
})
