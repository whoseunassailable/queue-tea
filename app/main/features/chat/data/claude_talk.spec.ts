import { mkdtemp, readdir, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, it } from 'vitest'

import { createLogger } from '../../../core/logger'
import type { ProcessRequest } from '../../../core/stream_process'
import { claudeTalk } from './claude_talk'

let home: string
let asked: ProcessRequest[]
let told: string[]
beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-talk-')))
  asked = []
  told = []
})
afterEach(() => rm(home, { recursive: true, force: true }))

const talk = () =>
  claudeTalk({
    home, log: createLogger('prod', () => {}),
    stream: async (_, request, output) => {
      asked.push(request)
      told.push(await readFile(request.argv[request.argv.indexOf('--append-system-prompt-file') + 1]!, 'utf8'))
      output?.(`${JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'Hello.' })}\n`)

      return { exitCode: 0, stdout: '', stderr: '' }
    },
  })

it('answers with no tools, none of the project’s own settings, and outside every project', async () => {
  expect(await talk()({ system: 'S', prompt: 'what is this?', signal: new AbortController().signal, onDoing: () => {} })).toBe('Hello.')
  const { argv, cwd } = asked[0]!

  expect(argv[argv.indexOf('--tools') + 1]).toBe('')
  expect(argv).toContain('--safe-mode')
  expect(argv).toContain('--strict-mcp-config')
  expect(cwd.startsWith(home)).toBe(true)
})

it('hands the words over as input, so a long talk fits', async () => {
  const prompt = 'x'.repeat(40_000)
  await talk()({ system: 'S', prompt, signal: new AbortController().signal, onDoing: () => {} })

  expect(asked[0]?.input).toBe(prompt)
  expect(asked[0]?.argv.join(' ').length).toBeLessThan(1_000)
})

it('tells it who it is through a file that is gone afterwards', async () => {
  await talk()({ system: 'You are BrewQuest.', prompt: 'x', signal: new AbortController().signal, onDoing: () => {} })

  expect(told).toEqual(['You are BrewQuest.'])
  expect(await readdir(asked[0]!.cwd)).toEqual([])
})
