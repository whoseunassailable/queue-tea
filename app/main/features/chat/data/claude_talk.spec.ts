import { mkdtemp, readdir, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, it } from 'vitest'

import { createLogger } from '../../../core/logger'
import type { ProcessRequest, ProcessResult } from '../../../core/stream_process'
import { claudeTalk } from './claude_talk'
import { CloudProblem } from './cloud_talk'

let home: string
let asked: ProcessRequest[]
let told: string[]
beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-talk-')))
  asked = []
  told = []
})
afterEach(() => rm(home, { recursive: true, force: true }))

const good = { type: 'result', subtype: 'success', is_error: false, result: 'Hello.' }
const talk = (events: unknown[] = [good], ended: Partial<ProcessResult> = {}) =>
  claudeTalk({
    home, log: createLogger('prod', () => {}),
    stream: async (_, request, output) => {
      asked.push(request)
      told.push(await readFile(request.argv[request.argv.indexOf('--append-system-prompt-file') + 1]!, 'utf8'))
      output?.(events.map(event => `${JSON.stringify(event)}\n`).join(''))

      return { exitCode: 0, stdout: '', stderr: '', ...ended }
    },
  })
const ask = (over = {}) => ({ system: 'S', prompt: 'what is this?', signal: new AbortController().signal, onText: () => {}, onHeard: () => {}, ...over })

it('answers with no tools, none of the project’s own settings, and outside every project', async () => {
  expect(await talk()(ask())).toBe('Hello.')
  const { argv, cwd } = asked[0]!

  expect(argv[argv.indexOf('--tools') + 1]).toBe('')
  expect(argv).toContain('--safe-mode')
  expect(argv).toContain('--strict-mcp-config')
  expect(cwd.startsWith(home)).toBe(true)
})

it('hands the words over as input, so a long talk fits', async () => {
  const prompt = 'x'.repeat(40_000)
  await talk()(ask({ prompt }))

  expect(asked[0]?.input).toBe(prompt)
  expect(asked[0]?.argv.join(' ').length).toBeLessThan(1_000)
})

it('tells it who it is through a file that is gone afterwards', async () => {
  await talk()(ask({ system: 'You are BrewQuest.' }))

  expect(told).toEqual(['You are BrewQuest.'])
  expect(await readdir(asked[0]!.cwd)).toEqual([])
})

it('shows the words as they are written', async () => {
  const delta = (text: string) => ({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })
  const heard: string[] = []
  await talk([{ type: 'stream_event', event: { type: 'message_start' } }, delta('Hel'), delta('lo.'), good])(ask({ onText: (text: string) => heard.push(text), onHeard: () => heard.push('…') }))

  expect(heard[0]).toBe('…')
  expect(heard.slice(-2)).toEqual(['Hel', 'Hello.'])
})

it.each([
  ['missing', [], { exitCode: 1, stderr: 'spawn claude ENOENT' }],
  ['signedOut', [{ type: 'result', subtype: 'success', is_error: true, result: 'Not logged in · Please run /login' }], { exitCode: 1 }],
  ['limit', [{ type: 'result', subtype: 'success', is_error: true, result: "You've hit your limit · resets 3pm" }], { exitCode: 1 }],
  ['limit', [{ type: 'result', subtype: 'success', is_error: true, result: "You've hit your 5-hour limit · resets 9:30am (America/Chicago)" }], { exitCode: 1 }],
  ['failed', [], { exitCode: 1, stderr: 'boom' }],
] as const)('says why no answer came: %s', async (why, events, ended) => {
  const failed = await talk([...events], ended)(ask()).catch((err: unknown) => err)

  expect(failed).toBeInstanceOf(CloudProblem)
  expect((failed as CloudProblem).why).toBe(why)
})

it('takes words that aren’t its own kind of line as no answer, even when it ended well', async () => {
  const failed = await claudeTalk({ home, log: createLogger('prod', () => {}), stream: async (_, request, output) => {
    asked.push(request)
    output?.('Update available!\nHello.\n')

    return { exitCode: 0, stdout: '', stderr: '' }
  } })(ask()).catch((err: unknown) => err)

  expect(failed).toMatchObject({ why: 'failed' })
})

it('leaves no file about who it is behind when it fails', async () => {
  await talk([], { exitCode: 1, stderr: 'boom' })(ask()).catch(() => {})

  expect(await readdir(asked[0]!.cwd)).toEqual([])
})
