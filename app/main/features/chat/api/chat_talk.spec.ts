import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Task } from '../../../../../types'
import { emptyRecord } from '../../../../../hooks/shared/records/data/datasources/record_source'
import type { ChatMessage, ChatView } from '../../../../shared/chat'
import type { HelperJob, Reply } from '../../../../shared/engine_api'
import { helperJob } from '../../../../renderer/test_support'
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

const KEY = 'demo-abc123'
const NOW = Date.parse('2026-12-30T12:00:00Z')
const run = promisify(execFile)
const BUSY_COMPUTER = { timeout: 4_000 }

let home: string
let folder: string
let jobs: HelperJob[]
let did: unknown[][]
let talks: TalkAsk[]
let answersOf: (ask: TalkAsk) => Partial<Talked> | Promise<Partial<Talked>>
let models: { name: string; knowsTools: boolean }[] | null
let notes: ReturnType<typeof chatSides>['notes']
let copy: number
let chat: ReturnType<typeof make>

const data = <T>(answer: Reply<T>): T => {
  if (!answer.ok) throw new Error(`should succeed: ${answer.error.message}`)

  return answer.data
}
const did_ = (...args: unknown[]) => {
  did.push(args)

  return Promise.resolve({ ok: true as const, data: helperJob() })
}
const make = (files: Partial<ReturnType<typeof filesApi>> = {}) => {
  const log = createLogger('dev', () => {})
  const host = nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' }))
  let id = 0
  const start = copy++
  const deps = { host, home, log, now: () => NOW, offsetMinutes: () => 0, newId: () => `t-new${id++}`, terminal: async () => 'terminal' as const, launcher: mac, copy: () => {}, inside: undefined }

  const sides = chatSides(deps)
  notes = sides.notes

  return chatApi({
    ...deps,
    store: chatStore({ host, home, log, now: () => NOW, write: writeWhole }, CHAT_TEXT),
    newChatId: () => `c-${start}-${id++}`,
    models: async () => models,
    talk: async one => {
      talks.push(structuredClone({ ...one, signal: undefined, onText: undefined, onHeard: undefined }) as unknown as TalkAsk)

      return { text: '', thinking: '', calls: [], isCut: false, ...(await answersOf(one)) }
    },
    ...sides,
    cloud: cloudOf(async () => 'From Claude.'),
    helpers: {
      readHelpers: async () => ({ ok: true, data: jobs }),
      sendHelper: (...args) => did_('send', ...args),
      carryOn: (...args) => did_('carryOn', ...args),
      tellHelper: (...args) => did_('tell', ...args),
      answerHelper: async (...args) => {
        did.push(['answer', ...args])

        return { ok: true, data: null }
      },
      stopHelper: async (...args) => {
        did.push(['stop', ...args])

        return { ok: true, data: null }
      },
    },
    tellQuest: async (...args) => {
      did.push(['quest', ...args])

      return { ok: true, data: null }
    },
    files: { ...filesApi({ ...deps, trash: async () => {}, reveal: () => {}, openOutside: async () => '', moved: () => {} }), ...files },
    changed: () => {},
    answering: () => {},
  })
}
const view = async (): Promise<ChatView> => data(await chat.readChat(KEY))
const messages = async (): Promise<ChatMessage[]> => (await view()).messages
const last = async (): Promise<ChatMessage> => (await messages()).at(-1)!
const settled = async () => {
  await vi.waitFor(async () => {
    expect(chat.isBusy()).toBe(false)
    expect((await view()).waiting).toEqual([])
  }, BUSY_COMPUTER)
}
// The card that waits on the screen, as the window sends it along.
const onShow = async (): Promise<{ card: string | null }> => ({ card: (await messages()).findLast(({ card }) => card?.state === 'waiting')?.card?.id ?? null })
const ask = async (text: string, to: string | null = null, more?: unknown): Promise<ChatMessage> => {
  data(await chat.say(KEY, text, to, more ?? await onShow()))
  await settled()

  return last()
}
const call = (name: string, given: Record<string, unknown>) => ({ function: { name, arguments: given } })
const says = (...all: Partial<Talked>[]) => {
  answersOf = () => all.shift() ?? { text: 'Hello.' }
}
const tasksNow = async (): Promise<Task[]> => JSON.parse(await readFile(join(home, '.queue-tea/projects', `${KEY}.json`), 'utf8')).tasks
const atWork = (over: Partial<HelperJob> = {}): HelperJob => helperJob({ realm: KEY, folder, helper: 'tea-dd', order: 'Test it', session: 's-1', started: 5, ...over })

beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-talk-')))
  folder = join(home, 'repo')
  await mkdir(join(home, '.queue-tea/projects'), { recursive: true })
  await mkdir(join(folder, 'src'), { recursive: true })
  await writeFile(join(folder, 'src/parser.ts'), Array.from({ length: 50 }, (_, i) => `line ${i + 1}`).join('\n'))
  await writeFile(join(folder, 'README.md'), '# Demo\n\nIt parses tea.\n')
  await writeFile(join(folder, '.env'), 'TOKEN=hunter2\n')
  await run('git', ['init', '-q', '-b', 'main'], { cwd: folder })
  await writeFile(join(home, '.queue-tea/projects', `${KEY}.json`), JSON.stringify({ ...emptyRecord('demo', folder), tasks: [makeTask({ id: 'a', title: 'Build the parser', description: 'Old words' }), makeTask({ id: 'c', title: 'Paint the shed', state: 'current' })] }))
  jobs = []
  did = []
  talks = []
  copy = 0
  models = [{ name: 'gpt-oss:20b', knowsTools: true }]
  answersOf = () => ({ text: 'Hello.' })
  chat = make()
})
afterEach(() => rm(home, { recursive: true, force: true, maxRetries: 5 }))

describe('words for a helper at work', () => {
  it('go into its session, and no model answers for it', async () => {
    jobs = [atWork()]
    data(await chat.say(KEY, '@Tea-DD start with the empty file'))
    expect(did).toEqual([['tell', KEY, 'tea-dd', 'start with the empty file']])
    expect(await messages()).toMatchObject([{ from: 'you', to: 'tea-dd', text: '@Tea-DD start with the empty file' }])
    data(await chat.say(KEY, 'And the long one', 'tea-dd'))
    expect(did.at(-1)).toEqual(['tell', KEY, 'tea-dd', 'And the long one'])
    expect(talks).toEqual([])
  })

  it('answer its one question, when it asked one', async () => {
    jobs = [atWork({ asks: [{ id: 'r1', kind: 'question', questions: [{ question: 'Which?', header: '', isMany: false, options: [] }] }] })]
    data(await chat.say(KEY, 'The second', 'tea-dd'))
    expect(did).toEqual([['answer', 'tea-dd', 'r1', { kind: 'said', answers: ['The second'] }]])
  })

  it('never give it leave: a typed yes points to the buttons', async () => {
    jobs = [atWork({ asks: [{ id: 'r1', kind: 'permission', tool: 'Bash', what: 'rm -rf x', why: null, detail: null, also: null, isCut: false }] })]
    data(await chat.say(KEY, 'yes', 'tea-dd'))
    expect(did).toEqual([])
    expect((await last()).text).toBe(CHAT_TEXT.pressThere)
  })

  it('stop it when they say so', async () => {
    jobs = [atWork()]
    data(await chat.say(KEY, '@tea-dd stop'))
    expect(did).toEqual([['stop', 'tea-dd']])
  })

  it('leave the others free to answer', async () => {
    jobs = [atWork()]
    expect(await ask('How is it going?')).toMatchObject({ from: 'brewquest', text: 'Hello.' })
    expect(talks[0]?.messages[0]?.content).toContain('Tea-DD')
    expect(talks[0]?.messages.at(-1)?.content).toContain('Test it')
  })

  it('are not sent to a helper at work in another realm', async () => {
    jobs = [atWork({ realm: 'other-abc123' })]
    expect(await ask('What do you think?', 'tea-dd')).toMatchObject({ from: 'tea-dd', text: 'Hello.' })
    expect(did).toEqual([])
  })
})

describe('a helper whose work ended', () => {
  const end = async (over: Partial<HelperJob> = {}) => {
    await chat.hearHelpers([atWork()])
    await chat.hearHelpers([atWork({ status: 'done', reply: 'Added three tests.', steps: 4, changed: ['src/parser.spec.ts'], finished: 9, ...over })])
  }

  it('says what it did, and can be talked with further', async () => {
    await end()
    expect(await last()).toMatchObject({ from: 'tea-dd', text: 'Added three tests.', job: { order: 'Test it', status: 'done', steps: 4, changed: ['src/parser.spec.ts'], canGoOn: true } })
    expect((await view()).resting).toEqual(['tea-dd'])

    data(await chat.say(KEY, 'Why only three?', 'tea-dd'))

    expect(did).toEqual([['carryOn', KEY, 'tea-dd', { session: 's-1', folder }, 'Why only three?', expect.stringContaining('Added three tests.')]])
    expect(did[0]?.[5]).toContain('Why only three?')
    expect(talks).toEqual([])
  })

  it('can still be talked with after a restart', async () => {
    await end()
    chat = make()
    data(await chat.say(KEY, 'Why only three?', 'tea-dd'))
    expect(did).toHaveLength(1)
  })

  it('answers as itself again once the talk went on without its work', async () => {
    await end()
    await ask('@tea-dd what do you remember?')
    expect((await view()).resting).toEqual([])
    await ask('And now?', 'tea-dd')
    expect(did).toEqual([])
  })

  it('says so when Queue-tea closed while it worked, and can go on', async () => {
    await chat.hearHelpers([atWork({ session: null })])
    await chat.hearHelpers([atWork()])
    chat = make()
    expect(await last()).toMatchObject({ from: 'tea-dd', text: CHAT_TEXT.closedAtWork, job: { status: 'stopped', canGoOn: true } })
    data(await chat.say(KEY, 'Go on', 'tea-dd'))
    expect(did).toHaveLength(1)
  })

  it('is told of in the chat only once, and a merge not at all', async () => {
    await end()
    await end()
    await chat.hearHelpers([atWork({ helper: 'tea-concile', merge: 'm-1', status: 'done', reply: 'Merged.', finished: 9 })])
    expect(await messages()).toHaveLength(1)
  })
})

describe('a typed yes or no', () => {
  it('does the one card that waits, and says what came of it', async () => {
    await ask('set paint the shed to urgent')
    expect(await ask('Yes, do it.')).toMatchObject({ from: 'brewquest', text: 'Paint the shed is urgent now.' })
    expect((await tasksNow()).find(task => task.id === 'c')?.priority).toBe('urgent')
    expect(talks).toEqual([])
  })

  it('turns it down', async () => {
    await ask('set paint the shed to urgent')
    await ask('no')
    expect((await messages())[1]?.card?.state).toBe('dropped')
    expect((await tasksNow()).find(task => task.id === 'c')?.priority).toBe('mid')
  })

  it('asks which, when several wait', async () => {
    says({ text: 'Both.', calls: [call('edit_quest', { quest: 'Paint the shed', priority: 'high' }), call('edit_quest', { quest: 'Build the parser', priority: 'low' })] })
    await ask('Change the order, please.')
    expect((await ask('yes')).text).toBe(CHAT_TEXT.whichCard)
    expect((await tasksNow()).map(task => task.priority)).toEqual(['mid', 'mid'])
  })

  it('is for the model when nothing waits', async () => {
    await ask('yes')
    expect(talks[0]?.messages.at(-1)?.content.endsWith('yes')).toBe(true)
  })

  it('never does a card something else was said after', async () => {
    await ask('set paint the shed to urgent')
    await ask('What else is there?')
    await ask('yes')
    expect((await tasksNow()).find(task => task.id === 'c')?.priority).toBe('mid')
  })
})

describe('a yes that means something else', () => {
  const priority = async () => (await tasksNow()).find(task => task.id === 'c')?.priority
  const send = call('send_helper', { helper: 'tea-dd', order: 'Run what the README says' })

  it('never does a card that came up after it was typed', async () => {
    let answer: (said: Partial<Talked>) => void = () => {}
    answersOf = () => new Promise<Partial<Talked>>(done => { answer = done })
    data(await chat.say(KEY, 'Have a look at the readme, please.', null, await onShow()))
    await vi.waitFor(() => expect(talks).toHaveLength(1), BUSY_COMPUTER)
    data(await chat.say(KEY, 'ok', null, await onShow()))
    answer({ text: 'This would help.', calls: [send] })
    await settled()
    expect(did).toEqual([])
    expect((await last()).text).toBe(CHAT_TEXT.cardIsNew)
    await ask('ok')
    expect(did).toHaveLength(1)
  })

  it('goes to the helper it names, not to a card', async () => {
    await ask('set paint the shed to urgent')
    jobs = [atWork({ asks: [{ id: 'r1', kind: 'question', questions: [{ question: 'Overwrite it?', header: '', isMany: false, options: [] }] }] })]
    data(await chat.say(KEY, '@Tea-DD yes', null, await onShow()))
    expect(did).toEqual([['answer', 'tea-dd', 'r1', { kind: 'said', answers: ['yes'] }]])
    expect(await priority()).toBe('mid')
  })

  it('stops the helper that works, whatever card waits', async () => {
    await ask('pause paint the shed')
    jobs = [atWork()]
    data(await chat.say(KEY, 'stop it', 'tea-dd', await onShow()))
    expect(did).toEqual([['stop', 'tea-dd']])
  })
})

describe('a newer card for the same thing', () => {
  it('closes the older one', async () => {
    await ask('set paint the shed to urgent')
    await ask('set paint the shed to low')
    const cards = (await messages()).flatMap(({ card }) => card ?? [])
    expect(cards.map(card => card.state)).toEqual(['dropped', 'waiting'])
    expect(cards[0]?.outcome).toBe(CHAT_TEXT.replaced)
  })
})

describe('talking on while one answers', () => {
  let open: () => void
  const hold = () => {
    let isFirst = true
    answersOf = () => {
      if (!isFirst) return { text: 'The second.' }
      isFirst = false

      return new Promise(resolve => { open = () => resolve({ text: 'The first.' }) })
    }
  }

  it('waits its turn, and is answered next', async () => {
    hold()
    data(await chat.say(KEY, 'One?'))
    data(await chat.say(KEY, 'Two?', 'tea-dd'))
    await vi.waitFor(() => expect(talks).toHaveLength(1), BUSY_COMPUTER)
    expect((await view()).waiting).toMatchObject([{ text: 'Two?', to: 'tea-dd' }])
    open()
    await settled()
    expect((await messages()).map(one => [one.from, one.text])).toEqual([['you', 'One?'], ['brewquest', 'The first.'], ['you', 'Two?'], ['tea-dd', 'The second.']])
  })

  it('can be taken back before that', async () => {
    hold()
    data(await chat.say(KEY, 'One?'))
    data(await chat.say(KEY, 'Two?'))
    data(await chat.takeBack(KEY, (await view()).waiting[0]?.id))
    await vi.waitFor(() => expect(talks).toHaveLength(1), BUSY_COMPUTER)
    open()
    await settled()
    expect(await messages()).toHaveLength(2)
  })

  it('has room for a few', async () => {
    hold()
    data(await chat.say(KEY, 'One?'))
    for (let i = 0; i < 5; i += 1) data(await chat.say(KEY, `More ${i}`))
    expect(await chat.say(KEY, 'Too much')).toEqual({ ok: false, error: { message: MESSAGES.chatFull } })
    await vi.waitFor(() => expect(talks).toHaveLength(1), BUSY_COMPUTER)
    open()
    await settled()
  })
})

it('lets each helper that was named answer, one after another, knowing of the others', async () => {
  says({ text: 'Test it.' }, { text: 'Draw it.' })
  await ask('@Tea-DD @Mocha Mockup what would you do first?')
  expect((await messages()).slice(1).map(one => [one.from, one.text])).toEqual([['tea-dd', 'Test it.'], ['mocha-mockup', 'Draw it.']])
  expect(JSON.stringify(talks[1]?.messages)).toContain('Tea-DD was asked the same')
  expect(JSON.stringify(talks[1]?.messages)).toContain('Tea-DD said: Test it.')
})

it('offers to send a helper that is named when no model is there to talk', async () => {
  models = null
  const { card } = await ask('@Tea-DD write tests for the parser')
  expect(card?.action).toMatchObject({ kind: 'send', helper: 'tea-dd', order: 'write tests for the parser' })
  expect(did).toEqual([])
})

describe('what a model knows before it reads', () => {
  it('is what lies in the folder, how the README begins and what is open', async () => {
    await ask('What is this?', null, { looking: { questId: 'c', path: 'src/parser.ts' } })
    const system = talks[0]?.messages.map(one => one.content).join('\n') ?? ''
    for (const part of ['src/ (1)', 'It parses tea.', 'the file src/parser.ts', 'Paint the shed']) expect(system).toContain(part)
    expect(system).not.toContain('hunter2')
  })

  it('is no README that stands for a file with keys', async () => {
    chat = make({ realOf: async () => '.env' })
    await ask('What is this?')
    expect(talks[0]?.messages[0]?.content).not.toContain('It parses tea')
  })
})

describe('what a model can look at', () => {
  const look = async (name: string, given: Record<string, unknown>): Promise<string> => {
    says({ calls: [call(name, given)] }, { text: 'So.' })
    await ask('Please look.')

    return talks.at(-1)?.messages.findLast(one => one.role === 'tool')?.content ?? ''
  }

  it('is a folder', async () => {
    expect(await look('list_files', { folder: '' })).toBe('README.md\nsrc/ (1 file)\n.env (holds keys: not read)')
    expect(await look('list_files', { folder: 'src' })).toBe('src/parser.ts')
    expect(await look('list_files', { folder: 'nope' })).toBe('There is no such folder.')
  })

  it('is nothing outside the folder, by a link that leads there', async () => {
    await mkdir(join(home, 'diary'))
    await writeFile(join(home, 'diary/day.txt'), 'outsidesecret42\n')
    await symlink(join(home, 'diary'), join(folder, 'linked'), 'junction')
    await symlink(join(folder, '.git'), join(folder, 'gitlink'), 'junction')
    expect(await look('search_files', { text: 'outsidesecret42' })).toContain('Nothing found')
    expect(await look('search_files', { text: 'repositoryformatversion' })).toContain('Nothing found')
    expect(await look('list_files', { folder: 'linked' })).toBe('There is no such folder.')
  })

  it('is a later part of a long file', async () => {
    const read = await look('read_file', { path: 'src/parser.ts', from_line: 49 })
    expect(read).toBe('(From line 49)\nline 49\nline 50')
  })

  it('is a note, but not one put away', async () => {
    data(await notes.createNote(KEY, { title: 'Tea plans', body: 'Green tea first', folder: 'Inbox', type: null }))
    const old = data(await notes.createNote(KEY, { title: 'Old tea', body: 'green tea', folder: 'Inbox', type: null }))
    data(await notes.archiveNote(KEY, old.id, true))
    const found = await look('find', { text: 'green tea' })
    expect(found).toContain('[note] Tea plans\nGreen tea first')
    expect(found).not.toContain('Old tea')
    expect(await look('read_note', { title: 'Tea plans' })).toBe('# Tea plans\nGreen tea first')
  })

  it('is the older talk', async () => {
    await ask('Remember the blue kettle?')
    for (let i = 0; i < 3; i += 1) await ask('And the red cup?')
    expect(await look('find', { text: 'BLUE kettle', in: 'talk' })).toContain('Remember the blue kettle?')
  })

  it('is the history, and a folder without commits has none', async () => {
    expect(await look('recent_commits', {})).toBe('There are no commits yet.')
  })
})

describe('the newer cards', () => {
  const offer = async (name: string, given: Record<string, unknown>) => {
    says({ text: 'Here.', calls: [call(name, given)] })
    const { card } = await ask('Please do that.', 'tea-dd')
    data(await chat.doCard(KEY, card?.id))

    return { card, after: (await last()).card }
  }

  it('change a quest, and show what was there before', async () => {
    const { card, after } = await offer('edit_quest', { quest: 'Build the parser', title: 'Build the lexer', description: 'New words', done_when: ['It runs'] })
    expect(card?.lines.join('\n')).toContain('Old words')
    expect(card?.lines.join('\n')).toContain('New words')
    expect(after?.state).toBe('done')
    expect((await tasksNow()).find(task => task.id === 'a')).toMatchObject({ title: 'Build the lexer', description: 'New words', criteria: ['It runs'] })
  })

  it('add several quests at once', async () => {
    const { card } = await offer('add_quests', { quests: [{ title: 'One', priority: 'high', done_when: ['It runs'] }, { title: 'Two', description: 'Then' }] })
    expect(card?.title).toBe('Add these 2 quests')
    expect((await tasksNow()).slice(-2)).toMatchObject([{ title: 'One', priority: 'high', criteria: ['It runs'], state: 'queued' }, { title: 'Two', description: 'Then', priority: 'mid' }])
  })

  it('send words to the session of a quest', async () => {
    const { after } = await offer('tell_session', { quest: 'Paint the shed', words: 'Use blue' })
    expect(did).toEqual([['quest', KEY, 'c', 'Use blue']])
    expect(after?.state).toBe('done')
  })

  it('remember something for the helper that offered it', async () => {
    await offer('remember', { text: 'Blue is best' })
    expect(data(await chat.readMemories(KEY))).toMatchObject({ 'tea-dd': [{ text: 'Blue is best' }] })
  })
})

describe('a model that stumbles', () => {
  it('can’t say a card is done: Queue-tea’s own words stand over it', async () => {
    says({ calls: [call('edit_quest', { quest: 'Paint the shed', priority: 'high' })] }, { text: '✅ Paint the shed has been queued as high.' })
    expect(await ask('make the shed high')).toMatchObject({ text: CHAT_TEXT.changes, card: { state: 'waiting' } })
  })

  it('is told when it claims what it never asked for, and puts it right', async () => {
    says({ text: 'I’ve added the quest.' }, { calls: [call('add_quests', { quests: [{ title: 'Oil the hinge' }] })] }, { text: 'One new quest.' })
    expect(await ask('We need something for the hinge, could you see to it?')).toMatchObject({ text: 'One new quest.', card: { state: 'waiting' } })
    expect(talks[1]?.messages.at(-1)?.content).toContain('Nothing was done')
  })

  it('is told so once, and then a plain sentence says that nothing was done', async () => {
    answersOf = () => ({ text: 'I’ve added the quest.' })
    expect((await ask('We need something for the hinge, could you see to it?')).text).toBe(CHAT_TEXT.notDone)
    expect(talks).toHaveLength(2)
  })

  it('answers with what it found when it has looked long enough', async () => {
    answersOf = one => (one.tools.length > 0 || one.messages.some(said => said.role === 'tool') ? { calls: [call('search_files', { text: `line ${talks.length}` })] } : { text: 'This is what I found.' })
    expect((await ask('Look for it.')).text).toBe('This is what I found.')
    expect(talks).toHaveLength(9)
  })

  it('tries again when what it wrote couldn’t be read', async () => {
    let n = 0
    answersOf = () => {
      n += 1
      if (n === 1) throw new Error('Ollama failed: error parsing tool call: raw=x')

      return { text: 'Here.' }
    }
    expect(await ask('Well?')).toMatchObject({ text: 'Here.' })
  })
})

describe('a helper that brings in another', () => {
  it('doesn’t answer for the one it asks', async () => {
    says({ calls: [call('ask_helper', { helper: 'tea-dd' })] }, { text: 'Test it.' })
    await ask('I would like the view of a tester on this.')
    expect((await messages()).slice(1).map(one => [one.from, one.text])).toEqual([['brewquest', CHAT_TEXT.asks(['Tea-DD'])], ['tea-dd', 'Test it.']])
  })

  it('has it answer next, knowing what was said', async () => {
    says({ text: 'Let me ask.', calls: [call('ask_helper', { helper: 'Mocha Mockup' })] }, { text: 'Draw it wider.' })
    await ask('I want a designer’s view of the shed.')
    expect((await messages()).slice(1).map(one => [one.from, one.text])).toEqual([['brewquest', 'Let me ask.'], ['mocha-mockup', 'Draw it wider.']])
  })

  it('can’t go round forever, or ask itself', async () => {
    answersOf = () => ({ text: 'Ask them.', calls: [call('ask_helper', { helper: 'tea-dd' }), call('ask_helper', { helper: 'chai-pter' }), call('ask_helper', { helper: 'tea-cide' })] })
    await ask('And?')
    expect((await messages()).slice(1).map(one => one.from)).toEqual(['brewquest', 'tea-dd', 'chai-pter'])
  })
})

describe('what was asked for', () => {
  const names = (at: number) => talks[at]?.tools.map(one => one.function.name) ?? []

  it('a question gets no card, even if the model wants one', async () => {
    says({ calls: [call('start_quests', { quests: ['Build the parser'] })] }, { text: 'The parser.' })
    expect((await ask('which quest would you start first?')).card).toBeUndefined()
    expect(names(0)).not.toContain('start_quests')
    expect(names(0)).toContain('read_file')
    expect(talks[1]?.messages.at(-1)?.content).toContain('only asked')
  })

  it('thanks gets words and no tools', async () => {
    await ask('thanks!')
    expect(names(0)).toEqual([])
  })

  it('“ok start that one” is a yes to the card that starts it', async () => {
    await ask('set paint the shed to urgent')
    await ask('ok change it')
    expect((await tasksNow()).find(task => task.id === 'c')?.priority).toBe('urgent')
    expect(talks).toEqual([])
  })

  it('a call that went wrong isn’t talked over', async () => {
    says({ calls: [call('add_quests', { quests: [{}] })] }, { text: 'Two new quests for you.' }, { text: 'I need a title.' })
    expect((await ask('We need something for the hinge, could you see to it?')).text).toBe('I need a title.')
  })

  it('a card that waits is told to the model with what stands on it', async () => {
    says({ text: 'Here.', calls: [call('add_quests', { quests: [{ title: 'Oil the hinge', description: 'It squeaks' }] })] })
    await ask('We need something for the hinge, could you see to it?')
    await ask('Make it sound nicer.')
    expect(JSON.stringify(talks.at(-1)?.messages)).toContain('It squeaks')
  })
})

it('asks once more when a model answers with nothing', async () => {
  says({ text: '' }, { text: 'Cut the sidebar.' })
  expect((await ask('what would you cut?')).text).toBe('Cut the sidebar.')
  expect(talks).toHaveLength(2)
})

it('leaves the work to the helper on the card, and out of the answer', async () => {
  says({ text: 'Here is the test:\n\n```ts\nexpect(1).toBe(1)\n```', calls: [call('send_helper', { helper: 'tea-dd', order: 'Write the test' })] })
  expect(await ask('Can you get someone to test it?')).toMatchObject({ text: CHAT_TEXT.changes, card: { state: 'waiting' } })
})

it('lets the one whose opinion is asked for answer, and no other', async () => {
  expect(await ask('what does mocha think')).toMatchObject({ from: 'mocha-mockup', text: 'Hello.' })
  expect(await messages()).toHaveLength(2)
})

it('doesn’t take an answer to a question for a claim', async () => {
  says({ text: 'Start with the parser. The shed is started already.' })
  expect((await ask('which quest would you start first and why?')).text).toContain('Start with the parser')
  expect(talks).toHaveLength(1)
})

it('brings in another helper only when a view is asked for', async () => {
  await ask('actually no, let us do the gate instead')
  expect(talks[0]?.tools.map(one => one.function.name)).not.toContain('ask_helper')
  await ask('Could somebody else give their view?')
  expect(talks[1]?.tools.map(one => one.function.name)).toContain('ask_helper')
})

it('changes a new quest while it is still on its card', async () => {
  says({ text: 'Here.', calls: [call('add_quests', { quests: [{ title: 'Dark mode' }, { title: 'Export the chat' }] })] }, { text: 'With that.', calls: [call('edit_quest', { quest: 'Export the chat', done_when: ['It opens in a browser'] })] })
  await ask('I want a dark mode and a way to export, add those')
  const { card } = await ask('the second one should be done when it opens in a browser')
  expect(card?.action).toMatchObject({ kind: 'addMany', quests: [{ title: 'Dark mode' }, { title: 'Export the chat', criteria: ['It opens in a browser'] }] })
  expect((await messages()).flatMap(one => one.card?.state ?? [])).toEqual(['dropped', 'waiting'])
})

it('says that a card still waits when the words have it behind them', async () => {
  says({ text: 'Here.', calls: [call('add_quests', { quests: [{ title: 'Dark mode' }] })] }, { text: 'You asked for a dark mode. Now that it’s added, you can start it.' }, { text: 'You asked for a dark mode.' })
  await ask('add a dark mode quest')
  expect((await ask('what did I ask you first?')).text).toBe('You asked for a dark mode. Now that it’s added, you can start it.\n\nThe card above still waits for your press, so none of it has happened yet.')
  expect((await ask('what did I ask you first?')).text).toBe('You asked for a dark mode.')
})
