import { mkdtemp, readdir, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { createLogger } from '../../../core/logger'
import type { ProcessRequest, ProcessResult } from '../../../core/stream_process'
import { chatgptTalk, codexOn } from './chatgpt_talk'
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

const message = (text: string, phase = 'final_answer') => ({ type: 'item.completed', item: { id: 'i', type: 'agent_message', text, phase } })
const talk = (events: unknown[], ended: Partial<ProcessResult> = {}, isSignedIn = true, program: string[] | null = ['codex']) =>
  chatgptTalk({
    home, log: createLogger('prod', () => {}), program: async () => (program === null ? null : { argv: program, env: {} }),
    stream: async (_, request, output) => {
      asked.push(request)
      if (request.argv.includes('login')) return { exitCode: isSignedIn ? 0 : 1, stdout: '', stderr: '' }
      const file = /model_instructions_file="(.*)"/.exec(request.argv.find(one => one.startsWith('model_instructions_file')) ?? '')?.[1] ?? ''
      told.push(await readFile(join(request.cwd, file), 'utf8'))
      output?.(events.map(event => `${JSON.stringify(event)}\n`).join(''))

      return { exitCode: 0, stdout: '', stderr: '', ...ended }
    },
  })
const ask = (over = {}) => ({ system: 'You are BrewQuest.', prompt: 'hi', signal: new AbortController().signal, onText: () => {}, onHeard: () => {}, ...over })

it('answers with Codex’s own words, through a file that is gone afterwards', async () => {
  const heard: string[] = []
  const warning = { type: 'item.completed', item: { type: 'error', message: 'Code Mode is unavailable', severity: 'warning' } }

  expect(await talk([{ type: 'thread.started' }, warning, message('Let me see.', 'commentary'), message('Hello.'), { type: 'turn.completed' }])(ask({ onText: (text: string) => heard.push(text) }))).toBe('Hello.')
  expect(heard.at(-1)).toBe('Hello.')
  expect(told).toEqual(['You are BrewQuest.'])
  expect(asked[0]?.input).toBe('hi')
  expect(await readdir(asked[0]!.cwd)).toEqual([])
})

it('can run, read or change nothing by itself, and keeps nothing', async () => {
  await talk([message('Hello.')])(ask())
  const { argv, cwd } = asked[0]!
  const off = argv.flatMap((one, i) => (argv[i - 1] === '--disable' ? [one] : []))

  // Codex runs commands through these; without them a call to one fails.
  expect(off).toEqual(expect.arrayContaining(['shell_tool', 'unified_exec', 'code_mode_host', 'apps', 'plugins', 'hooks', 'browser_use', 'computer_use', 'view_image']))
  expect(argv[argv.indexOf('-s') + 1]).toBe('read-only')
  expect(argv).toEqual(expect.arrayContaining(['--ephemeral', '--ignore-user-config', '--ignore-rules', '--no-subagents', 'approval_policy="never"', 'web_search="disabled"']))
  expect(argv.join(' ')).not.toMatch(/bypass|--trust|full-access/)
  expect(cwd.startsWith(home)).toBe(true)
})

it.each([
  ['missing', [], { exitCode: 1 }, true, null],
  ['signedOut', [{ type: 'turn.failed', error: { message: '401 Unauthorized' } }], { exitCode: 1 }, false, ['codex']],
  ['limit', [{ type: 'turn.failed', error: { message: "You've hit your usage limit." } }], { exitCode: 1 }, true, ['codex']],
  ['failed', [], { exitCode: 1, stderr: 'boom' }, true, ['codex']],
] as const)('says why no answer came: %s', async (why, events, ended, isSignedIn, program) => {
  const failed = await talk([...events], ended, isSignedIn, program === null ? null : [...program])(ask()).catch((err: unknown) => err)

  expect(failed).toBeInstanceOf(CloudProblem)
  expect((failed as CloudProblem).why).toBe(why)
})

it('takes no words for the answer when Codex didn’t end well', async () => {
  expect(await talk([message('Half of')], { exitCode: 1, stderr: 'boom' })(ask()).catch((err: unknown) => err)).toMatchObject({ why: 'failed' })
  expect(await readdir(asked[0]!.cwd)).toEqual([])
})

it('asks Codex nothing more once it was stopped', async () => {
  const stop = new AbortController()
  const stopped = await talk([], { exitCode: 1 })(ask({ signal: stop.signal, onText: () => {}, system: (stop.abort(), 'S') })).catch((err: unknown) => err)

  expect(stopped).toMatchObject({ why: 'failed' })
  expect(asked.filter(one => one.argv.includes('login'))).toEqual([])
})

describe('the Codex program', () => {
  const npm = 'C:\\npm\\node_modules\\@openai\\codex'
  const native = `${npm}\\node_modules\\@openai\\codex-win32-x64\\vendor\\x86_64-pc-windows-msvc\\bin\\codex.exe`
  const on = (platform: NodeJS.Platform, found: string | null, there: string[]) => codexOn({ platform, arch: 'x64', find: async () => found, exists: async path => there.includes(path), node: 'C:\\app.exe' })()

  it('is started by name where a name is enough', async () => {
    expect(await on('darwin', null, [])).toEqual({ argv: ['codex'], env: {} })
  })

  it('is the program itself on Windows, not npm’s shortcut to it, so Stop ends it', async () => {
    expect(await on('win32', 'C:\\npm\\codex.cmd', [native, `${npm}\\bin\\codex.js`])).toEqual({ argv: [native], env: {} })
    expect(await on('win32', 'C:\\tools\\codex.exe', [])).toEqual({ argv: ['C:\\tools\\codex.exe'], env: {} })
  })

  it('is its script when the program lies somewhere new', async () => {
    expect(await on('win32', 'C:\\npm\\codex.cmd', [`${npm}\\bin\\codex.js`])).toEqual({ argv: ['C:\\app.exe', `${npm}\\bin\\codex.js`], env: { ELECTRON_RUN_AS_NODE: '1' } })
    expect(await on('win32', 'C:\\npm\\codex.cmd', [])).toBeNull()
    expect(await on('win32', null, [])).toBeNull()
  })
})
