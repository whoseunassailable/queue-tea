import { mkdir, mkdtemp, realpath, rm, symlink, utimes, writeFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { Task } from '../../../../../types'
import { createLogger } from '../../../core/logger'
import { nodeHost } from '../../../core/node_host'
import { makeTask } from '../../tasks/api/fixtures'
import { finderApi } from './finder_api'
import type { FinderNote, FinderRealm } from './finder_api'

const run = promisify(execFile)
let folder: string
let notes: FinderNote[]
let tasks: Task[]
let talk: { id: string; who: string; day: string; text: string }[]
let logged: string[]
let finder: ReturnType<typeof finderApi>
const realm = (): FinderRealm => ({ key: 'demo', folder, tasks })
const refs = async (question: string, options = {}) => (await finder.find(realm(), question, options)).map(one => one.ref)
const write = async (path: string, text: string) => {
  await mkdir(join(folder, path, '..'), { recursive: true })
  await writeFile(join(folder, path), text)
}
const git = (...args: string[]) => run('git', args, { cwd: folder })

beforeEach(async () => {
  folder = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-find-')))
  notes = [{ id: 'n-1', title: 'Signing', body: 'Certum, 69 euros a year.', tags: [], folder: 'Release', isArchived: false }]
  tasks = [makeTask({ id: 'a', title: 'Mend the merge gate' })]
  talk = [{ id: 'c-1', who: 'The person', day: '2026-12-30', text: 'the export is one html page' }]
  logged = []
  const log = createLogger('dev', line => { logged.push(line) })
  finder = finderApi({
    host: nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' })),
    log,
    notes: async () => notes,
    events: async () => [{ id: 'e-1', title: 'Call Ana', day: '2027-01-04 15:00', place: null, notes: null }],
    talk: async () => talk,
  })
  await git('init', '-q')
  await write('src/session_rules.ts', '// An old session counts as live this long.\nexport const STALE_MS = 90_000\n')
  await write('src/gate.ts', 'export const pressGate = () => null\n')
  await write('.env', 'GATE=secret\n')
  await write('.gitignore', 'out/\n')
  await write('out/gate.ts', 'made\n')
})
afterEach(() => rm(folder, { recursive: true, force: true, maxRetries: 5 }))

describe('finding in a realm', () => {
  it('looks through quests, notes, events, files and the talk at once', async () => {
    expect(await refs('how long does an old session count as live')).toEqual(['src/session_rules.ts'])
    expect((await refs('gate')).sort()).toEqual(['a', 'src/gate.ts'])
    expect(await refs('certum')).toEqual(['n-1'])
    expect(await refs('call with ana')).toEqual(['e-1'])
    expect((await refs('html export'))[0]).toBe('c-1')
  })

  it('never reads a file that holds keys, nor what git leaves out', async () => {
    const found = await refs('gate secret made')
    expect(found).not.toContain('.env')
    expect(found).not.toContain('out/gate.ts')
  })

  it('never follows a link out of the folder', async () => {
    const outside = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-out-')))
    await writeFile(join(outside, 'plans.txt'), 'the zebra plan')
    await symlink(outside, join(folder, 'linked'), 'junction')

    expect(await refs('zebra')).toEqual([])
    await rm(outside, { recursive: true, force: true })
  })

  it('leaves archived notes and removed quests out', async () => {
    notes = notes.map(note => ({ ...note, isArchived: true }))
    tasks = [makeTask({ id: 'a', title: 'Mend the merge gate', state: 'removed' })]

    expect(await refs('certum')).toEqual([])
    expect(await refs('mend merge gate')).not.toContain('a')
  })

  it('sees what changed since the last question', async () => {
    await refs('gate')
    await write('src/gate.ts', 'export const openZebra = () => null\n')
    await utimes(join(folder, 'src/gate.ts'), new Date(), new Date(Date.now() + 5_000))
    await write('src/added.ts', 'a new giraffe\n')
    await rm(join(folder, 'src/session_rules.ts'))
    notes = [...notes, { id: 'n-2', title: 'Lions', body: '', tags: [], folder: 'Inbox', isArchived: false }]

    expect(await refs('zebra')).toEqual(['src/gate.ts'])
    expect(await refs('giraffe')).toEqual(['src/added.ts'])
    expect(await refs('lions')).toEqual(['n-2'])
    expect(await refs('stale session')).toEqual([])
  })

  it('finds a commit by its words, and a file by what its commits said about it', async () => {
    const log = createLogger('dev', line => { logged.push(line) })
    const host = nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' }))
    const told = finderApi({
      host: { ...host, run: async (argv, cwd) => (argv.includes('rev-parse') ? { exitCode: 0, stdout: 'abc\n', stderr: '' } : argv.includes('log') ? { exitCode: 0, stdout: '\x1eabc1234\x1f2026-12-30\x1fstopped the double press\n\nsrc/gate.ts\n\x1edef5678\x1f2026-12-29\x1fwrote the readme\n\nREADME.md\n', stderr: '' } : host.run(argv, cwd)) },
      log, notes: async () => [], events: async () => [], talk: async () => [],
    })
    const found = await told.find(realm(), 'double press')

    expect(found.map(one => one.ref).sort()).toEqual(['abc1234', 'src/gate.ts'])
  })

  it('reads a folder that is no repository too', async () => {
    await rm(join(folder, '.git'), { recursive: true, force: true })

    expect(await refs('old session live')).toContain('src/session_rules.ts')
  })

  it('answers from what it could read when one source fails, and says so in the log', async () => {
    const broken = finderApi({ host: nodeHost(createLogger('dev', line => { logged.push(line) }), async () => ({ exitCode: 0, stdout: '', stderr: '' })), log: createLogger('dev', line => { logged.push(line) }), notes: async () => { throw new Error('locked') }, events: async () => [], talk: async () => [] })

    expect((await broken.find(realm(), 'gate')).length).toBeGreaterThan(0)
    expect(logged.join('\n')).toContain('locked')
  })

  it('reads the folder once when two ask at the same time', async () => {
    logged.length = 0
    await Promise.all([refs('gate'), refs('session'), refs('certum')])

    expect(logged.filter(line => line.includes('ls-files'))).toHaveLength(1)
  })
})

it('reads no more than it has room for, code before data', async () => {
  const words = (from: number, count: number) => Array.from({ length: count }, (_, i) => `w${(from + i).toString(36)}x`).join(' ')
  for (let i = 0; i < 4; i += 1) await write(`data/rows${i}.csv`, `zebra ${words(i * 5_000, 5_000)}`)
  await write('docs/long.md', `giraffe ${words(90_000, 30_000)}`)
  const small = finderApi({ host: nodeHost(createLogger('dev', () => {}), async () => ({ exitCode: 0, stdout: '', stderr: '' })), log: createLogger('dev', line => { logged.push(line) }), notes: async () => [], events: async () => [], talk: async () => [] }, { bytes: 260_000, dataBytes: 60_000 })
  const found = async (question: string) => (await small.find(realm(), question)).map(one => one.ref)
  expect(await found('gate')).toContain('src/gate.ts')
  expect(await found('giraffe')).toEqual(['docs/long.md'])
  expect((await found('zebra')).length).toBeLessThan(4)
})

it('reads nothing through a folder that leads to where nothing is read', async () => {
  await symlink(join(folder, '.git'), join(folder, 'inside'), 'junction')
  await write('.ssh/work_key', 'hippo')
  expect(await refs('repositoryformatversion')).toEqual([])
  expect(await refs('hippo')).toEqual([])
})
