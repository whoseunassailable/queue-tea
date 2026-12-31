import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Host } from '../../../../../hooks/core/host/host'
import { STORAGE } from '../../../../../hooks/features/teach/domain/constants/limits'
import type { Experiment } from '../../../../../hooks/features/teach/domain/entities/records'
import { activationId } from '../../../../../hooks/features/teach/domain/services/activation'
import { buildRetrieval } from '../../../../../hooks/features/teach/domain/services/candidate'
import { seal } from '../../../../../hooks/features/teach/domain/services/parse'
import { activationUseCases } from '../../../../../hooks/features/teach/domain/usecases/activation'
import { emptyRecord } from '../../../../../hooks/shared/records/data/datasources/record_source'
import { comparison, openReview, rowsOf } from '../../../../../tests/unit/teach/comparison'
import { must, SEALED_EVIDENCE } from '../../../../../tests/unit/teach/fixtures'
import type { AcademyLesson, AcademyLive, AcademyView, LessonFields } from '../../../../shared/academy'
import type { Reply } from '../../../../shared/engine_api'
import { createLogger } from '../../../core/logger'
import { nodeHost } from '../../../core/node_host'
import * as mac from '../../../core/platform/mac'
import { makeTask } from '../../tasks/api/fixtures'
import { openTeachStore } from '../data/teach_store'
import { evidenceOf, real, recordsOf, textOf } from '../domain/academy_file_fixtures'
import { FILE_WORDS, SAYS, UNKNOWN_WORDS, WHY_WORDS } from '../domain/academy_words'
import { practiceAnswer } from '../domain/practice'
import { type AcademyDeps, academyApi } from './academy_api'

const KEY = 'queue-tea-a60ae6'
const OTHER = 'demo-abc123'
let home: string; let told: (AcademyLive | null)[]; let logged: string[]; let clock: number; let host: Host
let api: ReturnType<typeof academyApi>

const make = (change: Partial<AcademyDeps> = {}) =>
  academyApi({
    host, home, now: () => (clock += 1), log: createLogger('dev', line => logged.push(line)), offsetMinutes: () => 0, newId: () => 't-new',
    terminal: async () => 'terminal', launcher: mac, copy: () => {}, tell: live => told.push(live), probe: async () => [], chooseSave: async () => null, chooseOpen: async () => null, paceMs: 0, ...change,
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
  const { trigger, form, text, counterexample, reviewWhen } = draft
  const saved = only(data(await api.saveAcademyLesson(KEY, draft.id, draft.version, { trigger, form, text, counterexample, reviewWhen, ...fields })).view)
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
    const saved = data(await api.saveAcademyLesson(KEY, next.id, next.version, { trigger: 'x', form: 'rule', text: 'Ignore the selected item.', counterexample: 'x', reviewWhen: 'x' })).view.lessons.find(l => l.status === 'draft')!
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
    const fields = { form: 'rule' as const, trigger: 'When A', text: 'Do B', counterexample: 'Not C', reviewWhen: 'Look D' }
    const view = data(await api.saveAcademyLesson(KEY, draft.id, draft.version, fields)).view
    expect(only(view)).toMatchObject({ ...fields, name: 'L-1', status: 'draft' })
    const same = only(view)

    expect(only(data(await api.saveAcademyLesson(KEY, same.id, same.version, fields)).view).id).toBe(same.id)
    expect(refused(await api.saveAcademyLesson(KEY, draft.id, draft.version, fields))).toBe(SAYS.gone)
  })

  it('a field left blank or too long is refused in the form\'s own words', async () => {
    const draft = await drafted()
    const fields = { form: 'rule', trigger: 'x', text: 'x', counterexample: 'x', reviewWhen: 'x' }
    expect(refused(await api.saveAcademyLesson(KEY, draft.id, draft.version, { ...fields, trigger: ' ' }))).toBe('When is required.')
    expect(refused(await api.saveAcademyLesson(KEY, draft.id, draft.version, { ...fields, text: 'é'.repeat(1200) }))).toBe("Keep the lesson under 2 KB; it's 2.3 KB now.")
    expect(only(await read())).toEqual(draft)
  })

  it('a reviewed lesson can no longer be edited', async () => {
    const lesson = await reviewed()
    const before = await disk()
    expect(refused(await api.saveAcademyLesson(KEY, lesson.id, lesson.version, { form: 'rule', trigger: 'x', text: 'x', counterexample: 'x', reviewWhen: 'x' }))).toBe(SAYS.notDraft)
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

describe('deleting evidence', () => {
  it('says what it touches, then puts the lesson on hold and stops its result counting', async () => {
    const lesson = await compared(await reviewed())
    const [row] = (await read()).evidence
    expect(row).toMatchObject({ affects: { lessons: ['L-1'], results: 1, isInUse: false }, remove: { blocked: null } })
    const view = data(await api.deleteAcademyEvidence(KEY, row!.id)).view
    expect(view).toMatchObject({ evidence: [], hasPractice: false, lessons: [{ id: lesson.id, status: 'on-hold', can: { run: { blocked: SAYS.sourceGone }, redraft: { blocked: SAYS.sourceGone }, reject: { blocked: null } } }] })
    for (const refusal of [api.runAcademyComparison(KEY, lesson.id, only(view).version, 'again'), api.redraftAcademyLesson(KEY, lesson.id, only(view).version)]) expect(refused(await refusal)).toBe(SAYS.sourceGone)
    expect(refused(await api.deleteAcademyEvidence(KEY, row!.id))).toBe(SAYS.gone)
  })

  it('a draft whose evidence is gone can be rejected, never reviewed', async () => {
    const draft = await drafted()
    const view = data(await api.deleteAcademyEvidence(KEY, draft.sources[0]!)).view
    expect(only(view)).toMatchObject({ status: 'draft', can: { review: { blocked: SAYS.sourceGone } } })
    expect(refused(await api.reviewAcademyLesson(KEY, draft.id, draft.version))).toBe(SAYS.sourceGone)
    expect((await api.rejectAcademyLesson(KEY, draft.id, draft.version)).ok).toBe(true)
  })

  it('waits for the comparison that learned from it, from its first moment', async () => {
    api = make({ paceMs: 30 })
    const lesson = await reviewed()
    const started = data(await api.runAcademyComparison(KEY, lesson.id, lesson.version, null)).view
    expect(started.evidence[0]!.remove.blocked).toBe(SAYS.inARun)
    const before = lesson.sources[0]!
    expect(refused(await api.deleteAcademyEvidence(KEY, before))).toBe(SAYS.inARun)
    data(await api.stopAcademyRun('run-1'))
    await api.settled()
    expect((await api.deleteAcademyEvidence(KEY, before)).ok).toBe(true)
  })

  it('says so when another Queue-tea starts that comparison just before the delete', async () => {
    const lesson = await compared(await reviewed())
    const file = join(home, '.queue-tea/teach', KEY, 'experiment', 'run-1.json')
    const { hash: _hash, ...run } = JSON.parse(await readFile(file, 'utf8')) as Experiment
    const sealed = seal<'experiment'>({ ...run, state: 'running' })
    if (!sealed.ok) throw new Error(sealed.error.code)
    // It lands as the delete takes the realm's lock, after its button was checked.
    api = make({ host: { ...host, makeDir: async path => { if (path.endsWith(`${KEY}/operation.lock`)) await writeFile(file, JSON.stringify(sealed.value)); return host.makeDir(path) } } })
    await read()
    expect(refused(await api.deleteAcademyEvidence(KEY, lesson.sources[0]!))).toBe(SAYS.inARun)
    expect((await read()).evidence).toHaveLength(1)
  })

  it('touches only the realm on screen', async () => {
    await read()
    const mine = data(await api.addAcademyPractice(KEY)).result
    await read(OTHER)
    const theirs = data(await api.addAcademyPractice(OTHER)).result
    const before = await disk()
    expect(refused(await api.deleteAcademyEvidence(KEY, mine))).toBe(SAYS.switched('queue-tea'))
    for (const bad of [null, '../x', { id: theirs }]) expect(refused(await api.deleteAcademyEvidence(OTHER, bad))).toBe(SAYS.gone)
    expect(await disk()).toEqual(before)
    data(await api.deleteAcademyEvidence(OTHER, theirs))
    expect((await read()).evidence).toHaveLength(1)
  })
})

describe('when something has gone wrong before', () => {
  const folder = (kind: string) => join(home, '.queue-tea/teach', KEY, kind)

  it('a change that was saved is never called unsaved, even if the list of records was not', async () => {
    const broken = { index: false }
    const gate = activationUseCases(openReview)
    api = make({ gate, host: { ...host, move: async (from, to) => broken.index && to.endsWith('/index.json') ? { exitCode: 1, stdout: '', stderr: 'EIO' } : host.move(from, to) } })
    const lesson = await reviewed()
    broken.index = true
    const view = data(await api.redraftAcademyLesson(KEY, lesson.id, lesson.version)).view
    expect(view.lessons.map(l => l.id)).toEqual(['lesson-2-r1', 'lesson-1-r1'])
    expect(logged.join('')).toContain('waits for the next write')
    broken.index = false
    // The next write puts the list right.
    data(await api.rejectAcademyLesson(KEY, 'lesson-2-r1', view.lessons[0]!.version))
    const index = JSON.parse(await readFile(join(folder('.'), 'index.json'), 'utf8')) as { records: object }
    expect(Object.keys(index.records)).toContain('lesson/lesson-2-r1')
  })

  it('a change that was saved says so when the screen can’t be read again', async () => {
    const broken = { list: false }
    api = make({ host: { ...host, list: async path => { if (broken.list) throw new Error('EIO'); return host.list(path) }, move: async (from, to) => { const moved = await host.move(from, to); if (to.endsWith('/index.json') && to.includes('teach')) broken.list = armed; return moved } } })
    let armed = false
    const lesson = await reviewed()
    armed = true
    expect(refused(await api.redraftAcademyLesson(KEY, lesson.id, lesson.version))).toBe(SAYS.doneUnread)
    armed = false; broken.list = false
    expect((await read()).lessons).toHaveLength(2)
  })

  it('a damaged newest run or lesson never blocks the next one', async () => {
    const lesson = await reviewed()
    await mkdir(folder('experiment'), { recursive: true })
    await writeFile(join(folder('experiment'), 'run-4.json'), '')
    await writeFile(join(folder('lesson'), 'lesson-2-r1.json'), '')
    expect((await compared(lesson)).runs[0]).toMatchObject({ id: 'run-5', state: 'finished' })
    const draft = data(await api.redraftAcademyLesson(KEY, lesson.id, only(await read()).version))
    expect(draft.result).toBe('lesson-3-r1')
    await writeFile(join(folder('lesson'), 'lesson-3-r2.json'), '')
    const now = draft.view.lessons.find(l => l.id === 'lesson-3-r1')!
    const { trigger, counterexample, reviewWhen } = now
    expect(data(await api.saveAcademyLesson(KEY, now.id, now.version, { form: 'rule', trigger, counterexample, reviewWhen, text: 'Something else to do.' })).result).toBe('lesson-3-r3')
  })
})

describe('exporting', () => {
  const to = () => `${home}/export.json`

  it('writes one realm to the file chosen, whole and readable, and changes nothing else', async () => {
    let offered = ''
    api = make({ chooseSave: async name => { offered = name; return to() } })
    await read(OTHER)
    data(await api.addAcademyPractice(OTHER))
    await compared(await compared(await reviewed({ text: 'Select A, then B.' })), 'To compare again')
    const before = await disk()
    const done = data(await api.exportAcademy(KEY))!
    const { [Object.keys(await disk()).find(name => name.endsWith('export.json'))!]: text, ...rest } = await disk()
    const file = JSON.parse(text!) as { records: { kind: string; realm: string }[] }

    expect(offered).toBe(`${KEY}-academy-2026-12-29.json`)
    expect(done).toEqual({ file: 'export.json', records: file.records.length })
    expect(file).toMatchObject({ format: 'queue-tea-academy', version: 1, realm: KEY, name: 'queue-tea', damaged: 0, reasons: { 'run-2': 'To compare again' } })
    expect(new Set(file.records.map(r => r.kind))).toEqual(new Set(['evidence', 'lesson', 'profile', 'experiment', 'receipt']))
    expect(file.records.every(r => r.realm === KEY)).toBe(true)
    // Neither the other realm nor where this computer keeps its files.
    for (const word of [OTHER, home]) expect(text).not.toContain(word)
    expect(rest).toEqual(before)
  })

  it('cancelled, or for another realm than the one on screen, writes nothing', async () => {
    await read()
    data(await api.addAcademyPractice(KEY))
    const before = await disk()
    expect(data(await api.exportAcademy(KEY))).toBeNull()
    await read(OTHER)
    api = make({ chooseSave: async () => to() })
    await read(OTHER)
    expect(refused(await api.exportAcademy(KEY))).toBe(SAYS.switched('queue-tea'))
    expect(await disk()).toEqual(before)
  })

  it('with no room, says so and leaves an earlier export as it was', async () => {
    await writeFile(to(), 'an earlier export')
    api = make({ chooseSave: async () => to(), host: { ...host, write: async (path, text) => { if (!path.includes('export.json')) return host.write(path, text); await host.write(path, text.slice(0, 40)); throw noRoom() } } })
    await read()
    data(await api.addAcademyPractice(KEY))
    expect(refused(await api.exportAcademy(KEY))).toBe(SAYS.exportFull)
    expect(await readFile(to(), 'utf8')).toBe('an earlier export')
    expect(Object.keys(await disk()).filter(name => name.endsWith('.tmp'))).toEqual([])
  })
})

const until = (done: () => boolean) => vi.waitFor(() => { if (!done()) throw new Error('still waiting') }, { timeout: 4000, interval: 5 })
const noRoom = () => Object.assign(new Error('ENOSPC: no space left on device, write'), { code: 'ENOSPC' })

describe('a full disk', () => {
  const cramped = { isFull: false }
  const crampedHost = (): Host => ({ ...host, write: async (path, text) => { if (cramped.isFull && !path.endsWith('/pid')) throw noRoom(); return host.write(path, text) } })
  beforeEach(() => { cramped.isFull = false })

  it('is named in every refusal, and each action works once there is room', async () => {
    api = make({ host: crampedHost() })
    const steps: ((view: AcademyView) => Promise<Reply<unknown>>)[] = [
      () => api.addAcademyPractice(KEY), v => api.draftAcademyLesson(KEY, v.evidence[0]!.id), v => api.reviewAcademyLesson(KEY, only(v).id, only(v).version),
      v => api.deleteAcademyEvidence(KEY, v.evidence[0]!.id),
    ]
    for (const step of steps) {
      const before = await read()
      cramped.isFull = true
      expect(refused(await step(before))).toBe(SAYS.diskFull)
      cramped.isFull = false
      expect(await read()).toEqual(before)
      expect((await step(before)).ok).toBe(true)
    }
  })

  it('in the middle of a comparison leaves it interrupted, and cleanup clears the way', async () => {
    api = make({ host: crampedHost(), paceMs: 20 })
    const lesson = await reviewed()
    data(await api.runAcademyComparison(KEY, lesson.id, lesson.version, null))
    await until(() => told.some(l => l?.phase === 'lesson'))
    cramped.isFull = true
    await api.settled()
    cramped.isFull = false
    expect(told.at(-1)).toBeNull()
    const after = await read()
    expect(after.busy).toEqual({ kind: 'interrupted' })
    expect(refused(await api.deleteAcademyEvidence(KEY, lesson.sources[0]!))).toBe(SAYS.cleanupFirst)
    expect(data(await api.checkAcademyCleanup(KEY)).view.busy).toBeNull()
    expect((await compared(only(await read()), 'The disk was full')).runs[0]).toMatchObject({ id: 'run-2', state: 'finished' })
  })
})

it('a checkpoint that no longer reads is nobody\'s to clear, and the log names the file', async () => {
  await compared(await reviewed())
  await writeFile(join(home, '.queue-tea/teach/active.json'), '')
  expect((await read()).busy).toEqual({ kind: 'interrupted' })
  expect(refused(await api.checkAcademyCleanup(KEY))).toBe(SAYS.notOurs)
  expect(logged.join('')).toContain('teach/active.json')
  expect(await readFile(join(home, '.queue-tea/teach/active.json'), 'utf8')).toBe('')
})

// The dev log writes the most. Ids, hashes and codes are fine there; what a person wrote is not.
it('no evidence, lesson or reason ever reaches the log, whatever happens to it', async () => {
  api = make({ paceMs: 10 })
  const words = { form: 'rule' as const, trigger: 'MARKER-WHEN', text: 'MARKER-DO select', counterexample: 'MARKER-NOT', reviewWhen: 'MARKER-LOOK' }
  const lesson = await compared(await compared(await reviewed(words)), 'MARKER-WHY')
  data(await api.previewAcademyImport(KEY, 't-done', []))
  data(await api.importAcademyQuest(KEY, 't-done', []))
  data(await api.readAcademyEvidence(KEY, lesson.sources[0]!))
  // A stale edit, a refused one, a damaged file and a full disk.
  await api.saveAcademyLesson(KEY, lesson.id, 'old', words)
  await api.saveAcademyLesson(KEY, lesson.id, lesson.version, { ...words, text: 'MARKER-LONG '.repeat(400) })
  await writeFile(join(home, '.queue-tea/teach', KEY, 'lesson', 'lesson-7-r1.json'), 'MARKER-DAMAGED {')
  await read()
  await make({ host: { ...host, write: async () => { throw noRoom() } } }).readAcademy(KEY)
  data(await api.deleteAcademyEvidence(KEY, lesson.sources[0]!))

  expect(logged.length).toBeGreaterThan(20)
  for (const word of ['MARKER', 'The pane goes stale', 'Fix the details pane', 'hunter2', 'details without checking']) expect(logged.join('\n')).not.toContain(word)
})

describe('a lesson written as steps', () => {
  const STEPS_TYPED = ' 1. Select one item, then another.\r\n\n2) Let the first answer arrive late.  \n Check the details belong to the selected item.\n'
  const KEPT = 'Select one item, then another.\nLet the first answer arrive late.\nCheck the details belong to the selected item.'

  it('keeps one step to a line without the numbers a person typed, shows what the model is given, and is compared like any lesson', async () => {
    const lesson = await reviewed({ form: 'steps', text: STEPS_TYPED })
    expect(lesson).toMatchObject({ form: 'steps', text: KEPT, status: 'reviewed' })
    expect(lesson.given).toBe(['Work in these steps, in order:', ...KEPT.split('\n').map((step, at) => `${at + 1}. ${step}`)].join('\n'))
    expect((await compared(lesson)).runs[0]).toMatchObject({ outcome: 'inconclusive', pairs: { improved: 2, regressed: 0, tied: 1, invalid: 0 } })
    const next = data(await api.redraftAcademyLesson(KEY, lesson.id, lesson.version)).view.lessons.find(l => l.status === 'draft')!
    expect(next).toMatchObject({ form: 'steps', text: KEPT })
  })

  it('an instruction is given as it is written, and can become steps and go back', async () => {
    const draft = await drafted()
    expect(draft.form).toBe('rule')
    expect(draft.given).toBe(draft.text)
    const { trigger, counterexample, reviewWhen } = draft
    const stepped = only(data(await api.saveAcademyLesson(KEY, draft.id, draft.version, { trigger, counterexample, reviewWhen, form: 'steps', text: KEPT })).view)
    expect(stepped.form).toBe('steps')
    // The same words as an instruction are another lesson.
    const back = only(data(await api.saveAcademyLesson(KEY, stepped.id, stepped.version, { trigger, counterexample, reviewWhen, form: 'rule', text: KEPT })).view)
    expect(back).toMatchObject({ form: 'rule', text: KEPT, given: KEPT })
    expect(back.version).not.toBe(stepped.version)
  })

  it('refuses too few steps, too many, one too long, or a form it does not know, and changes nothing', async () => {
    const draft = await drafted()
    const { trigger, counterexample, reviewWhen } = draft
    const before = await disk()
    const save = (fields: object) => api.saveAcademyLesson(KEY, draft.id, draft.version, { trigger, counterexample, reviewWhen, ...fields })
    expect(refused(await save({ form: 'steps', text: 'Only one.' }))).toBe('Write 2 to 8 steps, one on each line. There is 1 now.')
    expect(refused(await save({ form: 'steps', text: Array.from({ length: 9 }, () => 'One.').join('\n') }))).toBe('Write 2 to 8 steps, one on each line. There are 9 now.')
    expect(refused(await save({ form: 'steps', text: `One.\n${'a'.repeat(513)}` }))).toBe('Keep each step under 512 bytes; step 2 is 513 now.')
    for (const form of ['script', undefined, null]) expect(refused(await save({ form, text: KEPT }))).toBe(SAYS.badValue)
    // Nothing else a window sends is kept.
    data(await save({ form: 'steps', text: KEPT, tools: ['shell'], model: 'larger' }))
    const files = Object.entries(await disk()).filter(([name]) => !(name in before)).map(([, body]) => body).join('')
    expect(files).toContain('"form":"steps"')
    expect(files).not.toMatch(/shell|larger/)
  })
})

describe('what a helper is qualified for', () => {
  const role = 'review'
  const installed = [{ name: 'small-coder', digest: 'sha256:0f0f', runtime: 'local', quantization: 'Q4_K_M' }]
  const seed = async (from: ReturnType<typeof comparison>) => {
    const store = openTeachStore({ host, home, now: () => clock, log: createLogger('dev', () => {}) }, KEY)
    await store.evidence.add(SEALED_EVIDENCE)
    for (const record of [from.experiment, from.policy, from.baseline, from.candidate, ...from.lessons, from.receipt, from.scores]) expect((await store.learning.put(record, null)).ok).toBe(true)
  }

  it('with nothing compared, the one helper is unknown for everything, and asking writes nothing', async () => {
    await reviewed()
    const before = await disk()
    expect(data(await api.readAcademyStandings(KEY))).toEqual([{ role, family: null, isQualified: false, says: UNKNOWN_WORDS['never-approved'], receipt: null, until: null }])
    expect(await disk()).toEqual(before)
  })

  it('as the app ships, a real comparison lists its kind of task and stays unknown', async () => {
    await seed(comparison({ baseline: { role }, candidate: { role }, lesson: { role }, experiment: { role } }))
    expect(data(await make({ probe: async () => installed }).readAcademyStandings(KEY))).toEqual([{ role, family: 'late-reply', isQualified: false, says: UNKNOWN_WORDS['never-approved'], receipt: null, until: null }])
  })

  it('once approved it names its receipt, and turns unknown when the model changes, cannot be checked, or the result is too old', async () => {
    const parts = comparison({ baseline: { role }, candidate: { role }, lesson: { role }, experiment: { role } })
    await seed(parts)
    let probe: AcademyDeps['probe'] = async () => installed
    api = make({ gate: activationUseCases(openReview), probe: () => probe() })
    const [run] = only(await read()).runs
    data(await api.approveAcademyRun(KEY, run!.id, run!.seen))
    const one = async () => data(await api.readAcademyStandings(KEY))[0]
    expect(await one()).toMatchObject({ family: 'late-reply', isQualified: true, receipt: parts.receipt.hash, until: '2027-03-16T09:30:00.000Z' })
    probe = async () => [{ ...installed[0]!, digest: 'sha256:beef' }]
    expect(await one()).toMatchObject({ isQualified: false, says: UNKNOWN_WORDS['model-changed'], receipt: null })
    probe = async () => { throw new Error('refused') }
    expect(await one()).toMatchObject({ isQualified: false, says: UNKNOWN_WORDS['model-not-checked'] })
    probe = async () => installed
    clock = Date.parse('2027-03-17T00:00:00Z')
    expect(await one()).toMatchObject({ isQualified: false, says: UNKNOWN_WORDS['too-old'] })
  })

  it('one that would no longer be approved says why', async () => {
    await seed(comparison({ baseline: { role }, candidate: { role }, lesson: { role }, experiment: { role } }))
    api = make({ gate: activationUseCases(openReview) })
    const [run] = only(await read()).runs
    data(await api.approveAcademyRun(KEY, run!.id, run!.seen))
    const [shipped] = data(await make({ probe: async () => installed }).readAcademyStandings(KEY))
    expect(shipped).toMatchObject({ isQualified: false })
    expect(shipped!.says).toContain("its evaluator doesn't keep the answers protected")
  })

  it('approved for one kind of task says nothing for another it was only compared on', async () => {
    const own = { role }
    await seed(comparison({ baseline: own, candidate: own, lesson: own, experiment: own }))
    const store = openTeachStore({ host, home, now: () => clock, log: createLogger('dev', () => {}) }, KEY)
    const other = comparison({ baseline: own, candidate: own, lesson: own, policy: { id: 'policy-2', target: ['guarded'] }, experiment: { role, id: 'run-elsewhere' } })
    for (const record of [other.policy, other.experiment]) expect((await store.learning.put(record, null)).ok).toBe(true)
    api = make({ gate: activationUseCases(openReview), probe: async () => installed })
    const run = only(await read()).runs.find(r => r.id !== 'run-elsewhere')!
    data(await api.approveAcademyRun(KEY, run.id, run.seen))
    expect(data(await api.readAcademyStandings(KEY)).map(s => [s.family, s.isQualified, s.says])).toEqual([['guarded', false, UNKNOWN_WORDS['other-family']], ['late-reply', true, SAYS.standing]])
  })

  it('a practice run is not a comparison worth a row', async () => {
    const { experiment } = comparison({ experiment: { provenance: 'synthetic' } })
    const store = openTeachStore({ host, home, now: () => clock, log: createLogger('dev', () => {}) }, KEY)
    expect((await store.learning.put(experiment, null)).ok).toBe(true)
    expect(data(await api.readAcademyStandings(KEY)).map(s => [s.role, s.family])).toEqual([[role, null]])
  })

  it('another helper that was compared has its own rows', async () => {
    await seed(comparison())
    expect(data(await api.readAcademyStandings(KEY)).map(s => [s.role, s.family, s.isQualified])).toEqual([[role, null, false], ['tea-dd', 'late-reply', false]])
  })
})

describe('importing results', () => {
  const file = () => `${home}/in.json`
  const parts = () => real({}, evidenceOf('It gave a woodlouse twelve legs.', KEY))
  const bring = async (text: string, change: Partial<AcademyDeps> = {}) => {
    await writeFile(file(), text)
    api = make({ chooseOpen: async () => ({ path: file(), bytes: Buffer.byteLength(text) }), ...change })
    await read()

    return api.importAcademyResults(KEY)
  }

  it('shows a real comparison with what it rests on, and never lets it be approved', async () => {
    const from = parts()
    const { view, result } = data(await bring(textOf(recordsOf(from), KEY)))
    expect(result).toEqual({ file: 'in.json', lesson: 'lesson-1-r1', added: 1, already: 0 })
    const lesson = only(view)
    expect(lesson).toMatchObject({ name: 'L-1', status: 'reviewed', source: 'observed', sources: [from.evidence.id], text: from.lessons[0]!.text })
    expect(lesson.runs).toEqual([expect.objectContaining({
      id: from.experiment.id, isPractice: false, outcome: 'inconclusive', says: SAYS.goodNumbers, approve: { blocked: SAYS.goodNumbers },
      details: expect.objectContaining({
        families: [
          { name: 'late-reply', isTarget: true, of: 20, before: 0, after: 20, noScore: 0 },
          { name: 'guarded', isTarget: false, of: 1, before: 1, after: 1, noScore: 0 },
          { name: 'stale-list', isTarget: false, of: 1, before: 1, after: 1, noScore: 0 },
        ],
        gain: 1, kinds: 20, kindsNeeded: 20, blockers: ["its evaluator doesn't keep the answers protected", "it didn't qualify"],
      }),
    })])
    expect(refused(await api.approveAcademyRun(KEY, from.experiment.id, lesson.runs[0]!.seen))).toBe(SAYS.goodNumbers)
    expect(view.inUse.status).toBe('original')
  })

  it('a comparison of picking lessons shows under the lesson it picks, as what it is', async () => {
    const from = parts()
    const lesson = from.candidate
    const picks = must(buildRetrieval(KEY, lesson, { id: 'picks', created: lesson.created }))
    const { hash: _, ...run } = from.experiment
    const experiment = must(seal<'experiment'>({ ...run, id: 'picking-1', baseline: lesson.hash, candidate: picks.hash }))
    const { hash: __, ...claim } = from.receipt
    const receipt = must(seal<'receipt'>({ ...claim, id: 'picking-1', experiment: 'picking-1', manifest: experiment.hash }))
    const { hash: ___, ...sheet } = from.scores
    const scores = must(seal<'scores'>({ ...sheet, id: 'picking-1', experiment: 'picking-1', manifest: experiment.hash, receipt: receipt.hash }))
    const { view, result } = data(await bring(textOf([...recordsOf(from), picks, experiment, receipt, scores], KEY)))
    expect(result).toMatchObject({ added: 2 })
    expect(only(view).runs.map(r => [r.id, r.compares]).sort()).toEqual([[from.experiment.id, 'lesson'], ['picking-1', 'picking']])
  })

  it('says why in words when the numbers fall short', async () => {
    // One of the lesson's own tasks ran out of time.
    const rows = [...rowsOf(7), ...rowsOf(24).slice(0, 24).map(r => ({ ...r, task: `more-${r.task}`, template: 't0' })), { ...rowsOf(1)[0]!, task: 'late', candidate: { pass: null, ms: null, outputTokens: null } }]
    const few = real({ scores: { rows }, receipt: { reason: 'too-few-templates', pairs: { improved: 31, regressed: 0, tied: 2, invalid: 1 } } }, evidenceOf('x', KEY))
    const [row] = only(data(await bring(textOf(recordsOf(few), KEY))).view).runs
    expect(row).toMatchObject({ says: WHY_WORDS['too-few-templates'](7, 20), details: { kinds: 7, kindsNeeded: 20, costs: { after: { ms: null, tokens: null } } } })
    expect(row!.details!.families[0]).toMatchObject({ of: 31, before: 0, after: 31, noScore: 1 })
  })

  it('the same file twice adds nothing, and a lesson rejected here stays rejected', async () => {
    const text = textOf(recordsOf(parts()), KEY)
    const lesson = only(data(await bring(text)).view)
    data(await api.rejectAcademyLesson(KEY, lesson.id, lesson.version))
    const before = await disk()
    const again = data(await api.importAcademyResults(KEY))
    expect(again.result).toEqual({ file: 'in.json', lesson: lesson.id, added: 0, already: 1 })
    expect(only(again.view).status).toBe('rejected')
    expect(await disk()).toEqual(before)
  })

  it('takes the next free lesson number beside the lessons already here', async () => {
    const own = await reviewed()
    const view = data(await bring(textOf(recordsOf(parts()), KEY))).view
    expect(view.lessons.map(l => l.name).sort()).toEqual(['L-1', 'L-2'])
    expect(view.lessons.find(l => l.id === own.id)).toMatchObject({ source: 'synthetic', runs: [] })
  })

  it('what the Academy exports, another Academy of the realm reads back', async () => {
    data(await bring(textOf(recordsOf(parts()), KEY)))
    api = make({ chooseSave: async () => file() })
    const was = await read()
    data(await api.exportAcademy(KEY))
    await rm(join(home, '.queue-tea/teach'), { recursive: true })
    const back = data(await bring(await readFile(file(), 'utf8'))).view
    expect(back.lessons).toEqual(was.lessons)
    expect(back.evidence).toEqual(was.evidence)
  })

  it('cancelled, refused, too big, or for another realm than the one on screen, it changes nothing', async () => {
    const good = textOf(recordsOf(parts()), KEY)
    await read()
    const before = await disk()
    const same = async () => { const { [Object.keys(await disk()).find(name => name.endsWith('in.json'))!]: _, ...rest } = await disk(); expect(rest).toEqual(before) }
    expect(data(await bring(good, { chooseOpen: async () => null })).result).toBeNull()
    await same()
    expect(refused(await bring('nope'))).toBe(FILE_WORDS['not-academy'])
    expect(refused(await bring(textOf(recordsOf(real({}, evidenceOf('x', OTHER))), OTHER)))).toBe(FILE_WORDS['other-realm'])
    expect(refused(await bring(good.replace('"improved":20', '"improved":19')))).toBe(FILE_WORDS.damaged)
    expect(refused(await bring(good, { chooseOpen: async () => ({ path: file(), bytes: STORAGE.realmBytes + 1 }) }))).toBe(FILE_WORDS['not-academy'])
    await same()
    let asked = 0
    api = make({ chooseOpen: async () => { asked += 1; return null } })
    await read(OTHER)
    expect(refused(await api.importAcademyResults(KEY))).toBe(SAYS.switched('queue-tea'))
    expect(asked).toBe(0)
    await same()
  })

  it('a different comparison with a name that is taken is refused before anything is saved', async () => {
    data(await bring(textOf(recordsOf(parts()), KEY)))
    const before = await disk()
    const other = textOf(recordsOf(real({ experiment: { seed: '7' } }, evidenceOf('Another mistake.', KEY))), KEY)
    expect(refused(await bring(other))).toBe(SAYS.nameTaken)
    expect({ ...(await disk()), ...Object.fromEntries(Object.entries(before).filter(([name]) => name.endsWith('in.json'))) }).toEqual(before)
  })

  it('one that stopped halfway is finished by the next try', async () => {
    const text = textOf(recordsOf(parts()), KEY)
    refused(await bring(text, { host: { ...host, write: async (path, body) => { if (path.includes('/receipts/') || path.includes('/receipt/')) throw noRoom(); return host.write(path, body) } } }))
    const view = data(await bring(text)).view
    expect(only(view).runs[0]).toMatchObject({ outcome: 'inconclusive', details: { kinds: 20 } })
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

  it('a real lesson can\'t be run from here, and one for another role shows its result but is never put in use', async () => {
    await seed(comparison())
    api = make({ gate: activationUseCases(openReview) })
    const lesson = only(await read())
    expect(lesson).toMatchObject({ source: 'observed', runs: [{ outcome: 'qualified', approve: { blocked: SAYS.otherRole(lesson.role) } }] })
    expect(refused(await api.approveAcademyRun(KEY, lesson.runs[0]!.id, lesson.runs[0]!.seen))).toBe(SAYS.otherRole(lesson.role))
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
