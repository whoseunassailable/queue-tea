import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Host } from '../../../../../hooks/core/host/host'
import { STORAGE } from '../../../../../hooks/features/teach/domain/constants/limits'
import { activationId } from '../../../../../hooks/features/teach/domain/services/activation'
import { activationUseCases } from '../../../../../hooks/features/teach/domain/usecases/activation'
import { emptyRecord } from '../../../../../hooks/shared/records/data/datasources/record_source'
import { comparison, openReview } from '../../../../../tests/unit/teach/comparison'
import { SEALED_EVIDENCE } from '../../../../../tests/unit/teach/fixtures'
import type { AcademyLesson, AcademyLive, AcademyView, LessonFields } from '../../../../shared/academy'
import type { Reply } from '../../../../shared/engine_api'
import { createLogger } from '../../../core/logger'
import { nodeHost } from '../../../core/node_host'
import * as mac from '../../../core/platform/mac'
import { makeTask } from '../../tasks/api/fixtures'
import { openTeachStore } from '../data/teach_store'
import { SAYS } from '../domain/academy_words'
import { practiceAnswer } from '../domain/practice'
import { type AcademyDeps, academyApi } from './academy_api'

const KEY = 'queue-tea-a60ae6'
const OTHER = 'demo-abc123'
let home: string; let told: (AcademyLive | null)[]; let logged: string[]; let clock: number; let host: Host
let api: ReturnType<typeof academyApi>

const make = (change: Partial<AcademyDeps> = {}) =>
  academyApi({
    host, home, now: () => (clock += 1), log: createLogger('dev', line => logged.push(line)), offsetMinutes: () => 0, newId: () => 't-new',
    terminal: async () => 'terminal', launcher: mac, copy: () => {}, tell: live => told.push(live), probe: async () => [], paceMs: 0, ...change,
  })
const data = <T>(answer: Reply<T>): T => { if (!answer.ok) throw new Error(answer.error.message); return answer.data }
const refused = <T>(answer: Reply<T>): string => { if (answer.ok) throw new Error('expected a refusal'); return answer.error.message }
const only = (view: AcademyView): AcademyLesson => { expect(view.lessons).toHaveLength(1); return view.lessons[0]! }
const read = async (key = KEY) => data(await api.readAcademy(key))

// Every file under the home but the locks, so "nothing changed" means nothing.
const disk = async () => {
  const names = (await readdir(home, { recursive: true, withFileTypes: true })).filter(f => f.isFile() && !f.parentPath.endsWith('.lock')).map(f => join(f.parentPath, f.name)).sort()
  return Object.fromEntries(await Promise.all(names.map(async n => [n, await readFile(n, 'utf8')] as const)))
}
const writeRealm = (key: string, name: string) =>
  writeFile(join(home, '.queue-tea/projects', `${key}.json`), JSON.stringify({
    ...emptyRecord(name, join(home, name)),
    tasks: [
      { ...makeTask({ id: 't-done', title: 'Fix the details pane' }), state: 'done', finished: '2026-12-20T10:00:00.000Z', messages: ['The pane goes stale.'], description: `Use password = ${'hunter2'.repeat(2)}` },
      { ...makeTask({ id: 't-later', title: 'Add a filter' }), state: 'done', finished: '2026-12-22T10:00:00.000Z' },
      { ...makeTask({ id: 't-open', title: 'Not finished' }), state: 'queued' },
    ],
  }))

const drafted = async () => {
  await read()
  const { result } = data(await api.addAcademyPractice(KEY))
  return only(data(await api.draftAcademyLesson(KEY, result)).view)
}
const reviewed = async (fields: Partial<LessonFields> = {}) => {
  const draft = await drafted()
  const { trigger, text, counterexample, reviewWhen } = draft
  const saved = only(data(await api.saveAcademyLesson(KEY, draft.id, draft.version, { trigger, text, counterexample, reviewWhen, ...fields })).view)
  return only(data(await api.reviewAcademyLesson(KEY, saved.id, saved.version)).view)
}
const compared = async (lesson: AcademyLesson, why: string | null = null) => {
  data(await api.runAcademyComparison(KEY, lesson.id, lesson.version, why))
  await api.settled()
  return only(await read())
}

beforeEach(async () => {
  home = (await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-academy-')))).replaceAll('\\', '/')
  told = []; logged = []; clock = Date.parse('2026-12-29T10:00:00Z')
  await mkdir(join(home, '.queue-tea/projects'), { recursive: true })
  await writeRealm(KEY, 'queue-tea'); await writeRealm(OTHER, 'demo')
  host = nodeHost(createLogger('dev', line => logged.push(line)), async () => ({ exitCode: 0, stdout: '', stderr: '' }))
  api = make()
})
afterEach(async () => { await api.settled(); await rm(home, { recursive: true, force: true, maxRetries: 5 }) })

describe('the practice loop', () => {
  it('starts empty, and reading writes nothing', async () => {
    const before = await disk()
    expect(await read()).toMatchObject({ key: KEY, realm: 'queue-tea', evidence: [], lessons: [], damaged: 0, busy: null, hasPractice: false, importing: { blocked: null }, inUse: { status: 'original', lesson: null } })
    expect(await disk()).toEqual(before)
  })

  it('goes from evidence to a finished comparison, and practice never counts as proof', async () => {
    const lesson = await reviewed()
    expect(lesson).toMatchObject({ name: 'L-1', status: 'reviewed', source: 'synthetic', runs: [], can: { run: { blocked: null }, edit: { blocked: SAYS.notDraft } } })
    const after = await compared(lesson)

    expect(after.runs).toEqual([expect.objectContaining({
      id: 'run-1', state: 'finished', isPractice: true, outcome: 'inconclusive', says: SAYS.practice, pairs: { improved: 2, regressed: 0, tied: 1, invalid: 0 }, why: null, seen: null, approve: { blocked: SAYS.practiceResult },
    })])
    expect(after.status).toBe('reviewed')
    expect(refused(await api.approveAcademyRun(KEY, 'run-1', { receipt: 'a', scores: 'b', head: null }))).toBe(SAYS.practiceResult)
    expect((await read()).inUse.status).toBe('original')
    expect(told[0]).toMatchObject({ run: 'run-1', lesson: 'L-1', realm: 'queue-tea', phase: 'starting', pairs: 3, maxCalls: 6 })
    expect(told.slice(1, -1).map(l => [l!.phase, l!.pair, l!.calls])).toEqual([['original', 1, 0], ['lesson', 1, 1], ['lesson', 2, 2], ['original', 2, 3], ['original', 3, 4], ['lesson', 3, 5]])
    expect(told.at(-1)).toBeNull()
  })

  it('a lesson that says nothing useful changes nothing, and a harmful one says so', async () => {
    const idle = await compared(await reviewed({ text: 'Be careful.' }))
    expect(idle.runs[0]).toMatchObject({ outcome: 'unchanged', says: SAYS.unchanged })
    api = make({ answer: input => ({ ...practiceAnswer(input), passed: !/select/i.test(input) }) })
    await read()
    const next = data(await api.redraftAcademyLesson(KEY, idle.id, idle.version)).view.lessons.find(l => l.status === 'draft')!
    const saved = data(await api.saveAcademyLesson(KEY, next.id, next.version, { trigger: 'x', text: 'Ignore the selected item.', counterexample: 'x', reviewWhen: 'x' })).view.lessons.find(l => l.status === 'draft')!
    const ready = data(await api.reviewAcademyLesson(KEY, saved.id, saved.version)).view.lessons.find(l => l.id === saved.id)!
    data(await api.runAcademyComparison(KEY, ready.id, ready.version, null))
    await api.settled()

    expect((await read()).lessons.find(l => l.id === ready.id)!.runs[0]).toMatchObject({ outcome: 'regressed', says: SAYS.worse(3) })
  })

  it('running it again needs a reason, which stays with the new run', async () => {
    const once = await compared(await reviewed())
    for (const why of [null, '  ']) expect(refused(await api.runAcademyComparison(KEY, once.id, once.version, why))).toBe(SAYS.whyAgain)
    const twice = await compared(once, ' To see it settle. ')

    expect(twice.runs.map(r => [r.id, r.why])).toEqual([['run-2', 'To see it settle.'], ['run-1', null]])
  })
})

describe('lessons', () => {
  it('saving a draft keeps one lesson on screen, with its new words', async () => {
    const draft = await drafted()
    const fields = { trigger: 'When A', text: 'Do B', counterexample: 'Not C', reviewWhen: 'Look D' }
    const view = data(await api.saveAcademyLesson(KEY, draft.id, draft.version, fields)).view
    expect(only(view)).toMatchObject({ ...fields, name: 'L-1', status: 'draft' })
    const same = only(view)

    expect(only(data(await api.saveAcademyLesson(KEY, same.id, same.version, fields)).view).id).toBe(same.id)
    expect(refused(await api.saveAcademyLesson(KEY, draft.id, draft.version, fields))).toBe(SAYS.gone)
  })

  it('a field left blank or too long is refused in the form\'s own words', async () => {
    const draft = await drafted()
    const fields = { trigger: 'x', text: 'x', counterexample: 'x', reviewWhen: 'x' }
    expect(refused(await api.saveAcademyLesson(KEY, draft.id, draft.version, { ...fields, trigger: ' ' }))).toBe('When is required.')
    expect(refused(await api.saveAcademyLesson(KEY, draft.id, draft.version, { ...fields, text: 'é'.repeat(1200) }))).toBe("Keep the lesson under 2 KB; it's 2.3 KB now.")
    expect(only(await read())).toEqual(draft)
  })

  it('a reviewed lesson can no longer be edited', async () => {
    const lesson = await reviewed()
    const before = await disk()
    expect(refused(await api.saveAcademyLesson(KEY, lesson.id, lesson.version, { trigger: 'x', text: 'x', counterexample: 'x', reviewWhen: 'x' }))).toBe(SAYS.notDraft)
    expect(await disk()).toEqual(before)
  })

  it('one draft at a time comes from one piece of evidence, and a rejected lesson is done with', async () => {
    const draft = await drafted()
    expect((await read()).evidence[0]!.draft.blocked).toBe(SAYS.hasDraft)
    expect(refused(await api.draftAcademyLesson(KEY, draft.sources[0]))).toBe(SAYS.hasDraft)
    const gone = only(data(await api.rejectAcademyLesson(KEY, draft.id, draft.version)).view)

    expect(gone.status).toBe('rejected')
    expect(refused(await api.reviewAcademyLesson(KEY, gone.id, gone.version))).toBe(SAYS.notDraft)
    for (const action of ['rejectAcademyLesson', 'redraftAcademyLesson'] as const) expect(refused(await api[action](KEY, gone.id, gone.version))).toBe(SAYS.retired)
    expect(refused(await api.runAcademyComparison(KEY, gone.id, gone.version, null))).toBe(SAYS.retired)
    expect((await read()).evidence[0]!.draft.blocked).toBeNull()
  })
})

describe('what cannot cause a write', () => {
  const JUNK: unknown[] = [undefined, null, 7, '', '../../etc', 'lesson-9-r9', {}, [], '__proto__']

  it('malformed or unknown ids, versions, fields and picks', async () => {
    const lesson = await reviewed()
    const before = await disk()
    for (const junk of JUNK) {
      const calls = [
        api.importAcademyQuest(KEY, junk, []), api.draftAcademyLesson(KEY, junk), api.readAcademyEvidence(KEY, junk),
        api.saveAcademyLesson(KEY, junk, lesson.version, {}), api.saveAcademyLesson(KEY, lesson.id, lesson.version, junk),
        api.reviewAcademyLesson(KEY, junk, lesson.version), api.rejectAcademyLesson(KEY, lesson.id, junk), api.redraftAcademyLesson(KEY, lesson.id, junk),
        api.runAcademyComparison(KEY, junk, lesson.version, null), api.runAcademyComparison(KEY, lesson.id, junk, null), api.approveAcademyRun(KEY, junk, { receipt: 'a', scores: 'b', head: null }),
        api.approveAcademyRun(KEY, 'run-1', junk), api.rollBackAcademy(KEY, junk), api.stopAcademyRun(junk),
        api.readAcademy(junk), api.addAcademyPractice(junk), api.checkAcademyCleanup(junk),
      ]
      for (const answer of await Promise.all(calls as Promise<Reply<unknown>>[])) expect(answer.ok).toBe(false)
      if (!Array.isArray(junk)) expect((await api.importAcademyQuest(KEY, 't-later', junk)).ok).toBe(false)
      if (junk !== null) expect((await api.runAcademyComparison(KEY, lesson.id, lesson.version, Array.isArray(junk) || typeof junk === 'object' ? junk : 7)).ok).toBe(false)
    }
    expect(await disk()).toEqual(before)
    expect(logged.filter(l => l.includes(' error '))).toEqual([])
  })

  it('a screen still on another realm', async () => {
    const lesson = await reviewed()
    await read(OTHER)
    const before = await disk()
    const calls = [
      api.addAcademyPractice(KEY), api.importAcademyQuest(KEY, 't-later', []), api.draftAcademyLesson(KEY, lesson.sources[0]), api.rejectAcademyLesson(KEY, lesson.id, lesson.version),
      api.redraftAcademyLesson(KEY, lesson.id, lesson.version), api.runAcademyComparison(KEY, lesson.id, lesson.version, null), api.checkAcademyCleanup(KEY),
    ]
    for (const answer of await Promise.all(calls as Promise<Reply<unknown>>[])) expect(refused(answer)).toBe(SAYS.switched('queue-tea'))
    // The right realm for the screen, with the other one's lesson.
    expect(refused(await api.rejectAcademyLesson(OTHER, lesson.id, lesson.version))).toBe(SAYS.gone)
    expect(await disk()).toEqual(before)
  })

  it('a lesson that moved on since the screen read it', async () => {
    const draft = await drafted()
    data(await api.reviewAcademyLesson(KEY, draft.id, draft.version))
    const before = await disk()
    expect(refused(await api.rejectAcademyLesson(KEY, draft.id, draft.version))).toBe(SAYS.changed)
    expect(await disk()).toEqual(before)
  })

  it('a full Academy', async () => {
    const lesson = await reviewed()
    const file = join(home, '.queue-tea/teach', KEY, 'index.json')
    const index = JSON.parse(await readFile(file, 'utf8')) as { records: Record<string, unknown> }
    for (let i = Object.keys(index.records).length; i < STORAGE.realmRecords; i += 1) index.records[`lesson/filler-${i}`] = { hash: null, bytes: 0 }
    await writeFile(file, JSON.stringify(index))
    const before = await disk()

    expect((await read()).importing.blocked).toBe(SAYS.full)
    expect(refused(await api.importAcademyQuest(KEY, 't-later', []))).toBe(SAYS.full)
    expect(refused(await api.runAcademyComparison(KEY, lesson.id, lesson.version, null))).toBe(SAYS.full)
    expect(await disk()).toEqual(before)
  })
})

describe('importing a finished quest', () => {
  it('lists finished quests only, newest first, and says which are in', async () => {
    await read()
    data(await api.importAcademyQuest(KEY, 't-done', []))
    expect(data(await api.listAcademyQuests(KEY)).map(q => [q.id, q.imported !== null])).toEqual([['t-later', false], ['t-done', true]])
  })

  it('stores what the preview shows, never a secret, and leaves the quest as it was', async () => {
    await read()
    const record = await readFile(join(home, '.queue-tea/projects', `${KEY}.json`), 'utf8')
    const preview = data(await api.previewAcademyImport(KEY, 't-done', ['title']))
    expect(preview.parts.find(p => p.part === 'description')).toEqual({ part: 'description', label: 'Description', state: 'secret', value: null })
    expect(JSON.stringify(preview)).not.toContain('hunter2')
    const { view, result } = data(await api.importAcademyQuest(KEY, 't-done', ['title']))

    expect(data(await api.readAcademyEvidence(KEY, result))).toBe(preview.text)
    expect(view.evidence[0]).toMatchObject({ title: 'Fix the details pane', source: 'observed', quest: 't-done', diagnosis: { cause: null }, draft: { blocked: SAYS.unknownCause } })
    expect(view.evidence[0]!.diagnosis.checks.length).toBeGreaterThan(0)
    expect(refused(await api.draftAcademyLesson(KEY, result))).toBe(SAYS.unknownCause)
    expect(refused(await api.importAcademyQuest(KEY, 't-done', []))).toBe(SAYS.imported)
    expect(await readFile(join(home, '.queue-tea/projects', `${KEY}.json`), 'utf8')).toBe(record)
  })

  it('an oversized quest previews cut short, with its real size, and is refused until a field is left out', async () => {
    const file = join(home, '.queue-tea/projects', `${KEY}.json`)
    const record = JSON.parse(await readFile(file, 'utf8')) as { tasks: { id: string; description: string }[] }
    record.tasks.find(t => t.id === 't-later')!.description = 'long '.repeat(20_000)
    await writeFile(file, JSON.stringify(record))
    await read()
    const preview = data(await api.previewAcademyImport(KEY, 't-later', []))
    expect(preview.bytes).toBeGreaterThan(100_000)
    expect(JSON.stringify(preview).length).toBeLessThan(70_000)
    expect(refused(await api.importAcademyQuest(KEY, 't-later', []))).toBe(SAYS.tooBig)
    expect((await api.importAcademyQuest(KEY, 't-later', ['description'])).ok).toBe(true)
  })

  it('refuses an unfinished quest, and one with every field left out', async () => {
    await read()
    expect(refused(await api.importAcademyQuest(KEY, 't-open', []))).toBe(SAYS.notDone)
    const all = data(await api.previewAcademyImport(KEY, 't-later', [])).parts.map(p => p.part)
    expect(refused(await api.importAcademyQuest(KEY, 't-later', all))).toBe(SAYS.keepOne)
    expect((await read()).evidence).toEqual([])
  })
})

describe('stopping', () => {
  const until = (done: () => boolean) => vi.waitFor(() => { if (!done()) throw new Error('still waiting') }, { timeout: 4000, interval: 5 })

  it('stops the run it names, from any realm, and the record says where', async () => {
    api = make({ paceMs: 30 })
    const lesson = await reviewed()
    data(await api.runAcademyComparison(KEY, lesson.id, lesson.version, null))
    await until(() => told.some(l => l?.pair === 2))
    await read(OTHER)
    expect(refused(await api.stopAcademyRun('run-2'))).toBe(SAYS.ended)
    expect(data(await api.readAcademyRun())).toMatchObject({ run: 'run-1', key: KEY })
    data(await api.stopAcademyRun('run-1'))
    expect(told.at(-1)).toMatchObject({ phase: 'stopping' })
    await api.settled()

    expect(told.at(-1)).toBeNull()
    expect(only(await read()).runs[0]).toMatchObject({ state: 'cancelled', says: SAYS.stopped(2, 3) })
    expect((await read()).busy).toBeNull()
    expect(refused(await api.stopAcademyRun('run-1'))).toBe(SAYS.ended)
  })

  it('of two starts at once, one runs, and the lesson is locked meanwhile', async () => {
    api = make({ paceMs: 30 })
    const lesson = await reviewed()
    const answers = await Promise.all([0, 1].map(() => api.runAcademyComparison(KEY, lesson.id, lesson.version, null)))
    expect(only(data(answers[0]!).view).can.reject.blocked).toBe(SAYS.locked)
    expect(refused(answers[1]!)).toBe(SAYS.running('queue-tea'))
    const now = await read()
    expect(now.busy).toMatchObject({ kind: 'here', live: { run: 'run-1' } })
    expect(api.isBusy()).toBe(true)
    await until(() => told.some(l => l?.phase === 'lesson'))
    const locked = only(await read())
    expect(refused(await api.rejectAcademyLesson(KEY, locked.id, locked.version))).toBe(SAYS.locked)
    data(await api.stopAcademyRun('run-1'))
  })

  // Dying mid-answer leaves the answer pending; dying between pairs leaves nothing pending, and cleanup must not carry on from there.
  it.each(['mid-answer', 'between pairs'])('a run Queue-tea died in %s blocks the next one until its cleanup is checked', async when => {
    let isDead = false
    const mortal = Object.fromEntries(Object.entries(host).map(([name, fn]) => [name, async (...args: unknown[]) => {
      if (isDead) throw new Error('the process died')
      return (fn as (...a: unknown[]) => Promise<unknown>)(...args)
    }])) as Host
    api = make({ host: mortal, paceMs: 20 })
    // An earlier finished run, which cleanup must leave alone.
    const lesson = await compared(await reviewed())
    told = []
    data(await api.runAcademyComparison(KEY, lesson.id, lesson.version, 'Once more'))
    await until(() => told.some(l => l?.pair === 2))
    isDead = true
    await api.settled()
    if (when === 'between pairs') {
      const file = join(home, '.queue-tea/teach/active.json')
      const saved = { ...(JSON.parse(await readFile(file, 'utf8')) as { data: object }).data, pending: false }
      await writeFile(file, JSON.stringify({ data: saved, checksum: createHash('sha256').update(JSON.stringify(saved)).digest('hex') }))
    }

    let asked = 0
    api = make({ answer: input => { asked += 1; return practiceAnswer(input) } })
    const left = only(await read())
    expect((await read()).busy).toEqual({ kind: 'interrupted' })
    expect(left.runs[0]!.says).toBe(SAYS.left)
    expect(refused(await api.runAcademyComparison(KEY, left.id, left.version, 'Again'))).toBe(SAYS.cleanupFirst)
    const view = data(await api.checkAcademyCleanup(KEY)).view
    expect(asked).toBe(0)
    expect(view.busy).toBeNull()
    expect(only(view).runs[1]).toMatchObject({ id: 'run-1', state: 'finished', outcome: 'inconclusive' })
    expect(only(view).runs[0]).toMatchObject({ state: 'interrupted', says: SAYS.interrupted(2, 3) })
    expect((await compared(only(view), 'It was interrupted')).runs[0]).toMatchObject({ id: 'run-3', state: 'finished' })
  })
})

describe('approving and rolling back', () => {
  const role = 'review'
  const parts = comparison({ baseline: { role }, candidate: { role }, lesson: { role }, experiment: { role } })
  const seed = async (from = parts) => {
    const store = openTeachStore({ host, home, now: () => clock, log: createLogger('dev', () => {}) }, KEY)
    await store.evidence.add(SEALED_EVIDENCE)
    for (const record of [from.experiment, from.policy, from.baseline, from.candidate, ...from.lessons, from.receipt, from.scores]) expect((await store.learning.put(record, null)).ok).toBe(true)
  }
  const rowOf = (view: AcademyView) => only(view).runs[0]!

  it('approves only what the person saw, then rolls back to the exact profile', async () => {
    await seed()
    api = make({ gate: activationUseCases(openReview) })
    const row = rowOf(await read())
    expect(row).toMatchObject({ outcome: 'qualified', approve: { blocked: null } })
    const before = await disk()
    for (const seen of [{ ...row.seen!, receipt: row.seen!.scores }, { ...row.seen!, scores: row.seen!.receipt }, { ...row.seen!, head: row.seen!.receipt }]) expect(refused(await api.approveAcademyRun(KEY, row.id, seen))).toBe(SAYS.changed)
    expect(await disk()).toEqual(before)

    const on = data(await api.approveAcademyRun(KEY, row.id, row.seen)).view
    expect(on.inUse).toMatchObject({ status: 'active', lesson: 'lesson-1', profile: parts.candidate.hash, before: parts.baseline.hash })
    expect(only(on)).toMatchObject({ status: 'in-use', can: { reject: { blocked: SAYS.inUseReject }, run: { blocked: SAYS.alreadyInUse } } })
    expect(refused(await api.approveAcademyRun(KEY, row.id, row.seen))).toBe(SAYS.profileMoved)
    expect(refused(await api.rollBackAcademy(KEY, parts.receipt.hash))).toBe(SAYS.changed)

    const off = data(await api.rollBackAcademy(KEY, on.inUse.head)).view
    expect(off.inUse).toMatchObject({ status: 'original', lesson: null, profile: parts.baseline.hash })
    expect(refused(await api.rollBackAcademy(KEY, off.inUse.head))).toBe(SAYS.original)
    expect(refused(await api.approveAcademyRun(KEY, row.id, row.seen))).toBe(SAYS.changed)
  })

  it('a real lesson waits for an evaluator, and another role\'s results are not shown as this one\'s', async () => {
    await seed(comparison())
    const lesson = only(await read())
    expect(lesson).toMatchObject({ source: 'observed', runs: [] })
    expect(refused(await api.runAcademyComparison(KEY, lesson.id, lesson.version, null))).toBe(SAYS.noEvaluator)
  })

  it('as the app ships, the same result is refused and says why', async () => {
    await seed()
    const row = rowOf(await read())
    const before = await disk()
    expect(refused(await api.approveAcademyRun(KEY, row.id, row.seen))).toContain("its evaluator doesn't keep the answers protected")
    expect(await disk()).toEqual(before)
  })
})

it('says what the local model is, and a dead Ollama is not an error', async () => {
  expect(data(await api.readAcademyModel())).toEqual({ kind: 'none' })
  expect(data(await make({ probe: async () => { throw new Error('refused') } }).readAcademyModel())).toEqual({ kind: 'offline' })
  expect(data(await make({ probe: async () => [{ name: 'llama3.2:latest', digest: null, runtime: null, quantization: null }] }).readAcademyModel())).toEqual({ kind: 'unverified', name: 'llama3.2:latest' })
})

it('a damaged history says the Academy can\'t be read rather than guessing the profile', async () => {
  await read()
  await mkdir(join(home, '.queue-tea/teach', KEY, 'activation'), { recursive: true })
  await writeFile(join(home, '.queue-tea/teach', KEY, 'activation', `${activationId('review', 1)}.json`), '{')
  expect(refused(await api.readAcademy(KEY))).toBe(SAYS.damaged)
})

it('damaged evidence is counted, never shown, and puts its lesson on hold', async () => {
  await reviewed()
  const folder = join(home, '.queue-tea/teach', KEY, 'evidence')
  await writeFile(join(folder, (await readdir(folder))[0]!), '{')
  expect(await read()).toMatchObject({ damaged: 1, evidence: [] })
  expect(only(await read()).status).toBe('on-hold')
})
