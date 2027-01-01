import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { emptyRecord } from '../../../../../hooks/shared/records/data/datasources/record_source'
import type { Brain } from '../../../../shared/chat'
import type { Reply } from '../../../../shared/engine_api'
import { createLogger } from '../../../core/logger'
import { MESSAGES } from '../../../core/messages'
import { nodeHost } from '../../../core/node_host'
import * as mac from '../../../core/platform/mac'
import { ModelQuiet } from '../../models/data/local_talk'
import type { Talk } from '../../models/data/local_talk'
import { CloudProblem } from '../data/cloud_talk'
import type { CloudTalk } from '../data/cloud_talk'
import { CHAT_TEXT } from '../domain/chat_text'
import { REWRITE } from '../domain/rewrite'
import { rewriteApi } from './rewrite_api'

const KEY = 'demo-abc123'
const ASK = { path: 'src/a.ts', before: 'one\n', picked: 'two\n', after: 'three\n', wish: 'make it four' }
const refused = <T>(answer: Reply<T>): string => (answer.ok ? 'was not refused' : answer.error.message)

let home: string
let brain: Brain | null
let talk: ReturnType<typeof vi.fn<Talk>>
let claude: ReturnType<typeof vi.fn<CloudTalk>>
let chatgpt: ReturnType<typeof vi.fn<CloudTalk>>
let api: ReturnType<typeof rewriteApi>

beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-rewrite-')))
  await mkdir(join(home, '.queue-tea/projects'), { recursive: true })
  await mkdir(join(home, 'repo'))
  await writeFile(join(home, '.queue-tea/projects', `${KEY}.json`), JSON.stringify(emptyRecord('demo', join(home, 'repo'))))
  brain = { kind: 'local', model: 'gpt-oss:20b' }
  talk = vi.fn<Talk>(async () => ({ text: '```ts\nfour\n```', thinking: '', calls: [], isCut: false }))
  claude = vi.fn<CloudTalk>(async () => '```\nfrom claude\n```')
  chatgpt = vi.fn<CloudTalk>(async () => '```\nfrom chatgpt\n```')
  const log = createLogger('dev', () => {})
  api = rewriteApi({
    host: nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' })), home, log, now: () => 1, offsetMinutes: () => 0, newId: () => 't', terminal: async () => 'terminal', launcher: mac, copy: () => {},
    brainFor: async () => brain, models: async () => [{ name: 'gpt-oss:20b', knowsTools: true }], talk, cloud: { claude, chatgpt },
  })
})
afterEach(() => rm(home, { recursive: true, force: true, maxRetries: 5 }))

describe('changing picked lines by words', () => {
  it('asks who answers in the chat, with no tools, and gives back only the lines', async () => {
    expect(await api.rewrite(KEY, ASK)).toEqual({ ok: true, data: { text: 'four\n', by: 'gpt-oss:20b' } })
    const [asked] = talk.mock.calls[0]!
    expect(asked.tools).toEqual([])
    expect(asked.messages.at(-1)!.content).toContain('make it four')
    expect(claude).not.toHaveBeenCalled()
  })

  it('goes to Claude only when Claude was picked', async () => {
    brain = { kind: 'claude' }
    expect(await api.rewrite(KEY, ASK)).toEqual({ ok: true, data: { text: 'from claude\n', by: 'Claude Code' } })
    expect(talk).not.toHaveBeenCalled()
  })

  it('goes to ChatGPT only when ChatGPT was picked, and says why when it can’t', async () => {
    brain = { kind: 'chatgpt' }
    expect(await api.rewrite(KEY, ASK)).toEqual({ ok: true, data: { text: 'from chatgpt\n', by: 'ChatGPT' } })
    expect(claude).not.toHaveBeenCalled()
    chatgpt.mockRejectedValueOnce(new CloudProblem('signedOut', 'no login'))
    expect(refused(await api.rewrite(KEY, ASK))).toBe(CHAT_TEXT.cloud.chatgpt.signedOut)
  })

  it('refuses before any model is asked', async () => {
    const cases: [unknown, string][] = [
      [null, MESSAGES.badValue], [{ ...ASK, picked: 1 }, MESSAGES.badValue],
      [{ ...ASK, wish: '  ' }, MESSAGES.chatEmpty],
      [{ ...ASK, wish: 'x'.repeat(REWRITE.wishChars + 1) }, MESSAGES.chatLong(REWRITE.wishChars)],
      [{ ...ASK, picked: 'x'.repeat(REWRITE.pickedChars + 1) }, MESSAGES.rewriteLong],
      [{ ...ASK, path: 'app/.env' }, MESSAGES.rewriteSecret],
    ]
    for (const [ask, message] of cases) expect(refused(await api.rewrite(KEY, ask))).toBe(message)
    brain = null
    expect(refused(await api.rewrite(KEY, ASK))).toBe(MESSAGES.rewriteNobody)
    brain = { kind: 'local', model: 'gone:1b' }
    expect(refused(await api.rewrite(KEY, ASK))).toBe(CHAT_TEXT.ollamaGone)
    expect(talk).not.toHaveBeenCalled()
    expect(claude).not.toHaveBeenCalled()
  })

  it('never gives half an answer, or none, as the new lines', async () => {
    talk.mockResolvedValueOnce({ text: '```\nfo', thinking: '', calls: [], isCut: true })
    expect(refused(await api.rewrite(KEY, ASK))).toBe(MESSAGES.rewriteCut)
    talk.mockResolvedValueOnce({ text: '', thinking: 'hm', calls: [], isCut: false })
    expect(refused(await api.rewrite(KEY, ASK))).toBe(MESSAGES.rewriteNone)
    talk.mockRejectedValueOnce(new Error('Ollama answered 500'))
    expect(refused(await api.rewrite(KEY, ASK))).toBe(MESSAGES.rewrite)
    talk.mockRejectedValueOnce(new ModelQuiet('nothing came'))
    expect(refused(await api.rewrite(KEY, ASK))).toBe(MESSAGES.rewriteQuiet)
    expect(api.isBusy()).toBe(false)
  })

  it('does one at a time, and stops when told to', async () => {
    talk.mockImplementation(({ signal }) => new Promise((_, fail) => signal.addEventListener('abort', () => fail(new Error('aborted')))))
    const first = api.rewrite(KEY, ASK)
    await vi.waitFor(() => expect(talk).toHaveBeenCalled())
    expect(api.isBusy()).toBe(true)
    expect(refused(await api.rewrite(KEY, ASK))).toBe(MESSAGES.rewriteBusy)
    await api.stopRewrite()
    expect(refused(await first)).toBe(MESSAGES.rewriteStopped)
    expect(api.isBusy()).toBe(false)
  })
})
