import { expect, it } from 'vitest'

import { createLogger } from '../../../core/logger'
import type { ProcessRequest, ProcessResult } from '../../../core/stream_process'
import { mindChecks } from './mind_checks'

const ended = (exitCode: number, stderr = ''): ProcessResult => ({ exitCode, stdout: '', stderr })
const checks = (over: { claude?: ProcessResult; codex?: ProcessResult; hasCodex?: boolean; models?: unknown[] | null; hasOllama?: boolean } = {}) => {
  const ran: ProcessRequest[] = []
  const check = mindChecks({
    log: createLogger('dev', () => {}), home: '/home',
    stream: async (_, request) => {
      ran.push(request)

      return (request.argv[0] === 'claude' ? over.claude : over.codex) ?? ended(0)
    },
    codex: async () => (over.hasCodex === false ? null : { argv: ['codex.exe'], env: {} }),
    models: async () => (over.models === undefined ? [{}] : over.models),
    hasOllama: async () => over.hasOllama ?? true,
  })

  return { check, ran }
}

it('says who can answer', async () => {
  const { check, ran } = checks()
  expect(await check()).toEqual({ claude: 'ready', chatgpt: 'ready', local: 'ready' })
  expect(ran.map(one => one.argv)).toEqual([['claude', 'auth', 'status'], ['codex.exe', 'login', 'status']])
})

it.each([
  [{ claude: ended(1) }, { claude: 'signedOut' }],
  [{ claude: ended(127, 'spawn claude ENOENT') }, { claude: 'missing' }],
  // How a program that isn't there really ends.
  [{ claude: ended(1, 'spawn claude ENOENT') }, { claude: 'missing' }],
  [{ codex: ended(1, 'Not logged in') }, { chatgpt: 'signedOut' }],
  [{ hasCodex: false }, { chatgpt: 'missing' }],
  [{ claude: { ...ended(130), timedOut: true } }, { claude: 'unknown' }],
  [{ models: [] }, { local: 'empty' }],
  [{ models: null }, { local: 'stopped' }],
  [{ models: null, hasOllama: false }, { local: 'missing' }],
])('says what is wrong: %j', async (over, found) => {
  expect(await checks(over).check()).toMatchObject(found)
})
