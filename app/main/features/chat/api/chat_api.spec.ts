import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Task } from '../../../../../types'
import { emptyRecord } from '../../../../../hooks/shared/records/data/datasources/record_source'
import type { HelperJob, Reply } from '../../../../shared/engine_api'
import type { Answering, ChatMessage } from '../../../../shared/chat'
import { createLogger } from '../../../core/logger'
import { MESSAGES } from '../../../core/messages'
import { nodeHost } from '../../../core/node_host'
import * as mac from '../../../core/platform/mac'
import { filesApi } from '../../files/api/files_api'
import { writeWhole } from '../../files/data/disk'
import { ModelQuiet } from '../../models/data/local_talk'
import type { Talk, TalkAsk, Talked } from '../../models/data/local_talk'
import { makeTask } from '../../tasks/api/fixtures'
import type { ProcessRequest } from '../../../core/stream_process'
import { claudeTalk } from '../data/claude_talk'
import { CloudProblem } from '../data/cloud_talk'
import type { CloudAsk, CloudTalk } from '../data/cloud_talk'
import { chatStore } from '../data/chat_store'
import { CHAT_TEXT } from '../domain/chat_text'
import { chatApi } from './chat_api'
import { chatSides, cloudOf } from './chat_fixtures'

const KEY = 'demo-abc123'
const NOW = Date.parse('2026-12-30T12:00:00Z')
const run = promisify(execFile)
// Some answers read files through git, which takes a while next to other work.
const BUSY_COMPUTER = { timeout: 4_000 }

let home: string
let folder: string
let talks: TalkAsk[]
let claudeAsks: CloudAsk[]
let claude: CloudTalk
let whoAnswered: string[]
let answersOf: (ask: TalkAsk) => Partial<Talked> | Promise<Partial<Talked>>
let sent: unknown[][]
let shown: (Answering | null)[]
let models: { name: string; knowsTools: boolean }[] | null
let copy: number
let chat: ReturnType<typeof make>

const data = <T>(answer: Reply<T>): T => {
  if (!answer.ok) throw new Error(`should succeed: ${answer.error.message}`)

  return answer.data
}
const refused = <T>(answer: Reply<T>): string => (answer.ok ? 'was not refused' : answer.error.message)
const recordFile = () => join(home, '.queue-tea/projects', `${KEY}.json`)
const tasksNow = async (): Promise<Task[]> => JSON.parse(await readFile(recordFile(), 'utf8')).tasks
const write = (tasks: Task[]) => writeFile(recordFile(), JSON.stringify({ ...emptyRecord('demo', folder), tasks }))
const messages = async (): Promise<ChatMessage[]> => data(await chat.readChat(KEY)).messages
const last = async (): Promise<ChatMessage> => {
  const all = await messages()
  const message = all.at(-1)
  if (message === undefined) throw new Error('no message')

  return message
}
const ask = async (text: string): Promise<ChatMessage> => {
  data(await chat.say(KEY, text))
  await vi.waitFor(() => expect(chat.isBusy()).toBe(false), BUSY_COMPUTER)
  await vi.waitFor(async () => expect((await last()).from).not.toBe('you'), BUSY_COMPUTER)

  return last()
}
const many = (state: 'current' | 'queued', n: number): Task[] => Array.from({ length: n }, (_, i) => makeTask({ id: `${state}-${i}`, title: `${state === 'queued' ? 'Queued' : 'Held'} ${i}`, state }))
const call = (name: string, given: Record<string, unknown>) => ({ function: { name, arguments: given } })

const make = () => {
  const log = createLogger('dev', () => {})
  const host = nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' }))
  let id = 0
  const start = copy++
  const deps = { host, home, log, now: () => NOW, offsetMinutes: () => 0, newId: () => `t-new${id++}`, terminal: async () => 'terminal' as const, launcher: mac, copy: () => {}, inside: undefined }
  const talk: Talk = async one => {
    talks.push(structuredClone({ ...one, signal: undefined, onText: undefined, onHeard: undefined }) as unknown as TalkAsk)
    const said = await answersOf(one)
    if (said.text !== undefined) one.onText(said.text)

    return { text: '', thinking: '', calls: [], isCut: false, ...said }
  }

  return chatApi({
    ...deps, talk,
    store: chatStore({ host, home, log, now: () => NOW, write: writeWhole }, CHAT_TEXT),
    newChatId: () => `c-${start}-${id++}`,
    models: async () => models,
    ...chatSides(deps),
    cloud: cloudOf((one, who) => {
      whoAnswered.push(who)

      return claude(one)
    }),
    tellQuest: async () => ({ ok: true, data: null }),
    helpers: {
      readHelpers: async () => ({ ok: true, data: [] }),
      carryOn: async () => ({ ok: true, data: {} as HelperJob }),
      tellHelper: async () => ({ ok: true, data: {} as HelperJob }),
      answerHelper: async () => ({ ok: true, data: null }),
      stopHelper: async () => ({ ok: true, data: null }),
      sendHelper: async (...args) => {
      sent.push(args)

      return { ok: true, data: {} as HelperJob }
    } },
    files: filesApi({ ...deps, trash: async () => {}, reveal: () => {}, openOutside: async () => '', moved: () => {} }),
    changed: () => {},
    answering: (_, answering) => { shown.push(answering) },
  })
}

beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-chat-')))
  folder = join(home, 'repo')
  await mkdir(join(home, '.queue-tea/projects'), { recursive: true })
  await mkdir(join(folder, 'src'), { recursive: true })
  await writeFile(join(folder, 'src/parser.ts'), 'export const parse = 1\n')
  await writeFile(join(folder, '.env'), 'TOKEN=hunter2\n')
  await run('git', ['init', '-q', '-b', 'main'], { cwd: folder })
  await write([
    makeTask({ id: 'a', title: 'Build the parser', priority: 'high' }),
    makeTask({ id: 'b', title: 'Write the docs', blockedBy: ['a'] }),
    makeTask({ id: 'c', title: 'Paint the shed', state: 'current', minutesByDay: { '2026-12-30': 42, '2026-12-29': 60 } }),
    makeTask({ id: 'd', title: 'Old work', state: 'done', finished: '2026-12-29T10:00:00Z' }),
  ])
  talks = []
  claudeAsks = []
  whoAnswered = []
  claude = async one => {
    claudeAsks.push(one)

    return 'From Claude.'
  }
  sent = []
  shown = []
  copy = 0
  models = [{ name: 'llama3.2:latest', knowsTools: true }, { name: 'gpt-oss:20b', knowsTools: true }]
  answersOf = () => ({ text: 'Hello.' })
  chat = make()
})
afterEach(() => rm(home, { recursive: true, force: true, maxRetries: 5 }))

describe('plain words, with no model asked', () => {
  it('says what runs, with the time kept today', async () => {
    const answer = await ask('status')
    expect(answer).toMatchObject({ from: 'brewquest', text: '1 quest is in hand.', quests: [{ id: 'c', state: 'running', note: '42 min · no session open' }] })
    expect(talks).toEqual([])
  })

  it('says what can start and why the rest wait', async () => {
    expect((await ask('what can start?')).quests).toEqual([
      { id: 'a', title: 'Build the parser', state: 'ready', note: null },
      { id: 'b', title: 'Write the docs', state: 'waiting', note: 'After Build the parser' },
    ])
    expect((await ask('why is write the docs waiting')).text).toBe('Write the docs waits. After Build the parser.')
  })

  it('says what was worked on, from the time that was kept', async () => {
    const answer = await ask('what did we work on yesterday')
    expect(answer.quests).toEqual([{ id: 'c', title: 'Paint the shed', state: 'running', note: '1 h 0 min' }, { id: 'd', title: 'Old work', state: 'done', note: null }])
    expect(answer.text).toBe('You worked on 2 quests yesterday, 1 h 0 min in all.')
  })

  it('says nothing of time when none was kept', async () => {
    await write((await tasksNow()).filter(task => task.id === 'd'))
    expect((await ask('what did we work on yesterday')).text).toBe('You worked on 1 quest yesterday. No time was kept.')
  })

  it('lists all that can start, however many are in hand, as the board does', async () => {
    await write([...many('current', 12), ...many('queued', 9)])
    const answer = await ask('what can start?')
    expect(answer.quests?.map(quest => quest.state)).toEqual(Array(9).fill('ready'))
    expect(answer.text).toBe('9 quests can start now, side by side, each in a folder of its own.')
    expect((await ask('why is queued 8 waiting')).text).toBe('Nothing holds Queued 8. It can start now.')
  })

  it('opens a file it can name, and asks when several fit', async () => {
    expect(await ask('open parser')).toMatchObject({ open: 'src/parser.ts' })
    await writeFile(join(folder, 'parser.md'), '')
    const several = await ask('open parser')
    expect(several.open).toBeUndefined()
    expect(several.files).toHaveLength(2)
  })
})

describe('words that begin like a request', () => {
  it.each(['explain how the retry logic works', 'start by reading the README', 'open a pull request for this?'])('“%s” goes to the model when nothing here is called that', async words => {
    expect(await ask(words)).toMatchObject({ text: 'Hello.', by: 'gpt-oss:20b' })
    expect(talks).toHaveLength(1)
    expect(talks[0]?.messages.at(-1)?.content.endsWith(words)).toBe(true)
  })

  it('a question that only shares a word with a quest goes to the model too', async () => {
    expect(await ask('why is the build failing')).toMatchObject({ text: 'Hello.', by: 'gpt-oss:20b' })
    expect(talks).toHaveLength(1)
  })

  it('a quest that is named, with or without “the”, is answered without the model', async () => {
    await write([makeTask({ id: 'p', title: 'Parser' })])
    for (const words of ['explain Parser', 'explain the Parser']) expect((await ask(words)).text, words).toBe('Nothing holds Parser. It can start now.')
    expect(talks).toEqual([])
  })

  it('says it couldn’t find it when no model is there, or none may answer', async () => {
    models = null
    expect((await ask('explain how the retry logic works')).text).toBe(CHAT_TEXT.none('how the retry logic works'))
    expect((await ask('open a pull request for this?')).text).toBe(CHAT_TEXT.noFile('a pull request for this'))
    models = [{ name: 'gpt-oss:20b', knowsTools: true }]
    data(await chat.pickBrain(KEY, null))
    expect((await ask('start by reading the README')).text).toBe(CHAT_TEXT.none('by reading the README'))
    expect(talks).toEqual([])
  })
})

describe('a card', () => {
  it('changes nothing until it is agreed to, and then only once', async () => {
    const { card } = await ask('set paint the shed to urgent')
    expect(card).toMatchObject({ state: 'waiting', title: 'Set “Paint the shed” to urgent' })
    expect((await tasksNow()).find(task => task.id === 'c')?.priority).toBe('mid')
    const both = await Promise.all([chat.doCard(KEY, card?.id), chat.doCard(KEY, card?.id)])
    expect(both.map(one => one.ok).sort()).toEqual([false, true])
    expect((await tasksNow()).find(task => task.id === 'c')?.priority).toBe('urgent')
    expect((await last()).card).toMatchObject({ state: 'done', outcome: 'Paint the shed is urgent now.' })
  })

  it('can be turned down, and then can’t be done', async () => {
    const { card } = await ask('add quest Fix the gate')
    data(await chat.dropCard(KEY, card?.id))
    expect(refused(await chat.doCard(KEY, card?.id))).toBe(MESSAGES.cardGone)
    expect(await tasksNow()).toHaveLength(4)
  })

  it('adds a quest to the backlog without starting it', async () => {
    const { card } = await ask('add quest Fix the gate')
    data(await chat.doCard(KEY, card?.id))
    expect((await tasksNow()).at(-1)).toMatchObject({ title: 'Fix the gate', state: 'queued' })
  })

  it('puts a quest back and keeps its time', async () => {
    const { card } = await ask('pause all quests')
    expect(card).toMatchObject({ lines: ['Paint the shed'], note: CHAT_TEXT.putBackLine })
    data(await chat.doCard(KEY, card?.id))
    expect((await tasksNow()).find(task => task.id === 'c')).toMatchObject({ state: 'queued', minutesByDay: { '2026-12-30': 42 } })
  })

  it('says why a quest didn’t start, in plain words', async () => {
    const { card } = await ask('start build the parser')
    // No commit yet, so there is nothing to branch from.
    data(await chat.doCard(KEY, card?.id))
    const done = (await last()).card
    expect(done?.state).toBe('failed')
    expect(done?.outcome).toContain("Build the parser didn't start: ")
  })

  it('refuses a program or model name that could be read as an option', async () => {
    const { card } = await ask('start build the parser')
    expect(refused(await chat.doCard(KEY, card?.id, { local: '--yolo' }))).toBe(MESSAGES.badPlatform)
    expect((await last()).card?.state).toBe('waiting')
  })

  it('won’t start a quest that has to wait', async () => {
    const answer = await ask('start write the docs')
    expect(answer.card).toBeUndefined()
    expect(answer.text).toBe('Write the docs waits. After Build the parser.')
  })

  it('starts six at most, the first ones, and says so', async () => {
    await write([...many('current', 12), ...many('queued', 9)])
    const answer = await ask('start all')
    expect(answer.card?.action).toEqual({ kind: 'start', questIds: many('queued', 6).map(task => task.id) })
    expect(answer.text).toBe('9 quests can start now, side by side, each in a folder of its own. This card starts the first 6. Say "start all" again for the next ones.')
  })

  it('brings up six at most on one card, and the others on the next', async () => {
    await write(many('queued', 9))
    await mkdir(join(home, '.queue-tea/chat'), { recursive: true })
    await writeFile(join(home, '.queue-tea/chat', `${KEY}.json`), JSON.stringify({ version: 1, messages: [], memories: {}, expecting: many('queued', 9).map(task => task.id) }))
    chat = make()
    await chat.lookAgain([KEY])
    await chat.lookAgain([KEY])
    await chat.lookAgain([KEY])
    expect((await messages()).map(one => (one.card?.action.kind === 'start' ? one.card.action.questIds.length : 0))).toEqual([6, 3])
  })

  it('brings quests up in one realm when another can’t be read', async () => {
    const OTHER = 'bad-abc123'
    await mkdir(join(home, '.queue-tea/chat'), { recursive: true })
    for (const key of [OTHER, KEY]) await writeFile(join(home, '.queue-tea/chat', `${key}.json`), JSON.stringify({ version: 1, messages: [], memories: {}, expecting: ['a'] }))
    await writeFile(join(home, '.queue-tea/projects', `${OTHER}.json`), '{broken')
    chat = make()
    await chat.lookAgain([OTHER, KEY])
    expect((await messages()).map(one => one.card?.action)).toEqual([{ kind: 'start', questIds: ['a'] }])
  })

  it('brings a waiting quest up again once it can start, and never starts it', async () => {
    const { card, text } = await ask('start all')
    expect(card?.action).toEqual({ kind: 'start', questIds: ['a'], thenAsk: true })
    expect(text).toBe("1 quest can start now, in a folder of its own. 1 has to wait. When what it waits for is finished, I'll bring it up here.")
    const tasks = await tasksNow()
    // As if the start had worked, and the parser was finished since.
    await write(tasks.map(task => (task.id === 'a' ? { ...task, state: 'current' as const } : task)))
    await writeFile(join(home, '.queue-tea/chat', `${KEY}.json`), JSON.stringify({ version: 1, messages: [], memories: {}, expecting: ['b'] }))
    chat = make()
    await chat.lookAgain([KEY])
    expect(await messages()).toEqual([])
    await write(tasks.map(task => (task.id === 'a' ? { ...task, state: 'done' as const } : task)))
    await chat.lookAgain([KEY])
    await chat.lookAgain([KEY])
    expect(await messages()).toHaveLength(1)
    expect(await last()).toMatchObject({ from: 'brewquest', text: 'Write the docs can start now: what it waited for is finished.', card: { state: 'waiting', action: { kind: 'start', questIds: ['b'] } } })
    expect((await tasksNow()).find(task => task.id === 'b')?.state).toBe('queued')
  })
})

describe('a model’s answer', () => {
  it('comes from a model on this computer when none was picked, and says which', async () => {
    const answer = await ask('How is it going?')
    expect(answer).toMatchObject({ text: 'Hello.', by: 'gpt-oss:20b' })
    expect(claudeAsks).toEqual([])
    const [system, user] = talks[0]?.messages ?? []
    expect(system?.content).toContain('Build the parser (can start, high priority)')
    expect(system?.content).toContain('Write the docs (waits: After Build the parser')
    expect(user).toEqual({ role: 'user', content: 'How is it going?' })
  })

  it('comes from ChatGPT once that was picked, and says so', async () => {
    expect(data(await chat.readChat(KEY)).brains).toEqual(expect.arrayContaining([{ kind: 'claude' }, { kind: 'chatgpt' }]))
    data(await chat.pickBrain(KEY, { kind: 'chatgpt' }))
    expect(await ask('How is it going?')).toMatchObject({ text: 'From Claude.', by: 'ChatGPT' })
    expect(whoAnswered).toEqual(['chatgpt'])
    expect(talks).toEqual([])
  })

  it('says when a limit ends, where the program said so', async () => {
    data(await chat.pickBrain(KEY, { kind: 'claude' }))
    claude = async () => { throw new CloudProblem('limit', "You've hit your 5-hour limit · resets 9:30am (America/Chicago)") }
    expect((await ask('How is it going?')).text).toBe('Your Claude plan has reached its limit until 9:30am. Pick who else answers, above the box, or ask me again then.')
  })

  it.each([['claude', 'signedOut'], ['claude', 'missing'], ['chatgpt', 'limit'], ['chatgpt', 'failed']] as const)('says what to do when %s is %s', async (kind, why) => {
    data(await chat.pickBrain(KEY, { kind }))
    claude = async () => { throw new CloudProblem(why, 'inside words') }
    expect(await ask('How is it going?')).toMatchObject({ text: CHAT_TEXT.cloud[kind][why], isFailed: true })
  })

  it('is shown while it is written, without the line that asks for a tool', async () => {
    data(await chat.pickBrain(KEY, { kind: 'chatgpt' }))
    claude = async one => {
      one.onHeard()
      one.onText('Let me see.')
      one.onText('Let me see.\nDO {"name": "rec')

      return 'Let me see.'
    }
    await ask('How is it going?')
    expect(shown.map(one => one?.text)).toContain('Let me see.')
    expect(JSON.stringify(shown)).not.toContain('DO {')
  })

  it('never goes to Claude unless that was picked, not even when Ollama is off', async () => {
    models = null
    expect((await ask('How is it going?')).text).toBe(CHAT_TEXT.pickModel)
    data(await chat.pickBrain(KEY, { kind: 'local', model: 'gpt-oss:20b' }))
    expect((await ask('How is it going?')).text).toBe(CHAT_TEXT.ollamaGone)
    expect(claudeAsks).toEqual([])
    data(await chat.pickBrain(KEY, { kind: 'claude' }))
    expect(await ask('How is it going?')).toMatchObject({ text: 'From Claude.', by: 'Claude Code' })
  })

  it('fits on Claude Code’s command line, however full the board, the memories and the talk are', async () => {
    const asked: ProcessRequest[] = []
    claude = claudeTalk({ home, log: createLogger('dev', () => {}), stream: async (_log, request, output) => {
      asked.push(request)
      output?.(`${JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'The first.' })}\n`)

      return { exitCode: 0, stdout: '', stderr: '' }
    } })
    await write(Array.from({ length: 80 }, (_, i) => makeTask({ id: `q-${i}`, title: `Quest ${i} `.padEnd(90, 'x'), blockedBy: i === 0 ? [] : ['q-0'] })))
    await mkdir(join(home, '.queue-tea/chat'), { recursive: true })
    await writeFile(join(home, '.queue-tea/chat', `${KEY}.json`), JSON.stringify({
      version: 1, expecting: [], brain: { kind: 'claude' },
      messages: Array.from({ length: 12 }, (_, i) => ({ id: `m-${i}`, at: i, from: i % 2 === 0 ? 'you' : 'brewquest', to: null, text: `Message ${i} `.padEnd(1_000, 'y') })),
      memories: { brewquest: Array.from({ length: 50 }, (_, i) => ({ id: `k-${i}`, text: `Memory ${i} `.padEnd(300, 'z'), at: i })) },
    }))
    chat = make()
    expect((await ask('Which would you do first?')).text).toBe('The first.')
    expect(JSON.stringify(asked[0])).toContain('Which would you do first?')
    expect(asked[0]?.argv.join(' ').length).toBeLessThan(30_000)
  })

  it('says when it still waits for the model, and why it gave up on one that never began', async () => {
    const doing: (string | null)[] = []
    answersOf = async one => {
      doing.push(shown.at(-1)?.doing ?? null)
      one.onHeard()
      doing.push(shown.at(-1)?.doing ?? null)

      return { text: 'Well.' }
    }
    expect((await ask('How is it going?')).text).toBe('Well.')
    expect(doing).toEqual([CHAT_TEXT.waitingFor('gpt-oss:20b'), CHAT_TEXT.thinking])
    answersOf = () => { throw new ModelQuiet('nothing') }
    expect((await ask('How is it going?')).text).toBe(CHAT_TEXT.modelQuiet('gpt-oss:20b'))
  })

  it('reads a file it asks for, but not one that holds keys or lies outside', async () => {
    const said = [{ calls: [call('read_file', { path: 'src/parser.ts' }), call('read_file', { path: '.env' }), call('read_file', { path: '../x' })] }, { text: 'It exports parse.' }]
    answersOf = () => said.shift() ?? {}
    expect(await ask('What does the parser export?')).toMatchObject({ text: 'It exports parse.' })
    const results = talks[1]?.messages.filter(one => one.role === 'tool').map(one => one.content) ?? []
    expect(results[0]).toBe('export const parse = 1\n')
    expect(results[1]).toContain('passwords or keys')
    expect(results[2]).toBe(MESSAGES.filePath)
    expect(JSON.stringify(talks)).not.toContain('hunter2')
  })

  it('can offer a change but not make it', async () => {
    const said = [{ calls: [call('edit_quest', { quest: 'Paint the shed', priority: 'low' }), call('finish_quest', { quest: 'Paint the shed' })] }, { text: 'I can lower it.' }]
    answersOf = () => said.shift() ?? {}
    expect((await ask('Is the shed urgent? If not, lower it.')).card).toMatchObject({ state: 'waiting', action: { kind: 'priority', questId: 'c', to: 'low' } })
    expect((await tasksNow()).find(task => task.id === 'c')).toMatchObject({ priority: 'mid', state: 'current' })
    expect(talks[1]?.messages.at(-1)?.content).toContain('no tool called finish_quest')
  })

  it('tells the model when no card was shown, so it doesn’t say there is one', async () => {
    const said = [{ calls: [...['One', 'Two', 'Three', 'Four'].map(title => call('add_quest', { title, description: '' })), call('add_quest', { title: '', description: '' })] }, { text: 'Three of them.' }]
    answersOf = () => said.shift() ?? {}
    await ask('Add four quests.')
    const results = talks[1]?.messages.filter(one => one.role === 'tool').map(one => one.content) ?? []
    expect(results[2]).toContain('Shown to the person as a card')
    for (const at of [3, 4]) expect(results[at]).toContain('No card was shown')
  })

  it('sends a helper only from its card', async () => {
    answersOf = () => ({ text: 'Tea-DD can.', calls: [call('send_helper', { helper: 'tea-dd', order: 'Write tests for the parser' })] })
    const { card } = await ask('Please get the parser tested.')
    expect(sent).toEqual([])
    data(await chat.doCard(KEY, card?.id))
    expect(sent).toEqual([[KEY, 'tea-dd', 'Write tests for the parser']])
  })

  it('stops going round after a fixed number of steps', async () => {
    answersOf = () => ({ calls: [call('search_files', { text: 'parse' })] })
    expect((await ask('Look for parse, please, everywhere.')).text).toBe(CHAT_TEXT.noAnswer)
    expect(talks).toHaveLength(9)
  })

  it('can be stopped', async () => {
    answersOf = one => new Promise((_, reject) => {
      one.onText('Half an ans')
      one.signal.addEventListener('abort', () => reject(new Error('aborted')))
    })
    data(await chat.say(KEY, 'Tell me a long story'))
    await vi.waitFor(() => expect(shown.some(one => one?.text === 'Half an ans')).toBe(true))
    data(await chat.stopAnswer(KEY))
    await vi.waitFor(async () => expect((await last()).text).toBe('Half an ans\n\nStopped.'))
    expect(shown.at(-1)).toBeNull()
  })
})

describe('what a helper remembers', () => {
  it('is what it was told, for that helper only, and can be forgotten', async () => {
    expect((await ask('@tea-dd remember tests come first')).text).toBe(CHAT_TEXT.remembered)
    expect(data(await chat.readMemories(KEY))).toMatchObject({ 'tea-dd': [{ text: 'tests come first' }] })
    await ask('@tea-dd How should I begin?')
    expect(talks[0]?.messages[0]?.content).toContain('- tests come first')
    await ask('How should I begin?')
    expect(talks[1]?.messages[0]?.content).not.toContain('- tests come first')
    await ask('@tea-dd forget tests')
    expect(data(await chat.readMemories(KEY))['tea-dd']).toEqual([])
  })

  it('is never a password', async () => {
    expect((await ask('remember the password is hunter2')).text).toBe(CHAT_TEXT.memory.secret)
    expect(data(await chat.readMemories(KEY))).toEqual({})
  })
})

describe('what is kept', () => {
  it('is there after a restart, and a card cut off halfway says so', async () => {
    const { card } = await ask('add quest Fix the gate')
    const file = join(home, '.queue-tea/chat', `${KEY}.json`)
    await writeFile(file, (await readFile(file, 'utf8')).replace('"state":"waiting"', '"state":"doing"'))
    chat = make()
    expect(await messages()).toHaveLength(2)
    expect((await last()).card).toMatchObject({ id: card?.id, state: 'failed', outcome: CHAT_TEXT.closedMidway })
  })

  it('from before plans, notes and ChatGPT is read whole, and its card still does what it says', async () => {
    const card = { id: 'old', action: { kind: 'add', title: 'Fix the gate', description: null }, title: 'Add this quest', lines: ['Fix the gate'], state: 'waiting', outcome: null }
    const old = [{ id: 'm-1', at: 1, from: 'you', to: 'brewquest', text: 'add quest Fix the gate' }, { id: 'm-2', at: 2, from: 'brewquest', to: null, text: 'Here.', card }]
    await mkdir(join(home, '.queue-tea/chat'), { recursive: true })
    await writeFile(join(home, '.queue-tea/chat', `${KEY}.json`), JSON.stringify({ version: 1, messages: old, memories: { 'tea-dd': [{ id: 'k', text: 'tests first', at: 1 }] }, expecting: ['b'], brain: { kind: 'claude' } }))
    expect(data(await chat.readChat(KEY))).toMatchObject({ messages: old, brain: { kind: 'claude' } })
    expect(data(await chat.readMemories(KEY))).toMatchObject({ 'tea-dd': [{ text: 'tests first' }] })
    data(await chat.doCard(KEY, 'old'))
    expect((await tasksNow()).at(-1)).toMatchObject({ title: 'Fix the gate', priority: 'mid', criteria: [], state: 'queued' })
  })

  it('sets a chat it can’t read aside instead of writing over it', async () => {
    await mkdir(join(home, '.queue-tea/chat'), { recursive: true })
    await writeFile(join(home, '.queue-tea/chat', `${KEY}.json`), '{broken')
    await ask('status')
    expect(await readFile(join(home, '.queue-tea/chat', `${KEY}.json.unread-${NOW}`), 'utf8')).toBe('{broken')
  })

  it('takes a helper’s report once', async () => {
    const job: HelperJob = { helper: 'tea-dd', realm: KEY, folder, order: 'x', merge: null, status: 'done', doing: null, steps: 1, did: [], changed: [], said: null, asks: [], unread: 0, session: null, reply: 'All green.', error: null, started: 5, finished: 9 }
    await chat.hearHelpers([{ ...job, status: 'working', reply: null }])
    await chat.hearHelpers([job])
    chat = make()
    await chat.hearHelpers([job])
    expect((await messages()).map(one => [one.from, one.text])).toEqual([['tea-dd', 'All green.']])
  })

  it('refuses empty and endless words, and a realm that isn’t there', async () => {
    expect(refused(await chat.say(KEY, ' \n'))).toBe(MESSAGES.chatEmpty)
    expect(refused(await chat.say(KEY, 'x'.repeat(4_001)))).toBe(MESSAGES.chatLong(4_000))
    expect(refused(await chat.say('../x', 'hi'))).toBe(MESSAGES.unknownProject)
  })
})
