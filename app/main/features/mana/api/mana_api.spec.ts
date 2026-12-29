import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { ProjectRecord } from '../../../../../types'
import { emptyRecord } from '../../../../../hooks/shared/records/data/datasources/record_source'
import type { ManaView, Reply } from '../../../../shared/engine_api'
import { createLogger } from '../../../core/logger'
import { MESSAGES } from '../../../core/messages'
import { nodeHost } from '../../../core/node_host'
import { makeTask } from '../../tasks/api/fixtures'
import type { TasksDeps } from '../../tasks/api/scope'
import { readMana } from './mana_api'
import * as mac from '../../../core/platform/mac'

const HERE = 'here-abc123'
const THERE = 'there-def456'
const NOW = Date.parse('2026-10-27T17:50:00Z')
const TODAY = '2026-10-27'

let home: string
let deps: TasksDeps

const projects = () => join(home, '.queue-tea/projects')
const seed = (key: string, name: string, over: Partial<ProjectRecord>) => writeFile(join(projects(), `${key}.json`), JSON.stringify({ ...emptyRecord(name, `/p/${name}`), ...over }))
const data = (answer: Reply<ManaView>): ManaView => {
  if (!answer.ok) throw new Error(`should succeed: ${answer.error.message}`)

  return answer.data
}

beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-mana-')))
  await mkdir(projects(), { recursive: true })
  await mkdir(join(home, '.queue-tea/sessions'), { recursive: true })
  await writeFile(
    join(home, '.queue-tea/sessions/s-1.json'),
    JSON.stringify({ id: 's-1', projectPath: '/p/there', recordFile: join(projects(), `${THERE}.json`), currentTaskId: null, isTurnRunning: false, cup: { mood: 'idle', line: '' }, allowance: { percent: 62, resetsAt: null }, options: {}, heartbeat: NOW - 60_000, startedAt: NOW - 600_000 }),
  )
  await seed(HERE, 'here', { tasks: [makeTask({ id: 'now', title: 'The boss', state: 'current', priority: 'urgent', minutesByDay: { [TODAY]: 20 } })], unassignedMinutesByDay: { [TODAY]: 10 } })
  await seed(THERE, 'there', { unassignedMinutesByDay: { [TODAY]: 30 } })
  const log = createLogger('dev', () => {})
  deps = { host: nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' })), home, now: () => NOW, log, offsetMinutes: () => 60, newId: () => 'q-1', terminal: async () => 'terminal', launcher: mac, copy: () => {} }
})

afterEach(() => rm(home, { recursive: true, force: true }))

describe('right now', () => {
  it('refuses a scope that is neither this realm nor all of them', async () => {
    expect(await readMana(deps, HERE, 'every')).toEqual({ ok: false, error: { message: MESSAGES.badValue } })
  })

  it("gives this realm's today and quest in hand, and the account's allowance", async () => {
    const view = data(await readMana(deps, HERE, 'realm'))

    expect(view.today).toEqual({ day: TODAY, onQuests: 20, elsewhere: 10 })
    expect(view.active).toMatchObject({ title: 'The boss', isBoss: true })
    expect(view.allowance).toMatchObject({ percent: 62 })
    expect(view.realmFailed).toBeNull()
  })

  it('adds up today across every realm for all of them, and keeps the quest in hand this realm\'s', async () => {
    const view = data(await readMana(deps, HERE, 'all'))

    expect(view.today).toEqual({ day: TODAY, onQuests: 20, elsewhere: 40 })
    expect(view.active).toMatchObject({ title: 'The boss' })
  })

  it("still gives the allowance when this realm can't be read, and says its parts are missing", async () => {
    await writeFile(join(projects(), `${HERE}.json`), '{ not a record')

    const one = data(await readMana(deps, HERE, 'realm'))
    expect(one).toMatchObject({ today: null, active: null, lines: null, realmFailed: MESSAGES.readManaRealm })
    expect(one.allowance).toMatchObject({ percent: 62 })

    const all = data(await readMana(deps, HERE, 'all'))
    expect(all).toMatchObject({ today: { day: TODAY, onQuests: 0, elsewhere: 30 }, active: null, realmFailed: MESSAGES.readManaRealm })
    expect(all.allowance).toMatchObject({ percent: 62 })
  })
})
