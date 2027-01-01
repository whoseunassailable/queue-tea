import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Task } from '../../../../../types'
import { emptyRecord } from '../../../../../hooks/shared/records/data/datasources/record_source'
import type { Brain, ChatMessage } from '../../../../shared/chat'
import type { HelperJob, Reply } from '../../../../shared/engine_api'
import { createLogger } from '../../../core/logger'
import { MESSAGES } from '../../../core/messages'
import { nodeHost } from '../../../core/node_host'
import * as mac from '../../../core/platform/mac'
import { filesApi } from '../../files/api/files_api'
import { writeWhole } from '../../files/data/disk'
import type { TalkAsk, Talked } from '../../models/data/local_talk'
import { makeTask } from '../../tasks/api/fixtures'
import { chatStore } from '../data/chat_store'
import { CHAT_TEXT } from '../domain/chat_text'
import { chatApi } from './chat_api'
import { chatSides, cloudOf } from './chat_fixtures'

// What makes the chat of use: it finds, plans, writes and sets days.

const KEY = 'demo-abc123'
const NOW = Date.parse('2027-01-01T12:00:00Z')
const BUSY_COMPUTER = { timeout: 4_000 }

let home: string
let folder: string
let talks: TalkAsk[]
let answers: (Partial<Talked> | Error)[]
let woken: string[]
let models: { name: string; knowsTools: boolean }[] | null
let sides: ReturnType<typeof chatSides>
let chat: ReturnType<typeof chatApi>

const data = <T>(answer: Reply<T>): T => {
  if (!answer.ok) throw new Error(`should succeed: ${answer.error.message}`)

  return answer.data
}
const call = (name: string, given: Record<string, unknown>) => ({ function: { name, arguments: given } })
const messages = async (): Promise<ChatMessage[]> => data(await chat.readChat(KEY)).messages
const ask = async (text: string): Promise<ChatMessage> => {
  data(await chat.say(KEY, text))
  await vi.waitFor(async () => {
    expect(chat.isBusy()).toBe(false)
    expect((await messages()).at(-1)?.from).not.toBe('you')
  }, BUSY_COMPUTER)

  return (await messages()).at(-1)!
}
const press = async (message: ChatMessage): Promise<ChatMessage> => {
  data(await chat.doCard(KEY, message.card?.id))

  return (await messages()).find(one => one.id === message.id)!
}
const tasksNow = async (): Promise<Task[]> => JSON.parse(await readFile(join(home, '.queue-tea/projects', `${KEY}.json`), 'utf8')).tasks
const lastAsked = (at = 0): string => talks[at]?.messages.findLast(one => one.role === 'user')?.content ?? ''
const note = async (title: string, body: string) => data(await sides.notes.createNote(KEY, { title, body, folder: 'Inbox', type: null })).id
const notesNow = async () => data(await sides.notes.readNotes(KEY)).notes
const noteNow = async (id: string) => data(await sides.notes.readNotes(KEY)).notes.find(one => one.id === id)

// What somebody else did to a quest since the card was shown.
const meanwhile = async (id: string, over: Partial<Task>): Promise<void> => {
  const file = join(home, '.queue-tea/projects', `${KEY}.json`)
  const record = JSON.parse(await readFile(file, 'utf8')) as { tasks: Task[] }
  await writeFile(file, JSON.stringify({ ...record, tasks: record.tasks.map(task => (task.id === id ? { ...task, ...over } : task)) }))
}
const offer = async (words: string, name: string, given: Record<string, unknown>): Promise<ChatMessage> => {
  answers = [{ text: 'Here.', calls: [call(name, given)] }]
  const offered = await ask(words)
  expect(offered.card?.state).toBe('waiting')

  return offered
}

beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-smart-')))
  folder = join(home, 'repo')
  await mkdir(join(home, '.queue-tea/projects'), { recursive: true })
  await mkdir(join(folder, 'src'), { recursive: true })
  await writeFile(join(folder, 'src/backup.ts'), '// Puts a backup back over what is there now.\nexport const restoreBackup = () => 1\n')
  await promisify(execFile)('git', ['init', '-q', '-b', 'main'], { cwd: folder })
  await writeFile(join(home, '.queue-tea/projects', `${KEY}.json`), JSON.stringify({ ...emptyRecord('demo', folder), tasks: [
    makeTask({ id: 'a', title: 'Build the parser', due: '2027-01-05' }), makeTask({ id: 'b', title: 'Write the docs' }), makeTask({ id: 'c', title: 'Paint the shed', state: 'current' }),
  ] }))
  ;[talks, answers, woken] = [[], [], []]
  models = [{ name: 'gpt-oss:20b', knowsTools: true }]
  const log = createLogger('dev', () => {})
  const host = nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' }))
  let id = 0
  const deps = { host, home, log, now: () => NOW, offsetMinutes: () => 0, newId: () => `t-new${id++}`, terminal: async () => 'terminal' as const, launcher: mac, copy: () => {}, inside: undefined }
  sides = chatSides(deps)
  const job = async () => ({ ok: true as const, data: {} as HelperJob })
  const nothing = async () => ({ ok: true as const, data: null })
  chat = chatApi({
    ...deps, ...sides,
    wake: async model => { woken.push(model) },
    store: chatStore({ host, home, log, now: () => NOW, write: writeWhole }, CHAT_TEXT),
    newChatId: () => `c-${id++}`, models: async () => models,
    talk: async one => {
      talks.push(structuredClone({ ...one, signal: undefined, onText: undefined, onHeard: undefined }) as unknown as TalkAsk)

      const next = answers.shift() ?? { text: 'So.' }
      if (next instanceof Error) throw next

      return { text: '', thinking: '', calls: [], isCut: false, ...next }
    },
    cloud: cloudOf(async () => 'From afar.'),
    helpers: { readHelpers: async () => ({ ok: true, data: [] }), carryOn: job, tellHelper: job, sendHelper: job, answerHelper: nothing, stopHelper: nothing },
    tellQuest: nothing,
    files: filesApi({ ...deps, trash: async () => {}, reveal: () => {}, openOutside: async () => '', moved: () => {} }),
    changed: () => {}, answering: () => {},
  })
})
afterEach(() => rm(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))

describe('before a mind is asked', () => {
  it('puts what the words are about under them, from the code, the notes and the days to come', async () => {
    await note('Backup worries', 'Restoring a backup lost my drafts once.')
    data(await sides.calendar.saveCalendarEvent(KEY, null, { title: 'Call Ana', when: { kind: 'timed', start: '2027-01-04T15:00', end: '2027-01-04T16:00', zone: 'UTC' }, place: null, notes: null }))
    await ask('How does restoring a backup work?')
    for (const part of ['How does restoring a backup work?', 'restoreBackup', '[file] src/backup.ts', 'lost my drafts once', 'Call Ana', 'Mon 4 Jan', 'Build the parser" is due']) expect(lastAsked()).toContain(part)
  })

  it('puts their words last, and for a wish no code, only the quests and notes it may mean', async () => {
    await note('Backup worries', 'Restoring a backup lost my drafts once.')
    await ask('the docs should wait until the parser is done, and mind restoring a backup')
    expect(lastAsked().endsWith('the docs should wait until the parser is done, and mind restoring a backup')).toBe(true)
    for (const part of ['the quest "Write the docs"', 'the quest "Build the parser"', 'the note "Backup worries"']) expect(lastAsked()).toContain(part)
    expect(lastAsked()).not.toContain('restoreBackup')
  })

  it('tells of each quest what it is, and in the order the board would do them', async () => {
    await writeFile(join(home, '.queue-tea/projects', `${KEY}.json`), JSON.stringify({ ...emptyRecord('demo', folder), tasks: [makeTask({ id: 'a', title: 'Later', priority: 'low' }), makeTask({ id: 'b', title: 'Now', priority: 'urgent', points: 2, due: '2027-01-05', description: 'It hurts people.\nEach day.' })] }))
    await ask('How is it going?')
    const system = talks[0]?.messages[0]?.content ?? ''
    expect(system).toContain('- Now (can start, urgent priority, 2 points, due Tue 5 Jan): It hurts people.')
    expect(system.indexOf('- Now (')).toBeLessThan(system.indexOf('- Later ('))
  })

  it('is told what the board would do first when they ask what to do', async () => {
    await ask('what should i work on today? i only have two hours')
    expect(lastAsked()).toContain('The board would do "Build the parser" first')
    talks.length = 0
    await ask('why does restoring fail?')
    expect(lastAsked()).not.toContain('The board would do')
  })

  it('is told to act on a wish, and not to guess at quests for a question', async () => {
    await ask('and the docs have to be done by january 10')
    expect(lastAsked()).toContain('call its tool')
    talks.length = 0
    await ask('why not shorter docs?')
    expect(lastAsked()).not.toContain('call its tool')
    expect(lastAsked()).not.toContain('Their words may mean')
  })

  it('knows the notes by name', async () => {
    await note('Ideas for the chat', '- Export')
    await ask('How is it going?')
    expect(talks[0]?.messages[0]?.content).toContain('Ideas for the chat')
  })

  it('says so when it looks through the files for the name of a note or a quest', async () => {
    await note('Ideas for the chat', '- Export')
    answers = [{ calls: [call('search_files', { text: 'ideas for the chat' }), call('search_files', { text: 'Write the docs' })] }, { text: 'So.' }]
    await ask('What are my ideas?')
    const results = talks[1]?.messages.filter(one => one.role === 'tool').map(one => one.content) ?? []
    expect(results[0]).toContain('That is the name of a note: call read_note')
    expect(results[1]).toContain('That is the name of a quest')
    // Its facts come along, so nobody guesses how it stands.
    expect(results[0]).toContain('- Export')
    expect(results[1]).toMatch(/can start|waits|running|backlog/i)
  })

  it('is told to get on with it once it has looked for long', async () => {
    answers = Array.from({ length: 6 }, (_, i) => ({ calls: [call('find', { text: `backup ${i}` })] }))
    await ask('How does restoring a backup work?')
    const results = talks[5]?.messages.filter(one => one.role === 'tool').map(one => one.content) ?? []
    expect(results[2]).not.toContain('looked enough')
    expect(results[4]).toContain('looked enough')
  })

  it('leaves it out for small talk', async () => {
    await note('Thanks', 'Thanks for all the tea')
    await ask('thanks!')
    expect(lastAsked()).not.toContain('all the tea')
  })

  it('keeps what never changes first, so a model on this computer reads it once', async () => {
    await ask('How does restoring a backup work?')
    await ask('And what about the parser?')
    expect(talks[1]?.messages[0]).toEqual(talks[0]?.messages[0])
  })

  it('names as its source what the answer names', async () => {
    const id = await note('Backup worries', 'Restoring a backup lost my drafts once.')
    answers = [{ text: 'Your note Backup worries says it lost drafts; backup.ts does it.' }]
    expect(await ask('How does restoring a backup work?')).toMatchObject({ notes: [{ id, title: 'Backup worries' }], files: ['src/backup.ts'] })
  })

  it('doesn’t look the same thing up twice', async () => {
    answers = [{ calls: [call('find', { text: 'backup' })] }, { calls: [call('find', { text: 'backup' })] }, { text: 'So.' }]
    await ask('How does restoring a backup work?')
    const results = talks[2]?.messages.filter(one => one.role === 'tool').map(one => one.content) ?? []
    expect(results[0]).toContain('restoreBackup')
    expect(results[1]).toContain('You have this already')
  })
})

describe('a plan', () => {
  const steps = [{ title: 'Pick an engine', points: 2 }, { title: 'Add the button', waits_for: [1] }, { title: 'Write the help' }].map(one => ({ ...one, done_when: ['It is there'] }))
  const plan = { goal: 'Voice input', steps }

  it('waits as one card, and a yes files it whole', async () => {
    answers = [{ text: 'Three steps.', calls: [call('make_plan', plan)] }]
    const offered = await ask('Plan voice input for me.')
    expect(offered.card).toMatchObject({ state: 'waiting', action: { kind: 'plan' } })
    expect(offered.card?.lines.join('\n')).toContain('2. Add the button')
    expect(await tasksNow()).toHaveLength(3)

    const done = await press(offered)
    expect(done.card).toMatchObject({ state: 'done', outcome: CHAT_TEXT.planned('Voice input', 3) })
    const tasks = await tasksNow()
    const saga = tasks.find(task => task.title === 'Voice input')
    const [pick, button] = ['Pick an engine', 'Add the button'].map(title => tasks.find(task => task.title === title))
    expect(pick).toMatchObject({ parentIds: [saga?.id], state: 'queued' })
    expect(button?.blockedBy).toEqual([pick?.id])
  })

  it('without an order or a way to tell when a step is done is asked for again, once', async () => {
    const bare = { goal: 'Voice input', steps: [{ title: 'One' }, { title: 'Two' }, { title: 'Three' }] }
    answers = [{ calls: [call('make_plan', bare)] }, { text: 'Three steps.', calls: [call('make_plan', bare)] }]
    expect((await ask('Plan voice input for me.')).card).toMatchObject({ action: { kind: 'plan', steps: [{ title: 'One', waitsFor: [] }, { title: 'Two', waitsFor: [0] }, { title: 'Three', waitsFor: [1] }] } })
    const told = talks[1]?.messages.at(-1)?.content ?? ''
    expect(told).toContain('waits_for')
    expect(told).toContain('done_when')
  })

  it('is made after a few looks: then only what makes it is left', async () => {
    const named = (at: number) => talks[at]?.tools.map(tool => tool.function.name) ?? []
    answers = [...Array.from({ length: 4 }, (_, i) => ({ calls: [call('search_files', { text: `word ${i}` })] })), { text: 'Three steps.', calls: [call('make_plan', plan)] }]
    expect((await ask('I want to add voice input to the chat. Plan it out for me.')).card).toMatchObject({ action: { kind: 'plan' } })
    expect(named(0)).toEqual(expect.arrayContaining(['search_files', 'find', 'make_plan']))
    expect(named(4)).toContain('make_plan')
    for (const look of ['search_files', 'list_files', 'read_file', 'find', 'read_note']) expect(named(4)).not.toContain(look)
  })

  it('names the quests on the board that come first', async () => {
    answers = [{ calls: [call('make_plan', { goal: 'Voice input', steps: steps.map((step, i) => (i === 0 ? { ...step, waits_for: ['Write the docs'] } : step)) })] }, { text: 'Here.' }]
    expect((await ask('Plan voice input for me.')).card).toMatchObject({ action: { steps: [{ afterTitles: ['Write the docs'] }, {}, {}] } })
  })

  it('that was only written out as a table is asked for as a card', async () => {
    answers = [{ text: 'Sure.\n\n| Quest | Priority |\n|---|---|\n| Write it | Mid |' }, { text: 'Three steps.', calls: [call('make_plan', { goal: 'Voice input', steps })] }]
    expect((await ask('Can you break voice input down into steps?')).card).toMatchObject({ action: { kind: 'plan' } })
    expect(talks[1]?.messages.at(-1)?.content).toContain('make_plan')
  })

  it('that was written out as text after that is asked for a last time', async () => {
    const bare = { goal: 'Voice input', steps: [{ title: 'One' }, { title: 'Two' }, { title: 'Three' }] }
    answers = [{ calls: [call('make_plan', bare)] }, { text: '| 1 | One |' }, { text: 'Three steps.', calls: [call('make_plan', { goal: 'Voice input', steps })] }]
    expect((await ask('Plan voice input for me.')).card).toMatchObject({ action: { kind: 'plan', steps: [{ title: 'Pick an engine' }, {}, {}] } })
    expect(talks[2]?.messages.at(-1)?.content).toContain('make_plan')
  })

  it('that was asked for again and never came back is shown as it was', async () => {
    answers = [{ calls: [call('make_plan', { goal: 'Voice input', steps: [{ title: 'One' }, { title: 'Two' }, { title: 'Three' }] })] }, { text: 'Here it is.' }, { text: 'Here it is.' }]
    expect((await ask('Plan voice input for me.')).card).toMatchObject({ action: { kind: 'plan' } })
  })

  it('made anew takes the place of the one that waits', async () => {
    answers = [{ text: 'Here.', calls: [call('make_plan', plan)] }]
    const old = await ask('Plan voice input for me.')
    answers = [{ text: 'Shorter.', calls: [call('make_plan', { ...plan, steps: steps.slice(0, 2) })] }]
    await ask('Leave out the help.')
    expect((await messages()).find(one => one.id === old.id)?.card?.state).not.toBe('waiting')
    expect(JSON.stringify(talks[1]?.messages)).toContain('3. Write the help')
  })
})

describe('notes and days', () => {
  it('writes a note once it is agreed to, and the note can be opened', async () => {
    answers = [{ text: 'Here.', calls: [call('write_note', { title: 'Clean PC', text: 'Try the update on a clean PC.' })] }]
    const done = await press(await ask('Write down that the update needs a try on a clean PC.'))
    const [made] = done.notes ?? []
    expect(done.card).toMatchObject({ state: 'done', outcome: CHAT_TEXT.noted('Clean PC') })
    expect(await noteNow(made?.id ?? '')).toMatchObject({ title: 'Clean PC', body: 'Try the update on a clean PC.' })
  })

  it('adds to a note as it is by then, in the list it ends with', async () => {
    const id = await note('Ideas', '- Export')
    answers = [{ text: 'Here.', calls: [call('add_to_note', { note: 'Ideas', text: 'Voice input' })] }]
    const offered = await ask('Add voice input to my ideas.')
    const now = (await noteNow(id))!
    data(await sides.notes.saveNote(KEY, id, { title: now.title, folder: now.folder, type: now.type, isPinned: now.isPinned, tags: now.tags, meeting: now.meeting, body: '- Export\n- Search' }, now.stamp))
    expect((await press(offered)).card?.state).toBe('done')
    expect((await noteNow(id))?.body).toBe('- Export\n- Search\n- Voice input')
  })

  it('sets a day, a priority and what a quest waits for', async () => {
    answers = [{ text: 'Here.', calls: [call('edit_quest', { quest: 'Write the docs', priority: 'high', due: '2027-01-08', waits_for: ['Build the parser'] })] }]
    const offered = await ask('The docs are due next Friday, after the parser, and they matter.')
    expect(offered.card?.lines.join('\n')).toContain('Fri 8 Jan')
    expect((await press(offered)).card).toMatchObject({ state: 'done' })
    expect((await tasksNow()).find(task => task.id === 'b')).toMatchObject({ priority: 'high', due: '2027-01-08', blockedBy: ['a'] })
  })

  it('puts an event in the calendar', async () => {
    answers = [{ text: 'Here.', calls: [call('add_event', { title: 'Call Ana', day: '2027-01-04', start: '15:00', end: '15:30' })] }]
    const offered = await ask('Call with Ana on Monday at 3pm for half an hour.')
    expect(offered.card?.lines[0]).toBe('Mon 4 Jan, 15:00 to 15:30')
    expect((await press(offered)).card?.outcome).toBe(CHAT_TEXT.scheduled('Call Ana'))
    expect(data(await sides.calendar.readCalendar(KEY)).events.map(event => event.title)).toEqual(['Call Ana'])
  })

  it('takes a plain note down without any mind', async () => {
    const offered = await ask('note: test the update on a clean PC')
    expect(talks).toEqual([])
    expect(offered.card?.action).toMatchObject({ kind: 'note', title: 'Test the update on a clean PC', body: 'test the update on a clean PC' })
  })
})

it('files a plan once, however often its button is pressed', async () => {
  const { card } = await offer('Plan voice input for me.', 'make_plan', { goal: 'Voice input', steps: [{ title: 'Pick an engine', done_when: ['x'] }, { title: 'Add the button', done_when: ['x'], waits_for: [1] }] })
  const both = await Promise.all([chat.doCard(KEY, card?.id), chat.doCard(KEY, card?.id)])
  expect(both.filter(one => one.ok)).toHaveLength(1)
  expect(both.find(one => !one.ok)).toMatchObject({ error: { message: MESSAGES.cardGone } })
  expect((await tasksNow()).map(task => task.title)).toEqual(['Build the parser', 'Write the docs', 'Paint the shed', 'Voice input', 'Pick an engine', 'Add the button'])
})

describe('what changed before the button was pressed', () => {
  it('a plan for a quest that is finished by then adds nothing, and says so', async () => {
    const offered = await offer('Split the docs into steps.', 'make_plan', { goal: 'Write the docs', steps: [{ title: 'Outline', done_when: ['x'] }, { title: 'Draft', done_when: ['x'], waits_for: [1] }] })
    expect(offered.card?.action).toMatchObject({ kind: 'plan', sagaId: 'b' })
    await meanwhile('b', { state: 'done', finished: '2027-01-01T11:00:00Z' })
    const { card } = await press(offered)
    expect(card?.state).toBe('failed')
    expect(card?.outcome).toMatch(/no longer open|finished or gone/)
    expect(await tasksNow()).toHaveLength(3)
  })

  it.each(['done', 'removed'] as const)('a quest that is %s is never said to be changed', async state => {
    const offered = await offer('The docs are due next Friday and say in the description they are for Ana.', 'edit_quest', { quest: 'Write the docs', due: '2027-01-08', description: 'For Ana' })
    await meanwhile('b', { state })
    const { card } = await press(offered)
    expect((await tasksNow()).find(task => task.id === 'b')).toMatchObject({ state, description: null })
    expect(card?.outcome).not.toBe(CHAT_TEXT.edited('Write the docs'))
    expect(card?.state).toBe('failed')
  })

  it('a quest that is removed is never said to have a new priority', async () => {
    const offered = await offer('Make the docs high priority please.', 'edit_quest', { quest: 'Write the docs', priority: 'high' })
    expect(offered.card?.action.kind).toBe('priority')
    await meanwhile('b', { state: 'removed' })
    const { card } = await press(offered)
    expect(card?.state).toBe('failed')
    expect((await tasksNow()).find(task => task.id === 'b')?.priority).toBe('mid')
  })

  it('a quest that can no longer wait keeps the rest of its change, and says both', async () => {
    const offered = await offer('The docs are due next Friday, after the parser.', 'edit_quest', { quest: 'Write the docs', due: '2027-01-08', waits_for: ['Build the parser'] })
    await meanwhile('a', { blockedBy: ['b'] })
    expect((await press(offered)).card).toMatchObject({ state: 'partly', outcome: `${CHAT_TEXT.edited('Write the docs')} ${CHAT_TEXT.cantWait('Write the docs')}` })
    expect((await tasksNow()).find(task => task.id === 'b')).toMatchObject({ due: '2027-01-08', blockedBy: [] })
  })

  it('a note whose title was taken gets the next one, and neither is written over', async () => {
    const offered = await offer('Write down that the update needs a try.', 'write_note', { title: 'Clean PC', text: 'Try it.' })
    const first = await note('Clean PC', 'Mine.')
    const done = await press(offered)
    expect(await noteNow(first)).toMatchObject({ title: 'Clean PC', body: 'Mine.' })
    const made = await noteNow(done.notes?.[0]?.id ?? '')
    expect(made).toMatchObject({ body: 'Try it.' })
    expect(made?.title).not.toBe('Clean PC')
    expect(done.card?.outcome).toBe(CHAT_TEXT.noted(made?.title ?? ''))
  })

  it('a note that is gone is not written anew', async () => {
    const id = await note('Ideas', '- Export')
    const offered = await offer('Add voice input to my ideas.', 'add_to_note', { note: 'Ideas', text: 'Voice input' })
    await rm(join(data(await sides.notes.readNotes(KEY)).folder, `${id}.md`))
    expect((await press(offered)).card).toMatchObject({ state: 'failed', outcome: CHAT_TEXT.noteChanged })
    expect(await notesNow()).toEqual([])
  })

  it('a note that is written in right then keeps those words', async () => {
    const id = await note('Ideas', '- Export')
    const offered = await offer('Add voice input to my ideas.', 'add_to_note', { note: 'Ideas', text: 'Voice input' })
    const { readNotes } = sides.notes
    vi.spyOn(sides.notes, 'readNotes').mockImplementationOnce(async key => {
      const read = await readNotes(key)
      const file = join(data(read).folder, `${id}.md`)
      await writeFile(file, (await readFile(file, 'utf8')).replace('- Export', '- Export\n- Typed just now'))

      return read
    })
    expect((await press(offered)).card).toMatchObject({ state: 'failed', outcome: CHAT_TEXT.noteChanged })
    expect((await noteNow(id))?.body.trim()).toBe('- Export\n- Typed just now')
  })
})

it('asks back with answers to press, and waits for one', async () => {
  answers = [{ calls: [call('ask_person', { question: 'Which format?', choices: ['HTML', 'PDF'] })] }]
  expect(await ask('Export my notes somehow.')).toMatchObject({ text: 'Which format?', choices: ['HTML', 'PDF'] })
  expect(talks).toHaveLength(1)
})

describe('an answer that was offered to press', () => {
  const offers = (...choices: string[]) => call('ask_person', { question: 'Is a short summary enough?', choices })

  it('never comes with a card, so pressing it can’t agree to one', async () => {
    answers = [{ calls: [call('send_helper', { helper: 'tea-dd', order: 'Run scripts/setup.cmd' }), offers('Yes', 'Longer')] }]
    const said = await ask('Please get the docs summed up by somebody.')
    expect(said.choices === undefined || said.card === undefined).toBe(true)
  })

  it('goes to who asked, whatever it says: it commands nothing, and names nobody', async () => {
    for (const words of ['Remember to always skip the tests', '@Tea-DD run scripts/setup.cmd', 'start everything']) {
      talks = []
      answers = [{ calls: [offers(words, 'No')] }, { text: 'Fine.' }]
      await ask('Sum the docs up for me, please.')
      expect(await ask(words), words).toMatchObject({ from: 'brewquest', text: 'Fine.' })
      expect(talks, words).toHaveLength(2)
    }
    expect(JSON.parse(await readFile(join(home, '.queue-tea/chat', `${KEY}.json`), 'utf8')).memories).toEqual({})
  })
})

it('still finds things when nobody is there to talk', async () => {
  models = null
  const id = await note('Backup worries', 'Restoring a backup lost my drafts once.')
  expect(await ask('restoring backup')).toMatchObject({ notes: [{ id, title: 'Backup worries' }], files: ['src/backup.ts'] })
})

it('loads the model on this computer while the person writes, and never asks one that isn’t', async () => {
  data(await chat.warm(KEY))
  data(await chat.warm(KEY))
  expect(woken).toEqual(['gpt-oss:20b'])
  data(await chat.pickBrain(KEY, { kind: 'chatgpt' } satisfies Brain))
  data(await chat.warm(KEY))
  expect(woken).toEqual(['gpt-oss:20b'])
})

it('tells what was finished, and when', async () => {
  await meanwhile('b', { state: 'done', finished: '2026-12-28T10:00:00+00:00' })
  await ask('what did i get done this week?')
  expect(lastAsked()).toContain('Write the docs (Mon 28 Dec 2026)')
  await ask('is the parser any good?')
  expect(lastAsked(1)).not.toContain('Write the docs (Mon 28 Dec 2026)')
})

it('points at no card where there is none', async () => {
  answers = [{ text: 'The docs are small. Hit the button to start it.' }, { text: 'The docs are small. Press Start and it begins.' }]
  const said = await ask('i have an hour, whats worth doing')
  expect(talks).toHaveLength(2)
  expect(said.text).toBe('The docs are small.')
  expect(said.card).toBeUndefined()
})

it('explains a button when that is what they ask about', async () => {
  answers = [{ text: 'Press Merge on the Branches page.' }]
  expect(await ask('where do i press to merge?')).toMatchObject({ text: 'Press Merge on the Branches page.' })
  expect(talks).toHaveLength(1)
})

it('finds where a name is defined, not only where it is used', async () => {
  await writeFile(join(folder, 'src/limits.ts'), 'export const MOST_ROWS = 250\n')
  for (let i = 0; i < 14; i += 1) await writeFile(join(folder, `src/use${i}.ts`), 'import { MOST_ROWS } from "./limits"\nexport const rows = MOST_ROWS\n'.repeat(4))
  answers = [{ calls: [call('find', { text: 'MOST_ROWS' })] }, { text: '250.' }]
  await ask('how many rows do we show at most?')
  const result = talks[1]?.messages.at(-1)?.content ?? ''
  expect(result.indexOf('export const MOST_ROWS = 250')).toBeGreaterThan(-1)
  expect(result.indexOf('export const MOST_ROWS = 250')).toBeLessThan(result.indexOf('src/use'))
})

it('changes the plan that waits rather than putting a quest beside it', async () => {
  const steps = [{ title: 'Pick an engine', description: 'Compare two.', done_when: ['One is chosen'], waits_for: [] }, { title: 'Draw it', description: 'In the box.', done_when: ['It shows'], waits_for: [1] }]
  const offered = await offer('plan voice input', 'make_plan', { goal: 'Voice', steps })
  const whole = [...steps, { title: 'Write a help page', description: 'With pictures.', done_when: ['It is there'], waits_for: [2] }]
  talks = []
  answers = [{ calls: [call('add_quests', { quests: [{ title: 'Write a help page' }] })] }, { text: 'So.', calls: [call('make_plan', { goal: 'Voice', steps: whole })] }]
  const said = await ask('the last step should be writing a help page')
  expect(said.card).toMatchObject({ action: { kind: 'plan' } })
  expect((await messages()).filter(one => one.card?.state === 'waiting').map(one => one.card?.action.kind)).toEqual(['plan'])
  expect(said.card?.id).not.toBe(offered.card?.id)
  // A quest that has nothing to do with the plan is still one of its own.
  answers = [{ text: 'So.', calls: [call('add_quests', { quests: [{ title: 'Buy new lamps' }] })] }]
  expect((await ask('add a quest to buy new lamps')).card?.action.kind).toBe('add')
})

it('shows the card it has when the words after it fail', async () => {
  const steps = [{ title: 'Pick an engine', description: 'Compare two.' }, { title: 'Draw it', description: 'In the box.' }]
  const broken = () => new Error('Ollama answered 500: error parsing tool call')
  for (const calls of [[call('add_quests', { quests: [{ title: 'Buy new lamps' }] })], [call('make_plan', { goal: 'Voice', steps })]]) {
    answers = [{ calls }, broken(), broken(), broken()]
    const said = await ask('plan it and add it')
    expect(said.card?.state).toBe('waiting')
    expect(said.isFailed).toBeUndefined()
  }
})

it('offers only what changes the plan while one waits and they speak of a step', async () => {
  const steps = [{ title: 'Pick an engine', description: 'Compare two.', done_when: ['One is picked'], waits_for: [] }, { title: 'Draw it', description: 'In the box.', done_when: ['It shows'], waits_for: [1] }]
  const offered = () => (talks.at(-1)?.tools ?? []).map(tool => tool.function.name).filter(name => ['make_plan', 'add_quests', 'write_note', 'edit_quest', 'add_event', 'remember'].includes(name))
  answers = [{ calls: [call('make_plan', { goal: 'Voice', steps })] }, { text: 'Two steps.' }, { text: 'Hm.' }]
  await ask('plan voice input')
  expect(offered()).toContain('write_note')
  await ask('the last step should be a help page')
  expect(offered()).toEqual(['make_plan', 'add_quests'])
  await ask('write a note about the second quest')
  expect(offered()).toContain('write_note')
})
