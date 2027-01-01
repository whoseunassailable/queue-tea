import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { emptyRecord } from '../../../../../hooks/shared/records/data/datasources/record_source'
import type { ChatMessage } from '../../../../shared/chat'
import type { HelperJob, Reply } from '../../../../shared/engine_api'
import { createLogger } from '../../../core/logger'
import { nodeHost } from '../../../core/node_host'
import * as mac from '../../../core/platform/mac'
import { filesApi } from '../../files/api/files_api'
import { writeWhole } from '../../files/data/disk'
import { makeTask } from '../../tasks/api/fixtures'
import type { CloudAsk } from '../data/cloud_talk'
import { chatStore } from '../data/chat_store'
import { CHAT_TEXT } from '../domain/chat_text'
import { chatApi } from './chat_api'
import { chatSides, cloudOf } from './chat_fixtures'

const KEY = 'demo-abc123'
const SECRET = 'This file can hold passwords or keys'
let home: string
let folder: string
let asks: CloudAsk[]
let replies: string[]
let sent: unknown[][]
let chat: ReturnType<typeof chatApi>

const data = <T>(answer: Reply<T>): T => {
  if (!answer.ok) throw new Error(`should succeed: ${answer.error.message}`)

  return answer.data
}
const last = async (): Promise<ChatMessage> => data(await chat.readChat(KEY)).messages.at(-1)!
const say = async (text: string) => {
  data(await chat.say(KEY, text))
  await vi.waitFor(() => expect(chat.isBusy()).toBe(false), { timeout: 6_000 })

  return last()
}
const quests = (...tasks: ReturnType<typeof makeTask>[]) => writeFile(join(home, '.queue-tea/projects', `${KEY}.json`), JSON.stringify({ ...emptyRecord('demo', folder), tasks }))

beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-privacy-')))
  folder = join(home, 'repo')
  await mkdir(join(home, '.queue-tea/projects'), { recursive: true })
  await mkdir(join(folder, 'src'), { recursive: true })
  await promisify(execFile)('git', ['init', '-q'], { cwd: folder })
  await writeFile(join(folder, '.env'), 'KEY=hunter2')
  await writeFile(join(folder, 'src/a.ts'), 'export const a = 1\n')
  await quests()
  ;[asks, replies, sent] = [[], [], []]
  const log = createLogger('dev', () => {})
  const host = nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' }))
  let id = 0
  const deps = { host, home, log, now: () => 1_000, offsetMinutes: () => 0, newId: () => `t${id++}`, terminal: async () => 'terminal' as const, launcher: mac, copy: () => {}, inside: undefined }
  chat = chatApi({
    ...deps,
    store: chatStore({ host, home, log, now: () => 1_000, write: writeWhole }, CHAT_TEXT),
    newChatId: () => `c${id++}`, models: async () => null, talk: async () => { throw new Error('not here') },
    ...chatSides(deps),
    cloud: cloudOf(async ask => {
      asks.push(ask)

      return replies.shift() ?? 'Done.'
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
    changed: () => {}, answering: () => {},
  })
})
afterEach(() => rm(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))

const doLine = (name: string, given: object) => `DO ${JSON.stringify({ name, arguments: given })}`

it('lets Claude Code read a file through Queue-tea, and never one that may hold keys', async () => {
  data(await chat.pickBrain(KEY, { kind: 'claude' }))
  replies = [`${doLine('read_file', { path: '.env' })}\n${doLine('read_file', { path: 'src/a.ts' })}`, 'It exports a.']
  await say('look around, please')

  expect(asks[0]?.system).toContain('read_file')
  expect(asks[1]?.prompt).toContain(SECRET)
  expect(asks[1]?.prompt).toContain('export const a = 1')
  expect(asks.map(ask => ask.prompt).join('')).not.toContain('hunter2')
})

it('knows a file that may hold keys by where a link leads', async () => {
  try {
    await symlink(join(folder, '.env'), join(folder, 'notes.txt'))
  } catch {
    // This account may not make links on Windows, so there is none to follow.
    return
  }
  data(await chat.pickBrain(KEY, { kind: 'claude' }))
  replies = [doLine('read_file', { path: 'notes.txt' })]
  await say('look around, please')

  expect(asks[1]?.prompt).toContain(SECRET)
  expect(asks[1]?.prompt).not.toContain('hunter2')
})

it('keeps no password it was asked to remember, not even in the talk', async () => {
  const answer = await say('remember that the password is hunter2')

  expect(answer.text).toBe(CHAT_TEXT.memory.secret)
  const kept = join(home, '.queue-tea/chat')
  const text = (await Promise.all((await readdir(kept)).map(name => readFile(join(kept, name), 'utf8')))).join('')
  expect(text).not.toContain('hunter2')
})

it('sends a helper only to the folder its card named', async () => {
  const [one, two] = [join(home, 'one'), join(home, 'two')]
  await Promise.all([mkdir(one), mkdir(two)])
  await quests(makeTask({ id: 'q-1', state: 'current', worktreePath: one }))
  data(await chat.pickBrain(KEY, { kind: 'claude' }))
  const order = `Here is a card.\n${doLine('send_helper', { helper: 'tea-dd', order: 'Test it' })}`
  replies = [order, order]
  const { card } = await say('have it tested, please')
  expect(card?.note).toContain(one)

  await quests(makeTask({ id: 'q-2', state: 'current', worktreePath: two }))
  data(await chat.doCard(KEY, card!.id))
  expect(sent).toEqual([])
  expect((await last()).card).toMatchObject({ state: 'failed', outcome: CHAT_TEXT.folderChanged })

  const again = (await say('have it tested, please')).card
  data(await chat.doCard(KEY, again!.id))
  expect(sent).toEqual([[KEY, 'tea-dd', 'Test it']])
})
