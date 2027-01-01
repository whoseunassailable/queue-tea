import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, stat, truncate, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { emptyRecord } from '../../../../../hooks/shared/records/data/datasources/record_source'
import type { Reply } from '../../../../shared/engine_api'
import type { Place } from '../../../../shared/files'
import { createLogger } from '../../../core/logger'
import { nodeHost } from '../../../core/node_host'
import * as mac from '../../../core/platform/mac'
import { filesApi } from './files_api'

const KEY = 'demo-abc123'
const HERE: Place = { realm: KEY, questId: null }
const BIG = 41_000_000
let home: string
let folder: string
let api: ReturnType<typeof filesApi>
const data = <T>(answer: Reply<T>): T => {
  if (!answer.ok) throw new Error(`should succeed: ${answer.error.message}`)

  return answer.data
}
const stampNow = async (path: string) => data(await api.readStamps(HERE, [path]))[0]
const big = async (bytes = BIG) => {
  await writeFile(join(folder, 'log.txt'), '')
  await truncate(join(folder, 'log.txt'), bytes)
}

beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-saving-')))
  folder = join(home, 'repo')
  await mkdir(folder)
  await mkdir(join(home, '.queue-tea/projects'), { recursive: true })
  await writeFile(join(home, '.queue-tea/projects', `${KEY}.json`), JSON.stringify(emptyRecord('demo', folder)))
  const log = createLogger('dev', () => {})
  api = filesApi({
    host: nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' })),
    home, log, now: () => 1_000, offsetMinutes: () => 0, newId: () => 'q', terminal: async () => 'terminal', launcher: mac, copy: () => {},
    trash: async () => {}, reveal: () => {}, openOutside: async () => '', moved: () => {},
  })
})
afterEach(() => rm(home, { recursive: true, force: true, maxRetries: 5 }))

describe('a file too big to show', () => {
  it('has a stamp like any other, which another version changes', async () => {
    await big()
    const first = await stampNow('log.txt')
    expect(first).toEqual(expect.any(String))
    expect(data(await api.readFile(HERE, 'log.txt'))).toEqual({ kind: 'tooBig', bytes: BIG, stamp: first })
    expect(await stampNow('log.txt')).toBe(first)
    await big(BIG + 1)
    expect(await stampNow('log.txt')).not.toBe(first)
  })

  it('isn’t written over by a save for a file that isn’t there yet', async () => {
    await big()
    const answer = data(await api.saveFile(HERE, 'log.txt', 'mine', null))
    expect((await stat(join(folder, 'log.txt'))).size).toBe(BIG)
    expect(answer).toEqual({ kind: 'changed', text: null, stamp: await stampNow('log.txt'), isGone: false })
  })
})

describe('a save that finds another file than the editor read', () => {
  it('says that the file is gone', async () => {
    expect(data(await api.saveFile(HERE, 'a.ts', 'mine', 'old'))).toEqual({ kind: 'changed', text: null, stamp: null, isGone: true })
    expect(await readdir(folder)).toEqual([])
  })

  it.each([
    ['text', Buffer.from('theirs'), 'theirs'],
    ['no text', Buffer.from([0, 1]), null],
  ])('says that it is there, with %s in it', async (_what, bytes, text) => {
    await writeFile(join(folder, 'a.ts'), bytes)
    expect(data(await api.saveFile(HERE, 'a.ts', 'mine', 'old'))).toEqual({ kind: 'changed', text, stamp: await stampNow('a.ts'), isGone: false })
    expect(await readFile(join(folder, 'a.ts'))).toEqual(bytes)
  })

  // Another program holds the file while it is saved, and writes in it before
  // it lets go.
  it.skipIf(process.platform !== 'win32')('says so too when it changed while the save waited for it', async () => {
    const path = join(folder, 'held.ts')
    await writeFile(path, 'old')
    const before = await stampNow('held.ts')
    const holder = spawn('powershell.exe', ['-NoProfile', '-Command', `$f=[IO.File]::Open('${path}','Open','ReadWrite','Read'); 'held'; [void][Console]::In.ReadLine(); $f.SetLength(0); $f.Write([Text.Encoding]::ASCII.GetBytes('theirs'),0,6); $f.Close()`], { stdio: ['pipe', 'pipe', 'ignore'] })
    await once(holder.stdout, 'data')
    const saving = api.saveFile(HERE, 'held.ts', 'mine', before)
    await vi.waitFor(async () => expect((await readdir(folder)).some(name => name.includes('tmp'))).toBe(true))
    holder.stdin.write('now\n')
    await once(holder, 'close')
    expect(data(await saving)).toEqual({ kind: 'changed', text: 'theirs', stamp: await stampNow('held.ts'), isGone: false })
    expect(await readFile(path, 'utf8')).toBe('theirs')
  })
})
