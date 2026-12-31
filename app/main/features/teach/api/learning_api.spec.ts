import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Host } from '../../../../../hooks/core/host/host'
import { emptyRecord } from '../../../../../hooks/shared/records/data/datasources/record_source'
import type { Task } from '../../../../../types'
import type { AcademyLearning } from '../../../../shared/academy'
import type { Reply } from '../../../../shared/engine_api'
import { createLogger } from '../../../core/logger'
import { nodeHost } from '../../../core/node_host'
import * as mac from '../../../core/platform/mac'
import { makeTask } from '../../tasks/api/fixtures'
import { openTeachStore } from '../data/teach_store'
import { evidenceOf } from '../domain/academy_file_fixtures'
import { REASON_WORDS, SAYS } from '../domain/academy_words'
import { learningApi, type LearningDeps } from './learning_api'

const KEY = 'queue-tea-a60ae6'
const OTHER = 'demo-abc123'
const DAY = 86_400_000
let home: string; let logged: string[]; let clock: number; let host: Host; let changed: number
let api: ReturnType<typeof learningApi>

const make = (change: Partial<LearningDeps> = {}) =>
  learningApi({ host, home, now: () => clock, log: createLogger('dev', line => logged.push(line)), offsetMinutes: () => 0, newId: () => 't-new', terminal: async () => 'terminal', launcher: mac, copy: () => {}, changed: () => void (changed += 1), ...change })
const data = <T>(answer: Reply<T>): T => { if (!answer.ok) throw new Error(answer.error.message); return answer.data }
const refused = <T>(answer: Reply<T>): string => { if (answer.ok) throw new Error('expected a refusal'); return answer.error.message }
const read = async (key = KEY): Promise<AcademyLearning> => data(await api.readAcademyLearning(key))
const file = (key = KEY) => join(home, '.queue-tea/teach', key, 'learning/learning.json')
const saved = async (key = KEY) => JSON.parse(await readFile(file(key), 'utf8'))
const disk = async () => {
  const names = (await readdir(home, { recursive: true, withFileTypes: true })).filter(f => f.isFile()).map(f => join(f.parentPath, f.name)).sort()
  return Object.fromEntries(await Promise.all(names.map(async n => [n, await readFile(n, 'utf8')] as const)))
}
const check = (isOk: boolean) => ({ command: 'npm test MARKER-COMMAND', isOk, isTest: true, at: '2026-12-29T10:00:00Z', summary: 'MARKER-SUMMARY' })
// A quest full of words, every one of which must stay out.
const done = (id: string, over: Partial<Task> = {}, ...checks: boolean[]): Task => ({
  ...makeTask({ id, title: `MARKER-TITLE ${id}` }), state: 'done', finished: new Date(clock).toISOString(), messages: ['MARKER-PROMPT'], description: 'MARKER-DESCRIPTION', criteria: ['MARKER-CRITERION'], branch: 'task/MARKER-BRANCH',
  checkpoint: { written: null, goal: 'MARKER-GOAL', acceptance: [], changes: ['MARKER-CHANGE'], decisions: ['MARKER-DECISION'], rejected: [], remaining: [], blockers: [], nextAction: 'MARKER-NEXT', seen: { at: '2026-12-29T10:00:00Z', files: ['MARKER-FILE.ts'], commands: checks.map(check), git: null } }, ...over,
})
let stamps = 0
const board = async (key: string, tasks: Task[]) => {
  const path = join(home, '.queue-tea/projects', `${key}.json`)
  await writeFile(path, JSON.stringify({ ...emptyRecord(key, join(home, key)), tasks }))
  // Two writes in one tick of the disk's clock would look like one.
  const { utimes } = await import('node:fs/promises')
  stamps += 1
  await utimes(path, new Date(1_800_000_000_000 + stamps * 1000), new Date(1_800_000_000_000 + stamps * 1000))
}

beforeEach(async () => {
  home = (await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-learning-')))).replaceAll('\\', '/')
  logged = []; changed = 0; clock = Date.parse('2026-12-29T10:00:00Z')
  await mkdir(join(home, '.queue-tea/projects'), { recursive: true })
  await board(KEY, []); await board(OTHER, [])
  host = nodeHost(createLogger('dev', line => logged.push(line)), async () => ({ exitCode: 0, stdout: '', stderr: '' }))
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('nothing here may call out') }))
  api = make()
})
afterEach(async () => {
  expect(fetch).not.toHaveBeenCalled()
  vi.unstubAllGlobals()
  await rm(home, { recursive: true, force: true, maxRetries: 5 })
})

describe('off, as it comes', () => {
  it('a finished quest and a whole day leave nothing behind', async () => {
    await board(KEY, [done('t-1', {}, false)])
    const before = await disk()
    expect(await read()).toEqual({ isOn: false, isPaused: false, isDamaged: false, sortedAt: null, kept: [], review: [], fine: 0, waiting: 0 })
    await api.look(); await api.tick(); clock += DAY; await api.tick()
    expect(await disk()).toEqual(before)
  })

  it('turned on in one realm, no other realm is looked at', async () => {
    data(await api.setAcademyLearning(KEY, 'on'))
    await board(KEY, [done('t-1', {}, true)]); await board(OTHER, [done('t-2', {}, true)])
    await api.look()
    expect((await read()).kept.map(k => k.quest)).toEqual(['t-1'])
    expect(await read(OTHER)).toMatchObject({ isOn: false, kept: [] })
    expect(await host.exists(`${home}/.queue-tea/teach/${OTHER}`)).toBe(false)
  })
})

describe('what is kept', () => {
  it('ten facts, none of the words, and one file', async () => {
    const before = await disk()
    data(await api.setAcademyLearning(KEY, 'on'))
    await board(KEY, [done('t-1', { helpers: { on: ['tea-dd'], ran: ['tea-dd'], reminded: false }, minutesByDay: { '2026-12-29': 42 } }, true, false, true)])
    await api.look()
    await api.tick()
    const after = await disk()
    expect(Object.keys(after).filter(name => !(name in before))).toEqual([join(file())])
    expect(after[join(file())]).not.toContain('MARKER')
    expect((await saved()).outcomes).toEqual([{ quest: 't-1', finished: '2026-12-29T10:00:00.000Z', result: 'checks-passed', passed: 2, failed: 1, helpers: ['tea-dd'], helperFailures: 0, leftUndone: 0, isHarder: false, minutes: 42, state: 'sorted', reason: null }])
    // Its title comes from the board as it is now, for the screen only.
    expect((await read()).kept).toEqual([{ quest: 't-1', title: 'MARKER-TITLE t-1', finished: '2026-12-29T10:00:00.000Z', says: '2 checks passed, 1 failed · tea-dd helped · 42 min' }])
    expect(logged.join('')).not.toContain('MARKER')
  })

  it('told of the same quest again and again, it counts once and writes once', async () => {
    data(await api.setAcademyLearning(KEY, 'on'))
    const tasks = [done('t-1', {}, true)]
    await board(KEY, tasks); await api.look()
    const first = await disk()
    changed = 0
    for (let n = 0; n < 5; n += 1) { await board(KEY, tasks); await api.look() }
    await Promise.all([api.look(), api.look(), make().look()])
    expect((await disk())[join(file())]).toBe(first[join(file())])
    expect(changed).toBe(0)
  })

  it('an unread board, a busy lock or a full disk is logged without a quest’s words, and never thrown', async () => {
    data(await api.setAcademyLearning(KEY, 'on'))
    await board(KEY, [done('t-1', {}, true)])
    const full = make({ host: { ...host, write: async (path, text) => { if (path.includes('learning.json')) throw Object.assign(new Error('ENOSPC'), { code: 'ENOSPC' }); await host.write(path, text) } } })
    await full.look()
    expect((await saved()).outcomes).toEqual([])
    expect(logged.join('')).toContain('ENOSPC')
    expect(logged.join('')).not.toContain('MARKER')
    // It wasn't saved, so the next look tries again.
    await full.look()
    await api.look()
    expect((await saved()).outcomes).toHaveLength(1)
    await writeFile(join(home, '.queue-tea/projects', `${KEY}.json`), 'MARKER {')
    await make().look()
    expect((await saved()).outcomes).toHaveLength(1)
  })
})

it('reads a board only when it changed and its realm is on, and looks again when saving failed', async () => {
  let reads = 0
  let isFull = false
  const mine = make({ host: { ...host, read: async path => { if (path.includes('/projects/')) reads += 1; return host.read(path) }, write: async (path, text) => { if (isFull) throw Object.assign(new Error('ENOSPC'), { code: 'ENOSPC' }); await host.write(path, text) } } })
  data(await api.setAcademyLearning(KEY, 'on'))
  await board(KEY, [done('t-1', {}, true)])
  isFull = true
  await mine.look()
  expect((await saved()).outcomes).toEqual([])
  isFull = false
  await mine.look()
  expect((await saved()).outcomes).toHaveLength(1)
  reads = 0
  await mine.look(); await mine.look()
  expect(reads).toBe(0)
  data(await api.setAcademyLearning(KEY, 'off'))
  await board(KEY, [done('t-1', {}, true), done('t-2', {}, true)])
  await mine.look()
  expect(reads).toBe(0)
})

describe('the daily sorting', () => {
  it('puts what is worth a look in the list once a day, with the reason, and approves nothing', async () => {
    data(await api.setAcademyLearning(KEY, 'on'))
    await board(KEY, [done('t-1', {}, true, false), done('t-2', {}, true), done('t-3', { difficulty: { expected: 'light', actual: 'hard' } })])
    await api.look()
    expect(await read()).toMatchObject({ waiting: 3, review: [], sortedAt: null })
    await api.tick()
    const one = await read()
    expect(one).toMatchObject({ waiting: 0, fine: 1, sortedAt: '2026-12-29T10:00:00.000Z' })
    expect(one.review.map(r => [r.quest, r.reason])).toEqual([['t-1', REASON_WORDS['checks-failed']], ['t-3', REASON_WORDS.harder]])
    // The same day again: nothing, though there is something new.
    await board(KEY, [done('t-1', {}, true, false), done('t-2', {}, true), done('t-3', { difficulty: { expected: 'light', actual: 'hard' } }), done('t-4', {}, false)])
    await api.look(); clock += 3_600_000; await api.tick()
    expect(await read()).toMatchObject({ waiting: 1 })
    clock += DAY; await api.tick()
    expect((await read()).review.map(r => r.quest)).toEqual(['t-1', 't-3', 't-4'])
    // Only its own file: no evidence, no lesson, no approval.
    expect((await readdir(join(home, '.queue-tea/teach', KEY)))).toEqual(['learning'])
  })

  it('one set aside or taken in as evidence leaves the list, and its facts stay until they are deleted', async () => {
    data(await api.setAcademyLearning(KEY, 'on'))
    await board(KEY, [done('t-1', {}, false), done('t-2', {}, false)])
    await api.look(); await api.tick()
    expect(data(await api.setAsideAcademyOutcome(KEY, 't-1')).review.map(r => r.quest)).toEqual(['t-2'])
    const evidence = evidenceOf('It was a quest.', KEY)
    const { seal } = await import('../../../../../hooks/features/teach/domain/services/parse')
    const { hash: _, ...rest } = evidence
    const own = seal<'evidence'>({ ...rest, source: 'quest:t-2' })
    if (!own.ok) throw new Error('fixture')
    expect((await openTeachStore({ host, home, now: () => clock, log: createLogger('dev', () => {}) }, KEY).evidence.add(own.value)).ok).toBe(true)
    expect(await read()).toMatchObject({ review: [], kept: [{ quest: 't-1' }, { quest: 't-2' }] })
  })

  it('paused, it waits while quests are still kept; resumed, it sorts', async () => {
    data(await api.setAcademyLearning(KEY, 'on'))
    expect(data(await api.setAcademyLearning(KEY, 'pause')).isPaused).toBe(true)
    await board(KEY, [done('t-1', {}, false)])
    await api.look()
    const breathe = vi.fn(async () => {})
    await make({ breathe }).tick()
    expect(breathe).not.toHaveBeenCalled()
    expect(await read()).toMatchObject({ waiting: 1, review: [] })
    data(await api.setAcademyLearning(KEY, 'resume'))
    await api.tick()
    expect(await read()).toMatchObject({ waiting: 0, review: [{ quest: 't-1' }] })
  })

  it('stops after a minute, keeps what it had sorted, and does the rest the next day', async () => {
    data(await api.setAcademyLearning(KEY, 'on'))
    await board(KEY, ['a', 'b', 'c', 'd'].map(id => done(`t-${id}`, {}, false)))
    await api.look()
    const slow = make({ breathe: async () => void (clock += 25_000) })
    await slow.tick()
    expect((await saved()).outcomes.map((o: { state: string }) => o.state)).toEqual(['sorted', 'sorted', 'new', 'new'])
    await slow.tick()
    expect((await saved()).outcomes.filter((o: { state: string }) => o.state === 'new')).toHaveLength(2)
    clock += DAY; await api.tick()
    expect((await saved()).outcomes.every((o: { state: string }) => o.state === 'sorted')).toBe(true)
  })
})

describe('turning it off', () => {
  it('halfway through the sorting, nothing of it is kept, and nothing runs again', async () => {
    data(await api.setAcademyLearning(KEY, 'on'))
    await board(KEY, [done('t-1', {}, false), done('t-2', {}, false), done('t-3', {}, false)])
    await api.look()
    let breaths = 0
    let off: Promise<unknown> = Promise.resolve()
    const mine = make({ breathe: async () => { breaths += 1; if (breaths === 1) { off = mine.setAcademyLearning(KEY, 'off'); await new Promise(go => setTimeout(go, 50)) } } })
    await mine.tick(); await off
    // It stopped at the first quest instead of going through the rest.
    expect(breaths).toBe(1)
    const after = await saved()
    expect(after).toMatchObject({ isOn: false, sortedOn: null })
    expect(after.outcomes.map((o: { state: string }) => o.state)).toEqual(['new', 'new', 'new'])
    await board(KEY, [done('t-1', {}, false), done('t-9', {}, false)])
    clock += DAY; await mine.look(); await mine.tick()
    expect(await saved()).toEqual(after)
  })

  it('while a finished quest is being read, that quest is not kept', async () => {
    data(await api.setAcademyLearning(KEY, 'on'))
    await board(KEY, [done('t-1', {}, false)])
    let off: Promise<unknown> | null = null
    const slow = make({ host: { ...host, read: async path => { const text = await host.read(path); if (path.includes('/projects/') && off === null) { off = api.setAcademyLearning(KEY, 'off'); await off } return text } } })
    await slow.look()
    expect(await saved()).toMatchObject({ isOn: false, outcomes: [] })
  })

  it('in another window counts here too, even halfway', async () => {
    data(await api.setAcademyLearning(KEY, 'on'))
    await board(KEY, [done('t-1', {}, false), done('t-2', {}, false)])
    await api.look()
    const mine = make({ breathe: async () => void data(await api.setAcademyLearning(KEY, 'off')) })
    await mine.tick()
    expect(await saved()).toMatchObject({ isOn: false, sortedOn: null, outcomes: [{ state: 'new' }, { state: 'new' }] })
  })

  it('keeps what was saved until it is deleted, one or all, and deleted ones stay gone', async () => {
    data(await api.setAcademyLearning(KEY, 'on'))
    await board(KEY, [done('t-1', {}, false), done('t-2', {}, true)])
    await api.look()
    expect(data(await api.deleteAcademyOutcomes(KEY, 't-1')).kept.map(k => k.quest)).toEqual(['t-2'])
    await board(KEY, [done('t-1', {}, false), done('t-2', {}, true)])
    await api.look()
    expect((await read()).kept.map(k => k.quest)).toEqual(['t-2'])
    expect(data(await api.setAcademyLearning(KEY, 'off')).kept).toHaveLength(1)
    expect(data(await api.deleteAcademyOutcomes(KEY, null)).kept).toEqual([])
    expect(await readFile(file(), 'utf8')).not.toContain('t-')
  })

  it('old facts go when the screen is read, though it is off', async () => {
    data(await api.setAcademyLearning(KEY, 'on'))
    await board(KEY, [done('t-1', {}, true)])
    await api.look()
    data(await api.setAcademyLearning(KEY, 'off'))
    clock += 91 * DAY
    expect((await read()).kept).toEqual([])
    expect((await saved()).outcomes).toEqual([])
  })
})

it('old facts go by themselves, whether it is on, paused or off, with nobody looking', async () => {
  for (const to of ['on', 'pause', 'off']) {
    data(await api.setAcademyLearning(KEY, 'on'))
    await board(KEY, [done(`t-${to}`, {}, true)])
    await api.look(); await api.tick()
    data(await api.setAcademyLearning(KEY, to))
    clock += 89 * DAY; await api.tick()
    expect((await saved()).outcomes).toHaveLength(1)
    clock += 2 * DAY; await api.tick()
    expect((await saved()).outcomes).toEqual([])
    data(await api.setAcademyLearning(KEY, 'off'))
  }
})

it('a damaged file is off, says so, is left alone, and is replaced when it is turned on again', async () => {
  data(await api.setAcademyLearning(KEY, 'on'))
  const right = await saved()
  await board(KEY, [done('t-1', {}, true)])
  // One that isn't JSON, and one that is but holds more than it may.
  for (const text of ['{"isOn": true, "MARKER', JSON.stringify({ ...right, prompt: 'MARKER' })]) {
    await writeFile(file(), text)
    await make().look(); await api.tick()
    expect(await read()).toMatchObject({ isOn: false, isDamaged: true, kept: [] })
    expect(await readFile(file(), 'utf8')).toBe(text)
  }
  expect(logged.join('')).not.toContain('MARKER')
  expect(data(await api.setAcademyLearning(KEY, 'on'))).toMatchObject({ isOn: true, isDamaged: false })
})

it('refuses a realm it doesn’t know and values that make no sense', async () => {
  for (const key of ['../x', 'gone-abc123', 7, null]) expect((await api.setAcademyLearning(key, 'on')).ok).toBe(false)
  for (const to of ['approve', '', null, {}]) expect(refused(await api.setAcademyLearning(KEY, to))).toBe(SAYS.badValue)
  for (const quest of [undefined, 7, '../x', 'a b']) {
    expect(refused(await api.deleteAcademyOutcomes(KEY, quest))).toBe(SAYS.badValue)
    expect(refused(await api.setAsideAcademyOutcome(KEY, quest))).toBe(SAYS.badValue)
  }
  expect(await host.exists(`${home}/.queue-tea/teach`)).toBe(false)
})
