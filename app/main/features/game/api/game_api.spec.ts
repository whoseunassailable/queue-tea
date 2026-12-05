import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { ProjectRecord, Task } from '../../../../../types'
import { emptyRecord } from '../../../../../hooks/shared/records/data/datasources/record_source'
import type { Reply } from '../../../../shared/engine_api'
import { createLogger } from '../../../core/logger'
import { nodeHost } from '../../../core/node_host'
import { makeTask } from '../../tasks/api/fixtures'
import { readGame, readHoard } from './game_api'
import type { GameDeps } from './game_api'

const NOW = Date.parse('2026-12-05T12:00:00Z')
const BROKEN = '{ not a record'

let home: string
let deps: GameDeps

const projects = () => join(home, '.queue-tea/projects')
const won = (id: string): Task => makeTask({ id, state: 'done', finished: '2026-12-05T10:00:00+00:00', difficulty: { expected: 'hard', actual: 'hard' } })
const seed = (key: string, name: string, over: Partial<ProjectRecord> = {}) => writeFile(join(projects(), `${key}.json`), JSON.stringify({ ...emptyRecord(name, `/p/${name}`), ...over }))
const data = <T>(answer: Reply<T>): T => {
  if (!answer.ok) throw new Error(`should succeed: ${answer.error.message}`)

  return answer.data
}

beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-game-')))
  await mkdir(projects(), { recursive: true })
  const log = createLogger('dev', () => {})
  deps = { host: nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' })), home, now: () => NOW, log, offsetMinutes: () => 0 }
  await seed('good-111111', 'Good', { tasks: [won('a'), won('b')] })
})

afterEach(() => rm(home, { recursive: true, force: true }))

describe("the game while a record can't be read", () => {
  it('names nothing when every record reads', async () => {
    expect(data(await readGame(deps)).unreadable).toEqual([])
    expect(data(await readHoard(deps)).unreadable).toEqual([])
  })

  it('names the broken record, so the totals show as unknown, and leaves it exactly as it is', async () => {
    await writeFile(join(projects(), 'demo-abc123.json'), BROKEN)

    expect(data(await readGame(deps)).unreadable).toEqual([{ key: 'demo-abc123', name: 'demo' }])
    const hoard = data(await readHoard(deps))
    expect(hoard.unreadable).toEqual([{ key: 'demo-abc123', name: 'demo' }])
    expect(hoard.realms).toEqual([{ key: 'good-111111', name: 'Good', victories: 2, gold: 100 }])
    expect(await readFile(join(projects(), 'demo-abc123.json'), 'utf8')).toBe(BROKEN)
    expect((await readdir(projects())).sort()).toEqual(['demo-abc123.json', 'good-111111.json'])
  })
})
