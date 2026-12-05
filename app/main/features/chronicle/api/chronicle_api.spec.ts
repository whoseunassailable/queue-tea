import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { ProjectRecord } from '../../../../../types'
import { emptyRecord } from '../../../../../hooks/shared/records/data/datasources/record_source'
import type { ChronicleView, Reply } from '../../../../shared/engine_api'
import { createLogger } from '../../../core/logger'
import { nodeHost } from '../../../core/node_host'
import type { GameDeps } from '../../game/api/game_api'
import { readChronicle } from './chronicle_api'

const HERE = 'here-abc123'
const NOW = Date.parse('2026-10-28T12:00:00Z') // a Wednesday
const TODAY = '2026-10-28'

let home: string
let deps: GameDeps

const projects = () => join(home, '.queue-tea/projects')
const seed = (key: string, name: string, over: Partial<ProjectRecord> = {}) => writeFile(join(projects(), `${key}.json`), JSON.stringify({ ...emptyRecord(name, `/p/${name}`), ...over }))
const data = (answer: Reply<ChronicleView>): ChronicleView => {
  if (!answer.ok) throw new Error(`should succeed: ${answer.error.message}`)

  return answer.data
}

beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-chronicle-')))
  await mkdir(projects(), { recursive: true })
  const log = createLogger('dev', () => {})
  deps = { host: nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' })), home, now: () => NOW, log, offsetMinutes: () => 0 }
  await seed(HERE, 'here')
})

afterEach(() => rm(home, { recursive: true, force: true }))

describe("the other realms with time, for one realm's chronicle", () => {
  it('names the readable realms with time this week, and not this one, a quiet one or a broken one', async () => {
    await seed(HERE, 'here', { unassignedMinutesByDay: { [TODAY]: 5 } })
    await seed('busy-111111', 'Busy', { unassignedMinutesByDay: { '2026-10-26': 30 } })
    await seed('lastweek-222222', 'Last week', { unassignedMinutesByDay: { '2026-10-25': 30 } })
    await seed('quiet-333333', 'Quiet')
    await writeFile(join(projects(), 'broken-444444.json'), '{ not a record')

    expect(data(await readChronicle(deps, HERE, null)).others).toEqual(['Busy'])
  })

  it('names none across all realms', async () => {
    await seed('busy-111111', 'Busy', { unassignedMinutesByDay: { [TODAY]: 30 } })

    expect(data(await readChronicle(deps, null, null)).others).toEqual([])
  })
})

describe('the records left out', () => {
  it("names a broken realm across all realms, and none for one realm's own chronicle", async () => {
    await writeFile(join(projects(), 'broken-444444.json'), '{ not a record')

    expect(data(await readChronicle(deps, null, null)).unreadable).toEqual([{ key: 'broken-444444', name: 'broken' }])
    expect(data(await readChronicle(deps, HERE, null)).unreadable).toEqual([])
  })
})
