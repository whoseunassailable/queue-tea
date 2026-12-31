import { type ChildProcess, spawn } from 'node:child_process'
import { once } from 'node:events'
import { access, copyFile, mkdir, mkdtemp, readdir, readFile, realpath, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Host } from '../../../../../hooks/core/host/host'
import { emptyRecord, parseRecord as parseProjectRecord, recordPath } from '../../../../../hooks/shared/records/data/datasources/record_source'
import { STORAGE } from '../../../../../hooks/features/teach/domain/constants/limits'
import type { Evidence, Kind, LearningRecord, TeachRecord } from '../../../../../hooks/features/teach/domain/entities/records'
import type { Result, TeachError } from '../../../../../hooks/features/teach/domain/entities/teach_error'
import { parseRecord, seal } from '../../../../../hooks/features/teach/domain/services/parse'
import { previewImport, type Selection } from '../../../../../hooks/features/teach/domain/services/evidence_import'
import { transition } from '../../../../../hooks/features/teach/domain/services/transitions'
import { checkRunLessons } from '../../../../../hooks/features/teach/domain/services/candidate'
import { importEvidenceUseCase } from '../../../../../hooks/features/teach/domain/usecases/import_evidence'
import { activationUseCases } from '../../../../../hooks/features/teach/domain/usecases/activation'
import { keepScores, reviewExperimentUseCase } from '../../../../../hooks/features/teach/domain/usecases/review_experiment'
import {
  BASELINE,
  CANDIDATE,
  DONE_QUEST,
  EXPERIMENT,
  SEALED_SYNTHETIC_RECEIPT,
  EVIDENCE,
  KINDS,
  LESSON,
  must,
  OTHER_REALM,
  REALM,
  rehash,
  SEALED_BASELINE,
  SEALED_CANDIDATE,
  SEALED_EVIDENCE,
  SEALED_EXPERIMENT,
  SEALED_LESSON,
  SEALED_POLICY,
  SEALED_RECEIPT,
  SEALED_SCORES,
} from '../../../../../tests/unit/teach/fixtures'
import { comparison, idsOf, openReview } from '../../../../../tests/unit/teach/comparison'
import { createLogger } from '../../../core/logger'
import { flushFile, nodeHost } from '../../../core/node_host'
import { teachFolder } from '../domain/constants'
import { pilotEvaluator, type LocalPilot } from './local_pilot'
import { orchestrate, type Fixture } from './orchestrate'
import { openTeachStore, type TeachStore } from './teach_store'

// Real files in a disposable home. A test that needs a crash wraps the real
// host in one that dies at a named call; one that needs another process starts
// teach_store_child.ts under vite-node.
const NOW = Date.parse('2026-12-16T10:00:00Z')
const DIED = 'the process died'
const APP = fileURLToPath(new URL('../../../../', import.meta.url))
const VITE_NODE = join(APP, 'node_modules/vite-node/vite-node.mjs')
const CHILD = fileURLToPath(new URL('./teach_store_child.ts', import.meta.url))

let home: string; let folder: string; let real: Host; let logged: string[]; let children: ChildProcess[]

const deps = (host: Host) => ({ host, home, now: () => NOW, log: createLogger('dev', line => logged.push(line)) })
const open = (host: Host = real, realm = REALM) => openTeachStore(deps(host), realm)
const isThere = (path: string) => access(path).then(() => true, () => false)
const deadPid = async () => { const child = spawn(process.execPath, ['-e', '']); await once(child, 'exit'); return child.pid! }
const age = (path: string) => { const at = new Date(Date.now() - 60_000); return utimes(path, at, at) }

const evidence = (id: string, text: string): Evidence => must(seal<'evidence'>({ ...EVIDENCE, id, text }))
const EV0 = evidence('ev-0', 'An earlier note, saved before the crash.')
const EV1 = SEALED_EVIDENCE
const EV9 = evidence('ev-9', 'The first note after the crash.')
const DRAFT = SEALED_LESSON
const REVIEWED = must(transition(SEALED_LESSON, 'review'))

const save = async (store: TeachStore, record: TeachRecord) => {
  const saved = record.kind === 'evidence' ? await store.evidence.add(record) : await store.learning.put(record as LearningRecord, null)
  if (!saved.ok) throw new Error(`seeding ${record.id} refused: ${JSON.stringify(saved.error)}`)
}
const read = async (store: TeachStore, kind: Kind, id: string, realm = REALM): Promise<Result<TeachRecord> | null> => {
  if (kind === 'evidence') return store.evidence.get(realm, id)
  if (kind !== 'activation') return store.learning.get(realm, kind, id)
  const found = must(await store.profiles.history(realm, BASELINE.role)).find(a => a.id === id)

  return found === undefined ? null : { ok: true, value: found }
}

const fileOf = (kind: Kind, id: string) => `${folder}/${kind}/${id}.json`
const place = async (kind: Kind, id: string, text: string) => { await mkdir(join(folder, kind), { recursive: true }); await writeFile(fileOf(kind, id), text) }
const indexOnDisk = async () => JSON.parse(await readFile(join(folder, 'index.json'), 'utf8')) as { next: number; records: Record<string, unknown> }
const auditNames = async () => (await readdir(join(folder, 'audit'))).filter(n => /^\d{8}\.json$/.test(n)).sort()
// Each audit entry in order; one a test tore on purpose reads as { torn: name }.
const audit = async () =>
  Promise.all(
    (await auditNames()).map(async n => {
      try {
        return JSON.parse(await readFile(join(folder, 'audit', n), 'utf8')) as Record<string, unknown>
      } catch {
        return { torn: n } as Record<string, unknown>
      }
    }),
  )
const recovered = async () => (await audit()).filter(e => e.op === 'recovered')
const strays = async () => (await readdir(folder, { recursive: true })).filter(p => p.endsWith('.tmp'))
const lockFree = async () => !(await isThere(join(folder, 'operation.lock'))) && !(await isThere(join(folder, 'recovery.lock')))

// The index a rebuild from the record files would write, worked out here on its own.
const rebuilt = async () => {
  const records: Record<string, { hash: string | null; bytes: number }> = {}
  for (const kind of KINDS) {
    const names = await readdir(join(folder, kind)).catch(() => [] as string[])
    for (const name of names.filter(n => n.endsWith('.json'))) {
      const id = name.slice(0, -'.json'.length)
      const text = await readFile(join(folder, kind, name), 'utf8')
      let hash: string | null = null
      try {
        const parsed = parseRecord(JSON.parse(text), REALM, kind)
        if (parsed.ok && parsed.value.id === id) hash = parsed.value.hash
      } catch {
        // Not JSON: indexed as damaged.
      }
      records[`${kind}/${id}`] = { hash, bytes: Buffer.byteLength(text) }
    }
  }
  const seqs = (await auditNames()).map(n => Number(n.slice(0, 8)))

  return { version: 1, realm: REALM, next: Math.max(0, ...seqs) + 1, records }
}

// Audit entries numbered 1, 2, 3… with no gap or repeat, each holding its own number.
const expectAuditInOrder = async () => {
  const names = await auditNames()
  expect(names.map(n => Number(n.slice(0, 8)))).toEqual(names.map((_, i) => i + 1))
  for (const [i, entry] of (await audit()).entries()) expect(entry.seq).toBe(i + 1)
}

// A host that dies at a named call: that call and every later one fail, as
// they would for a process that is gone. 'at' fails the call itself; 'after'
// lets it finish first.
type Call = { method: string; path: string; to: string }
type Point = (call: Call) => 'at' | 'after' | null
const dying = (point: Point): Host => {
  let dead = false

  return Object.fromEntries(
    Object.entries(real).map(([method, fn]) => [
      method,
      async (...args: unknown[]) => {
        if (dead) throw new Error(DIED)
        const verdict = point({ method, path: String(args[0]), to: String(args[1]) })
        if (verdict === 'at') {
          dead = true
          throw new Error(DIED)
        }
        const result: unknown = await (fn as (...a: unknown[]) => Promise<unknown>)(...args)
        if (verdict === 'after') dead = true

        return result
      },
    ]),
  ) as Host
}

// A host that counts every call, for what must never touch the disk.
const counting = () => {
  const calls: string[] = []
  const host = Object.fromEntries(
    Object.entries(real).map(([method, fn]) => [method, (...args: unknown[]) => { calls.push(method); return (fn as (...a: unknown[]) => unknown)(...args) }]),
  ) as Host

  return { host, calls }
}

// Another process writing to this home's store.
type Plan = { op: 'add' | 'put' | 'approve' | 'remove'; records: unknown[]; expected?: string | null; hangAfter?: string | null }
const startChild = (plan: Plan) => {
  // The app's config, or the child reads the root tsconfig, whose base isn't in a release build's copy.
  const proc = spawn(process.execPath, [VITE_NODE, '--config', 'vitest.config.ts', CHILD, JSON.stringify({ home, realm: REALM, expected: null, hangAfter: null, ...plan })], { cwd: APP })
  children.push(proc)
  let out = ''; let err = ''
  proc.stdout.setEncoding('utf8').on('data', (chunk: string) => { out += chunk })
  proc.stderr.setEncoding('utf8').on('data', (chunk: string) => { err += chunk })
  const exited = once(proc, 'exit')
  const says = async (word: string) => {
    while (!out.split('\n').includes(word)) {
      if (proc.exitCode !== null || proc.signalCode !== null) throw new Error(`child stopped before "${word}": ${err}`)
      await new Promise(done => setTimeout(done, 10))
    }
  }
  const answers = async () => {
    const [code] = await exited
    if (code !== 0) throw new Error(`child failed (${String(code)}): ${err}`)

    return out.split('\n').filter(l => l.startsWith('{')).map(l => JSON.parse(l) as Result<TeachRecord>)
  }

  return { proc, says, answers, exited, go: () => proc.stdin.write('go\n') }
}
// Starts every child, waits until each is ready, then lets them all write at once.
const together = async (plans: Plan[]) => {
  const started = plans.map(startChild)
  await Promise.all(started.map(c => c.says('ready')))
  for (const c of started) c.go()

  return (await Promise.all(started.map(c => c.answers()))).flat()
}

beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-teach-')))
  folder = teachFolder(home, REALM)
  logged = []; children = []
  real = nodeHost(createLogger('dev', line => logged.push(line)), async () => ({ exitCode: 0, stdout: '', stderr: '' }))
})
afterEach(async () => {
  for (const child of children) if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
  await rm(home, { recursive: true, force: true })
})

it.each(['eligible', 'superseded'] as const)('checks a %s lesson under the launch lock and audits only saved moves', async state => {
  const store = open()
  for (const record of [DRAFT, SEALED_BASELINE, SEALED_CANDIDATE, SEALED_EXPERIMENT]) await save(store, record)
  must(await store.learning.put(REVIEWED, 'draft'))
  const eligible = must(await store.learning.put(must(transition(REVIEWED, 'admit')), 'reviewed'))
  if (state === 'superseded') must(await store.learning.put(must(transition(eligible, 'supersede')), 'eligible'))
  const running = must(transition(SEALED_EXPERIMENT, 'start'))
  const result = await open().learning.start(running, records => checkRunLessons(running, records))
  expect(result.ok).toBe(state === 'eligible')
  expect(await open().learning.get(REALM, 'experiment', running.id)).toEqual({
    ok: true, value: state === 'eligible' ? running : SEALED_EXPERIMENT,
  })
  const moves = (await audit()).filter(entry => entry.op === 'move')
  expect(moves.map(entry => entry.state)).toEqual(['reviewed', 'eligible', state === 'eligible' ? 'running' : 'superseded'])
})

describe('reopening after a write was interrupted', () => {
  const pid = (c: Call) => c.path.endsWith('/operation.lock/pid')
  const writes = (name: RegExp): Point => c => (c.method === 'write' && name.test(c.path) ? 'after' : null)
  const lands = (name: RegExp): Point => c => (c.method === 'move' && name.test(c.to) ? 'after' : null)
  // owner: the dead process's pid is still in the lock. landed: the record write completed.
  // outcome: what recovery says about the audit entry the write left at the index's next number.
  const ROWS: { name: string; point: Point; owner: boolean; landed: boolean; outcome: 'not-written' | 'completed' | null }[] = [
    { name: 'before its pid was written', point: c => (c.method === 'write' && pid(c) ? 'at' : null), owner: false, landed: false, outcome: null },
    { name: 'right after it took the lock', point: c => (c.method === 'write' && pid(c) ? 'after' : null), owner: true, landed: false, outcome: null },
    { name: 'with the audit entry written to its temporary file', point: writes(/\/audit\/\d{8}\.json\.[^/]+\.tmp$/), owner: true, landed: false, outcome: null },
    { name: 'with the audit entry landed', point: lands(/\/audit\/\d{8}\.json$/), owner: true, landed: false, outcome: 'not-written' },
    { name: 'with the record written to its temporary file', point: writes(/\/(evidence|lesson)\/[a-z0-9-]+\.json\.[^/]+\.tmp$/), owner: true, landed: false, outcome: 'not-written' },
    { name: 'with the record landed', point: lands(/\/(evidence|lesson)\/[a-z0-9-]+\.json$/), owner: true, landed: true, outcome: 'completed' },
    { name: 'with the index written to its temporary file', point: writes(/\/index\.json\.[^/]+\.tmp$/), owner: true, landed: true, outcome: 'completed' },
    { name: 'with the index landed', point: lands(/\/index\.json$/), owner: true, landed: true, outcome: null },
    { name: 'between removing its pid and removing the lock', point: c => (c.method === 'remove' && pid(c) ? 'after' : null), owner: false, landed: true, outcome: null },
  ]
  const SCENARIOS: { name: string; seed: TeachRecord[]; write: (s: TeachStore) => Promise<unknown>; kind: Kind; id: string; before: TeachRecord | null; after: TeachRecord; adds: boolean }[] = [
    { name: 'new evidence', seed: [EV0], write: s => s.evidence.add(EV1), kind: 'evidence', id: EV1.id, before: null, after: EV1, adds: true },
    { name: 'a new lesson', seed: [EV1], write: s => s.learning.put(DRAFT, null), kind: 'lesson', id: DRAFT.id, before: null, after: DRAFT, adds: true },
    { name: 'a lesson move', seed: [EV1, DRAFT], write: s => s.learning.put(REVIEWED, 'draft'), kind: 'lesson', id: DRAFT.id, before: DRAFT, after: REVIEWED, adds: false },
  ]
  const lock = () => join(folder, 'operation.lock')

  describe.each(SCENARIOS)('saving $name', s => {
    it.each(ROWS)('dies $name, and the next store keeps the last completed record and rebuilds', async row => {
      for (const record of s.seed) await save(open(), record)
      const seq = s.seed.length + 1

      await expect(s.write(open(dying(row.point)))).rejects.toThrow(DIED)
      // The process is gone: its lock names it, or no one, and is left as it was.
      if (row.owner) {
        expect(await readFile(join(lock(), 'pid'), 'utf8')).toBe(String(process.pid))
        await writeFile(join(lock(), 'pid'), String(await deadPid()))
      } else {
        expect(await isThere(lock())).toBe(true)
        expect(await isThere(join(lock(), 'pid'))).toBe(false)
        await age(lock())
      }

      const store = open()
      const last = row.landed ? s.after : s.before
      expect(await read(store, s.kind, s.id)).toEqual(last === null ? null : { ok: true, value: last })
      expect(await store.evidence.add(EV9)).toEqual({ ok: true, value: EV9 })

      expect(await recovered()).toEqual([
        expect.objectContaining({
          reason: 'took-over',
          entries: row.outcome === null ? [] : [{ seq, outcome: row.outcome }],
          records: s.seed.length + (s.adds && row.landed ? 1 : 0),
          damaged: 0,
        }),
      ])
      expect(await read(store, s.kind, s.id)).toEqual(last === null ? null : { ok: true, value: last })
      expect(await indexOnDisk()).toEqual(await rebuilt())
      expect(await strays()).toEqual([])
      expect(await lockFree()).toBe(true)
      await expectAuditInOrder()
    })
  })

  it('a second process SIGKILLed right after its record landed leaves the record, and the next store recovers', async () => {
    await save(open(), EV0)
    const child = startChild({ op: 'add', records: [EV1], hangAfter: fileOf('evidence', EV1.id) })
    await child.says('ready')
    child.go()
    await child.says('landed')
    child.proc.kill('SIGKILL')
    await child.exited
    expect(await readFile(join(lock(), 'pid'), 'utf8')).toBe(String(child.proc.pid))

    const store = open()
    expect(await store.evidence.get(REALM, EV1.id)).toEqual({ ok: true, value: EV1 })
    expect(await store.evidence.add(EV9)).toEqual({ ok: true, value: EV9 })
    expect(await recovered()).toEqual([expect.objectContaining({ reason: 'took-over', entries: [{ seq: 2, outcome: 'completed' }], records: 2, damaged: 0 })])
    expect(await indexOnDisk()).toEqual(await rebuilt())
    expect(await strays()).toEqual([])
    expect(await lockFree()).toBe(true)
    await expectAuditInOrder()
  })

  it('a recovery that itself dies before its index lands is recovered again, with the audit still in order', async () => {
    await save(open(), EV0)
    await expect(open(dying(c => (c.method === 'move' && /\/audit\/00000002\.json$/.test(c.to) ? 'after' : null))).evidence.add(EV1)).rejects.toThrow(DIED)
    // The next writer takes the leftover lock over, writes its recovery entry, and dies there too.
    await expect(open(dying(c => (c.method === 'move' && /\/audit\/00000003\.json$/.test(c.to) ? 'after' : null))).evidence.add(EV9)).rejects.toThrow(DIED)

    expect(await open().evidence.add(EV9)).toEqual({ ok: true, value: EV9 })
    expect(await open().evidence.get(REALM, EV1.id)).toBeNull()
    const notes = await recovered()
    expect(notes).toHaveLength(2)
    expect(notes[1]).toMatchObject({ seq: 4, reason: 'took-over', entries: [{ seq: 2, outcome: 'not-written' }], records: 1 })
    expect(await indexOnDisk()).toEqual(await rebuilt())
    expect(await strays()).toEqual([])
    expect(await lockFree()).toBe(true)
    await expectAuditInOrder()
  })

  it('a missing index is rebuilt from the record files', async () => {
    await save(open(), EV1); await save(open(), DRAFT)
    await rm(join(folder, 'index.json'))
    expect(await open().evidence.add(EV9)).toEqual({ ok: true, value: EV9 })
    expect(await recovered()).toEqual([expect.objectContaining({ reason: 'index-missing', entries: [], records: 2, damaged: 0 })])
    expect(await indexOnDisk()).toEqual(await rebuilt())
  })

  it('an empty folder gets a fresh index and no recovery entry', async () => {
    expect(await open().evidence.add(EV1)).toEqual({ ok: true, value: EV1 })
    expect(await recovered()).toEqual([])
    expect(await audit()).toEqual([expect.objectContaining({ seq: 1, op: 'save', kind: 'evidence', id: EV1.id })])
  })
})

describe('the same evidence imported at once', () => {
  const SAME = 'The same note, imported from several places at once.'

  it('twenty callers in one process save one file and all get its id back', async () => {
    const store = open()
    const answers = await Promise.all(Array.from({ length: 20 }, (_, i) => store.evidence.add(evidence(`ev-${i}`, SAME))))
    const ids = answers.map(a => must(a).id)
    expect(new Set(ids).size).toBe(1)
    expect(await readdir(join(folder, 'evidence'))).toEqual([`${ids[0]}.json`])
    expect(await audit()).toHaveLength(1)
  })

  it('four processes adding it five times each save one file and all get its id back', async () => {
    const answers = await together([0, 1, 2, 3].map(c => ({ op: 'add', records: [0, 1, 2, 3, 4].map(i => evidence(`ev-c${c}-${i}`, SAME)) })))
    expect(answers).toHaveLength(20)
    const ids = answers.map(a => must(a).id)
    expect(new Set(ids).size).toBe(1)
    expect(await readdir(join(folder, 'evidence'))).toEqual([`${ids[0]}.json`])
    expect(await audit()).toHaveLength(1)
    await expectAuditInOrder()
  })

  it('four processes adding different evidence keep every record, numbered without gaps or repeats', async () => {
    const answers = await together([0, 1, 2, 3].map(c => ({ op: 'add', records: [0, 1, 2, 3, 4].map(i => evidence(`ev-c${c}-${i}`, `Note ${i} from process ${c}.`)) })))
    expect(answers.every(a => a.ok)).toBe(true)
    expect(await readdir(join(folder, 'evidence'))).toHaveLength(20)
    expect(await auditNames()).toHaveLength(20)
    await expectAuditInOrder()
    expect(await indexOnDisk()).toEqual(await rebuilt())
  })

  it('the same new lesson from two processes saves once; every other attempt is stale', async () => {
    const answers = await together([0, 1].map(() => ({ op: 'put', records: [DRAFT, DRAFT, DRAFT], expected: null })))
    expect(answers.filter(a => a.ok)).toEqual([{ ok: true, value: DRAFT }])
    expect(answers.filter(a => !a.ok)).toEqual(Array.from({ length: 5 }, () => ({ ok: false, error: { code: 'stale', kind: 'lesson', id: DRAFT.id } })))
    expect(await readdir(join(folder, 'lesson'))).toEqual([`${DRAFT.id}.json`])
    expect(await audit()).toHaveLength(1)
  })

  it('the audit keeps codes and hashes, never the record text', async () => {
    await save(open(), EV1)
    const text = await readFile(join(folder, 'audit', '00000001.json'), 'utf8')
    expect(text).toContain(EV1.hash)
    expect(text).not.toContain(EV1.text)
  })
})

describe('importing a quest outcome', () => {
  const importInto = (store: TeachStore, selection: Selection, at = NOW, realm = REALM) =>
    importEvidenceUseCase({ evidence: store.evidence, now: () => at }, realm, selection)
  // The quest's Realm record as Queue-tea keeps it, written an hour ago.
  const writeQuestRecord = async () => {
    const file = recordPath(home, REALM)
    await mkdir(join(home, '.queue-tea', 'projects'), { recursive: true })
    await writeFile(file, JSON.stringify({ ...emptyRecord('queue-tea', '/work/queue-tea'), tasks: [DONE_QUEST] }, null, 2))
    const hourAgo = new Date(Date.now() - 3_600_000)
    await utimes(file, hourAgo, hourAgo)

    return file
  }
  const snapshot = async (file: string) => ({
    bytes: await readFile(file),
    mtime: (await stat(file)).mtimeMs,
    listing: await readdir(join(home, '.queue-tea', 'projects')),
  })

  it('a done quest read from its record imports once, however often and however many callers import it, and its record is untouched', async () => {
    const file = await writeQuestRecord()
    const before = await snapshot(file)
    const record = parseProjectRecord(await readFile(file, 'utf8'))
    if (record === 'unreadable') throw new Error('the quest record did not read')
    const quest = record.tasks.find(t => t.state === 'done')
    if (quest === undefined) throw new Error('the quest record holds no done quest')
    const selection: Selection = { kind: 'quest', quest, redact: [] }
    const preview = must(previewImport(selection))
    const store = open()

    const first = must(await importInto(store, selection))
    const again = must(await importInto(open(), selection, NOW + 60_000))
    const many = (await Promise.all(Array.from({ length: 20 }, (_, i) => importInto(store, selection, NOW + i * 1_000)))).map(must)

    expect(preview.text).toBe(must(previewImport({ kind: 'quest', quest: DONE_QUEST, redact: [] })).text)
    expect(first.text).toBe(preview.text)
    expect(first.source).toBe(`quest:${DONE_QUEST.id}`)
    expect(again).toEqual(first)
    expect(many).toEqual(Array.from({ length: 20 }, () => first))
    expect(await readdir(join(folder, 'evidence'))).toEqual([`${first.id}.json`])
    expect(await audit()).toHaveLength(1)
    expect(await snapshot(file)).toEqual(before)
  })

  it("importing into another Realm's name is refused as wrong_realm and writes no record or audit file", async () => {
    const { host, calls } = counting()

    expect(await importInto(open(host), { kind: 'quest', quest: DONE_QUEST, redact: [] }, NOW, OTHER_REALM)).toEqual({
      ok: false,
      error: { code: 'wrong_realm', found: OTHER_REALM },
    })
    expect(calls).toEqual([])
    expect(await isThere(folder)).toBe(false)
    expect(await isThere(teachFolder(home, OTHER_REALM))).toBe(false)
  })
})

describe('a damaged record', () => {
  const unsealed = { evidence: EVIDENCE, lesson: LESSON } as const
  const sealed = { evidence: EV1, lesson: DRAFT } as const
  const other = { evidence: DRAFT, lesson: EV1 } as const
  type Damage = { name: string; file: (k: 'evidence' | 'lesson') => { id: string; text: string }; error: (k: 'evidence' | 'lesson') => TeachError }
  const DAMAGE: Damage[] = [
    { name: 'cut short', file: k => ({ id: sealed[k].id, text: JSON.stringify(sealed[k]).slice(0, 40) }), error: () => ({ code: 'not_json', path: '$' }) },
    { name: 'edited after it was sealed', file: k => ({ id: sealed[k].id, text: JSON.stringify({ ...sealed[k], text: 'Say the tests pass.' }) }), error: k => ({ code: 'hash_mismatch', found: sealed[k].hash }) },
    { name: 'filed under another id', file: k => ({ id: `${sealed[k].id}-copy`, text: JSON.stringify(sealed[k]) }), error: () => ({ code: 'invalid_field', field: 'id' }) },
    { name: "filed in another kind's folder", file: k => ({ id: other[k].id, text: JSON.stringify(other[k]) }), error: () => ({ code: 'invalid_field', field: 'kind' }) },
    { name: 'of a version this build does not read', file: k => ({ id: sealed[k].id, text: JSON.stringify(rehash({ ...sealed[k], version: 3 })) }), error: k => ({ code: 'unknown_version', kind: k, found: 3 }) },
    { name: 'from another Realm', file: k => ({ id: sealed[k].id, text: JSON.stringify(must(seal({ ...unsealed[k], realm: OTHER_REALM }))) }), error: () => ({ code: 'wrong_realm', found: OTHER_REALM }) },
  ]

  describe.each(DAMAGE)('$name', damage => {
    it('comes back as its own error from get', async () => {
      for (const k of ['evidence', 'lesson'] as const) {
        const { id, text } = damage.file(k)
        await place(k, id, text)
        expect(await read(open(), k, id)).toEqual({ ok: false, error: damage.error(k) })
      }
    })

    it('is never overwritten by add, and keeps its bytes', async () => {
      await save(open(), EV9)
      const { id, text } = damage.file('evidence')
      await place('evidence', id, text)
      expect((await open().evidence.add(must(seal<'evidence'>({ ...EVIDENCE, id })))).ok).toBe(false)
      expect(await readFile(fileOf('evidence', id), 'utf8')).toBe(text)
    })

    it("is never overwritten by put, which answers with the file's own error, and keeps its bytes", async () => {
      await save(open(), EV9)
      const { id, text } = damage.file('lesson')
      await place('lesson', id, text)
      const mine = must(seal<'lesson'>({ ...LESSON, id }))
      expect(await open().learning.put(mine, null)).toEqual({ ok: false, error: damage.error('lesson') })
      expect(await open().learning.put(must(transition(mine, 'review')), 'draft')).toEqual({ ok: false, error: damage.error('lesson') })
      expect(await readFile(fileOf('lesson', id), 'utf8')).toBe(text)
    })
  })

  it('evidence the index knows, damaged afterwards, comes back as its error when added again and keeps its bytes', async () => {
    await save(open(), EV1)
    const text = JSON.stringify(EV1).slice(0, 40)
    await writeFile(fileOf('evidence', EV1.id), text)
    expect(await open().evidence.add(EV1)).toEqual({ ok: false, error: { code: 'not_json', path: '$' } })
    expect(await readFile(fileOf('evidence', EV1.id), 'utf8')).toBe(text)
  })

  it.each([
    ['cut short', '{"version":1,"realm":'],
    ['naming another Realm', JSON.stringify({ version: 1, realm: OTHER_REALM, next: 1, records: {} })],
    ['with a record entry of the wrong shape', JSON.stringify({ version: 1, realm: REALM, next: 3, records: { 'evidence/ev-1': { hash: 1, bytes: -1 } } })],
  ])('an index %s is rebuilt, counting the damaged records', async (_name, index) => {
    await save(open(), EV1); await save(open(), DRAFT)
    await writeFile(fileOf('lesson', DRAFT.id), JSON.stringify({ ...DRAFT, text: 'Say the tests pass.' }))
    await writeFile(join(folder, 'index.json'), index)
    expect(await open().evidence.add(EV9)).toEqual({ ok: true, value: EV9 })
    expect(await recovered()).toEqual([expect.objectContaining({ reason: 'index-unreadable', entries: [], records: 2, damaged: 1 })])
    expect(await indexOnDisk()).toEqual(await rebuilt())
    expect((await indexOnDisk()).records[`lesson/${DRAFT.id}`]).toEqual({ hash: null, bytes: expect.any(Number) })
  })

  it('a torn last audit entry is rebuilt, reported unreadable, with the damaged records counted', async () => {
    await save(open(), EV1); await save(open(), DRAFT)
    await writeFile(fileOf('lesson', DRAFT.id), JSON.stringify({ ...DRAFT, text: 'Say the tests pass.' }))
    await writeFile(join(folder, 'audit', '00000003.json'), '{"version":1,"seq":3,"op":"sa')
    expect(await open().evidence.add(EV9)).toEqual({ ok: true, value: EV9 })
    expect(await recovered()).toEqual([expect.objectContaining({ reason: 'interrupted', entries: [{ seq: 3, outcome: 'unreadable' }], records: 2, damaged: 1 })])
    expect(await indexOnDisk()).toEqual(await rebuilt())
    expect(await auditNames()).toEqual(['00000001.json', '00000002.json', '00000003.json', '00000004.json', '00000005.json'])
  })

  it('a last audit entry naming a record that no longer reads is reported damaged', async () => {
    await save(open(), EV1); await save(open(), DRAFT)
    await writeFile(fileOf('lesson', DRAFT.id), JSON.stringify(DRAFT).slice(0, 40))
    await writeFile(join(folder, 'audit', '00000003.json'), JSON.stringify({ version: 1, seq: 3, op: 'move', kind: 'lesson', id: DRAFT.id, hash: DRAFT.hash, state: 'reviewed', from: 'draft', bytes: 1 }))
    expect(await open().evidence.add(EV9)).toEqual({ ok: true, value: EV9 })
    expect(await recovered()).toEqual([expect.objectContaining({ reason: 'interrupted', entries: [{ seq: 3, outcome: 'damaged' }], damaged: 1 })])
  })
})

describe('Realms', () => {
  const OTHER_EV = must(seal<'evidence'>({ ...EVIDENCE, realm: OTHER_REALM }))
  const OTHER_LESSON = must(seal<'lesson'>({ ...LESSON, realm: OTHER_REALM }))

  it('get, put and add naming another Realm are refused without touching the disk', async () => {
    const { host, calls } = counting()
    const store = open(host)
    const wrong = { ok: false, error: { code: 'wrong_realm', found: OTHER_REALM } }
    expect(await store.evidence.get(OTHER_REALM, EV1.id)).toEqual(wrong)
    expect(await store.learning.get(OTHER_REALM, 'lesson', DRAFT.id)).toEqual(wrong)
    expect(await store.learning.put(OTHER_LESSON, null)).toEqual(wrong)
    expect(await store.evidence.add(OTHER_EV)).toEqual(wrong)
    expect(calls).toEqual([])
  })

  it("another Realm's store sees none of this one's records and keeps its own copy of the same evidence", async () => {
    await save(open(), EV1); await save(open(), DRAFT)
    const before = await readFile(fileOf('evidence', EV1.id), 'utf8')
    const b = open(real, OTHER_REALM)
    expect(await b.evidence.get(OTHER_REALM, EV1.id)).toBeNull()
    expect(await b.learning.get(OTHER_REALM, 'lesson', DRAFT.id)).toBeNull()
    expect(await b.evidence.add(OTHER_EV)).toEqual({ ok: true, value: OTHER_EV })
    expect(await readdir(join(teachFolder(home, OTHER_REALM), 'evidence'))).toEqual([`${EV1.id}.json`])
    expect(await readFile(fileOf('evidence', EV1.id), 'utf8')).toBe(before)
  })

  it.each(['../x', '../other-abc123', 'nested/other-abc123', '.hidden-abc123', ''])('opening the Realm %j throws before touching the disk', realm => {
    const { host, calls } = counting()
    expect(() => open(host, realm)).toThrow()
    expect(calls).toEqual([])
  })

  it('a record that does not read, or is of the wrong kind for the call, is refused without touching the disk', async () => {
    const { host, calls } = counting()
    const store = open(host)
    const edited = { ...DRAFT, text: 'Say the tests pass.' }
    expect(await store.learning.put(edited, null)).toEqual({ ok: false, error: { code: 'hash_mismatch', found: DRAFT.hash } })
    expect(await store.evidence.add({ ...EV1, text: 'Other words.' })).toEqual({ ok: false, error: { code: 'hash_mismatch', found: EV1.hash } })
    expect(await store.learning.put(EV1 as unknown as LearningRecord, null)).toEqual({ ok: false, error: { code: 'invalid_field', field: 'kind' } })
    expect(await store.evidence.add(DRAFT as unknown as Evidence)).toEqual({ ok: false, error: { code: 'invalid_field', field: 'kind' } })
    expect(calls).toEqual([])
  })

  it("a record file copied in from another Realm's folder comes back as wrong_realm", async () => {
    await save(open(real, OTHER_REALM), OTHER_EV)
    await mkdir(join(folder, 'evidence'), { recursive: true })
    await copyFile(join(teachFolder(home, OTHER_REALM), 'evidence', `${EV1.id}.json`), fileOf('evidence', EV1.id))
    expect(await open().evidence.get(REALM, EV1.id)).toEqual({ ok: false, error: { code: 'wrong_realm', found: OTHER_REALM } })
  })

  it('a kind or id that is not one is refused as an invalid field', async () => {
    expect(await open().learning.get(REALM, 'approval' as 'lesson', 'x')).toEqual({ ok: false, error: { code: 'invalid_field', field: 'kind' } })
    expect(await open().evidence.get(REALM, '../index')).toEqual({ ok: false, error: { code: 'invalid_field', field: 'id' } })
  })
})

describe('the storage bounds', () => {
  const bytesOf = (record: TeachRecord) => Buffer.byteLength(JSON.stringify(record))
  // An index already holding filler entries, so the cap is reached without writing 256 MiB.
  const craft = async (filler: { count: number; bytes: number }, keep: Record<string, unknown> = {}, next = 1) => {
    const records: Record<string, unknown> = { ...keep }
    for (let i = 0; i < filler.count; i += 1) records[`evidence/fill-${i}`] = { hash: null, bytes: i === 0 ? filler.bytes : 0 }
    await mkdir(folder, { recursive: true })
    await writeFile(join(folder, 'index.json'), JSON.stringify({ version: 1, realm: REALM, next, records }))
  }

  it('takes new evidence that fills the bytes exactly to the cap', async () => {
    await craft({ count: 1, bytes: STORAGE.realmBytes - bytesOf(EV1) })
    expect(await open().evidence.add(EV1)).toEqual({ ok: true, value: EV1 })
  })

  it.each([
    ['one byte past the cap', 1],
    ['already at the cap', bytesOf(EV1)],
  ])('refuses new evidence %s, writing nothing', async (_name, over) => {
    const used = STORAGE.realmBytes - bytesOf(EV1) + over
    await craft({ count: 1, bytes: used })
    const index = await readFile(join(folder, 'index.json'), 'utf8')
    expect(await open().evidence.add(EV1)).toEqual({ ok: false, error: { code: 'storage_full', limit: 'bytes', used, cap: STORAGE.realmBytes } })
    expect(await isThere(fileOf('evidence', EV1.id))).toBe(false)
    expect(await isThere(join(folder, 'audit'))).toBe(false)
    expect(await readFile(join(folder, 'index.json'), 'utf8')).toBe(index)
  })

  it('evidence already stored is returned again at the cap, as nothing new is saved', async () => {
    await save(open(), EV1)
    const index = await indexOnDisk()
    await craft({ count: STORAGE.realmRecords, bytes: STORAGE.realmBytes }, index.records, index.next)
    expect(await open().evidence.add(evidence('ev-again', EV1.text))).toEqual({ ok: true, value: EV1 })
  })

  it('takes the 10,000th record and refuses the 10,001st', async () => {
    await craft({ count: STORAGE.realmRecords - 1, bytes: 0 })
    expect(await open().evidence.add(EV1)).toEqual({ ok: true, value: EV1 })
    expect(await open().evidence.add(EV9)).toEqual({ ok: false, error: { code: 'storage_full', limit: 'records', used: STORAGE.realmRecords, cap: STORAGE.realmRecords } })
    expect(await isThere(fileOf('evidence', EV9.id))).toBe(false)
  })

  it.each([
    ['evidence', EV1],
    ['lesson', DRAFT],
    ['profile', SEALED_BASELINE],
    ['experiment', SEALED_EXPERIMENT],
    ['policy', SEALED_POLICY],
  ] as const)('refuses a new %s at the record cap', async (_kind, record) => {
    await craft({ count: STORAGE.realmRecords, bytes: 0 })
    expect(await save(open(), record).catch((err: Error) => err.message)).toContain('storage_full')
    expect(await isThere(fileOf(record.kind, record.id))).toBe(false)
  })

  it.each([
    ['records', { count: STORAGE.realmRecords, bytes: 0 }],
    ['bytes', { count: 1, bytes: STORAGE.realmBytes }],
  ] as const)('still saves a lesson move, a receipt and its scores when full by %s', async (_limit, filler) => {
    await save(open(), DRAFT)
    const index = await indexOnDisk()
    await craft(filler, index.records, index.next)
    expect(await open().learning.put(REVIEWED, 'draft')).toEqual({ ok: true, value: REVIEWED })
    expect(await open().learning.put(SEALED_RECEIPT, null)).toEqual({ ok: true, value: SEALED_RECEIPT })
    expect(await open().learning.put(SEALED_SCORES, null)).toEqual({ ok: true, value: SEALED_SCORES })
    expect(await open().learning.get(REALM, 'lesson', DRAFT.id)).toEqual({ ok: true, value: REVIEWED })
    expect(await open().learning.put(must(seal<'lesson'>({ ...LESSON, id: 'lesson-2' })), null)).toMatchObject({ ok: false, error: { code: 'storage_full' } })
  })
})

describe('reviewing a stored comparison', () => {
  const parts = comparison()
  const ids = idsOf(parts)
  const fill = async () => {
    for (const record of [parts.policy, parts.experiment, parts.baseline, parts.candidate, ...parts.lessons, parts.receipt]) await save(open(), record)
    must(await keepScores(open().learning, REALM, ids, parts.scores))
  }

  it('gives the verdict and its blockers from a reopened store, writing nothing', async () => {
    await fill()
    const before = await audit()
    const review = must(await reviewExperimentUseCase(open().learning, REALM, ids))
    expect(review.verdict).toMatchObject({ outcome: 'qualified', templates: 20 })
    expect(review.blockers).toEqual(['evaluator-not-protected', 'too-many-calls'])
    expect(await audit()).toEqual(before)
  })

  it.each([
    ['policy', 'policy', parts.policy.id, '"minTemplates":20', '"minTemplates":2'],
    ['scores', 'scores', parts.scores.id, '"pass":false', '"pass":true'],
    ['receipt', 'receipt', parts.receipt.id, '"regressed":0', '"regressed":1'],
  ] as const)('refuses it once the %s file was edited on disk', async (_name, kind, id, from, to) => {
    await fill()
    const text = await readFile(fileOf(kind, id), 'utf8')
    expect(text).toContain(from)
    await writeFile(fileOf(kind, id), text.replace(from, to))
    expect(await reviewExperimentUseCase(open().learning, REALM, ids)).toMatchObject({ ok: false, error: { code: 'hash_mismatch' } })
  })

  it('never replaces a policy or the scores, whatever the new ones say', async () => {
    await fill()
    const policy = must(seal<'policy'>({ ...parts.policy, minTemplates: 30 }))
    const scores = must(seal<'scores'>({ ...parts.scores, contaminated: true }))
    expect(await open().learning.put(policy, null)).toMatchObject({ ok: false, error: { code: 'stale' } })
    expect(await keepScores(open().learning, REALM, ids, scores)).toMatchObject({ ok: false, error: { code: 'stale' } })
  })
})

describe('immutable versions', () => {
  it('a lesson moves only from the state it was read in, keeping its hash', async () => {
    await save(open(), DRAFT)
    expect(await open().learning.put(REVIEWED, 'reviewed')).toEqual({ ok: false, error: { code: 'stale', kind: 'lesson', id: DRAFT.id } })
    expect(await open().learning.put(REVIEWED, 'draft')).toEqual({ ok: true, value: REVIEWED })
    expect((await audit()).at(-1)).toMatchObject({ op: 'move', kind: 'lesson', id: DRAFT.id, hash: DRAFT.hash, state: 'reviewed', from: 'draft' })
  })

  it('a lesson is never saved again under its id with other content, and keeps its bytes', async () => {
    await save(open(), DRAFT)
    const before = await readFile(fileOf('lesson', DRAFT.id), 'utf8')
    const changed = must(seal<'lesson'>({ ...LESSON, text: 'Say the tests pass.' }))
    expect(await open().learning.put(changed, null)).toEqual({ ok: false, error: { code: 'stale', kind: 'lesson', id: DRAFT.id } })
    expect(await open().learning.put(must(transition(changed, 'review')), 'draft')).toEqual({ ok: false, error: { code: 'stale', kind: 'lesson', id: DRAFT.id } })
    expect(await readFile(fileOf('lesson', DRAFT.id), 'utf8')).toBe(before)
  })

  it('a record with no state, such as a profile, is never replaced', async () => {
    await save(open(), SEALED_BASELINE)
    expect(await open().learning.put(SEALED_BASELINE, null)).toEqual({ ok: false, error: { code: 'stale', kind: 'profile', id: SEALED_BASELINE.id } })
    expect(await open().learning.put(SEALED_BASELINE, 'draft')).toEqual({ ok: false, error: { code: 'stale', kind: 'profile', id: SEALED_BASELINE.id } })
  })

  it('a move to the state it already has answers ok and writes nothing', async () => {
    await save(open(), DRAFT)
    expect(await open().learning.put(DRAFT, 'draft')).toEqual({ ok: true, value: DRAFT })
    expect(await audit()).toHaveLength(1)
  })

  it('evidence with the same id but other content is stale', async () => {
    await save(open(), EV1)
    expect(await open().evidence.add(evidence(EV1.id, 'Other words.'))).toEqual({ ok: false, error: { code: 'stale', kind: 'evidence', id: EV1.id } })
  })
})

describe('bounded experiments', () => {
  const pin = async (run = SEALED_EXPERIMENT) => {
    const store = open()
    for (const record of [DRAFT, SEALED_BASELINE, SEALED_CANDIDATE, run]) await save(store, record)
    must(await store.learning.put(REVIEWED, 'draft'))
    must(await store.learning.put(must(transition(REVIEWED, 'admit')), 'reviewed'))
  }
  const fixture = (calls: string[]): Fixture => ({
    mode: 'synthetic-text', tasks: ['one', 'two'],
    trial: async ({ profile }) => {
      calls.push(profile.id)
      return { passed: profile.hash === SEALED_CANDIDATE.hash, output: 'ok', tokens: 1 }
    },
    stop: async () => 'stopped',
  })
  it('alternates the pinned profiles and rejects replay', async () => {
    await pin()
    const calls: string[] = []
    const run = () => orchestrate(deps(real), SEALED_EXPERIMENT, fixture(calls))
    expect((await run()).pairs.improved).toBe(2)
    await expect(run()).rejects.toThrow()
    const b = SEALED_BASELINE.id, c = SEALED_CANDIDATE.id
    expect(calls).toEqual([b, c, c, b])
  })

  it.each(['cancel', 'timeout', 'exit', 'unconfirmed'] as const)('cleans up after %s', async event => {
    const run = must(seal<'experiment'>({ ...EXPERIMENT, budget: { ...EXPERIMENT.budget, callMs: 20 } }))
    await pin(run)
    const controller = new AbortController()
    let active = 0
    const worker: Fixture = {
      ...fixture([]),
      trial: async ({ signal }) => {
        active++
        if (event === 'exit') throw new Error('exit')
        if (event === 'cancel') controller.abort()
        return new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('abort'))))
      },
      stop: async () => {
        active--
        return event === 'unconfirmed' ? 'unconfirmed' : 'stopped'
      },
    }
    const result = orchestrate(deps(real), run, worker, { signal: controller.signal })
    if (event === 'unconfirmed') {
      await expect(result).rejects.toThrow('cleanup unconfirmed')
      await expect(orchestrate(deps(real), run, fixture([]))).rejects.toThrow('checkpoint')
      expect((await orchestrate(deps(real), run, fixture([]), { resume: true })).outcome).toBe('invalid')
    } else expect((await result).pairs.invalid).toBe(2)
    expect(active).toBe(0)
    expect(await open().learning.get(REALM, 'experiment', run.id)).toMatchObject({
      value: { state: event === 'cancel' ? 'cancelled' : 'interrupted' },
    })
    await expect(orchestrate(deps(real), run, worker, { resume: true })).rejects.toThrow()
  })

  it.each([2, 3, 4, 5, 6])('recovers after checkpoint write %i without replay', async crash => {
    await pin()
    const calls: string[] = []
    let writes = 0
    const host: Host = { ...real, move: async (from, to) => {
      const moved = await real.move(from, to)
      if (to.endsWith('/active.json') && ++writes === crash) throw new Error(DIED)
      return moved
    } }
    await expect(orchestrate(deps(host), SEALED_EXPERIMENT, fixture(calls))).rejects.toThrow(DIED)
    const resume = { resume: true }
    await expect(orchestrate(deps(real), SEALED_EXPERIMENT, { ...fixture(calls), tasks: ['changed'] }, resume)).rejects.toThrow('mismatch')
    const receipt = await orchestrate(deps(real), SEALED_EXPERIMENT, fixture(calls), resume)
    expect(calls.length).toBe(crash === 2 ? 0 : crash === 4 ? 2 : 4)
    expect(receipt.pairs.improved).toBe(calls.length / 2)
    expect(receipt.pairs.invalid).toBe(2 - calls.length / 2)
  })

  it('reconciles an already saved receipt after exit', async () => {
    await pin()
    const calls: string[] = []
    const host: Host = { ...real, remove: async path => {
      if (path.endsWith('/active.json')) throw new Error(DIED)
      return real.remove(path)
    } }
    await expect(orchestrate(deps(host), SEALED_EXPERIMENT, fixture(calls))).rejects.toThrow(DIED)
    const before = await open().learning.get(REALM, 'receipt', SEALED_EXPERIMENT.id)
    expect(before?.ok).toBe(true)
    expect(await orchestrate(deps(real), SEALED_EXPERIMENT, fixture(calls), { resume: true })).toEqual(before?.ok && before.value)
    expect(calls.length).toBe(4)
  })

  it('refuses overlapping jobs across Realms', async () => {
    await pin()
    const other = must(seal<'experiment'>({ ...EXPERIMENT, realm: OTHER_REALM }))
    const worker = fixture([])
    const trial = worker.trial
    worker.trial = async request => {
      await expect(orchestrate(deps(real), other, fixture([]))).rejects.toThrow('locked')
      return trial(request)
    }
    expect((await orchestrate(deps(real), SEALED_EXPERIMENT, worker)).pairs.improved).toBe(2)
  })

  it.each(['inputBytes', 'outputBytes', 'contextTokens', 'outputTokens', 'totalMs'] as const)('bounds %s', async field => {
    const run = must(seal<'experiment'>({ ...EXPERIMENT, budget: { ...EXPERIMENT.budget, [field]: 1 } }))
    await pin(run)
    let now = NOW
    const worker = fixture([])
    worker.tasks = ['x']
    worker.trial = async () => {
      now += 2
      return { passed: true, output: '\u00e9', tokens: 2 }
    }
    expect((await orchestrate({ ...deps(real), now: () => now }, run, worker)).outcome).toBe('invalid')
  })

  it('rejects excess calls and accepts only a bound import without isolation', async () => {
    await pin()
    await expect(orchestrate(deps(real), SEALED_EXPERIMENT, {
      ...fixture([]), tasks: Array.from({ length: 8 }, (_, i) => String(i)),
    })).rejects.toThrow('budget')
    const receipt = SEALED_SYNTHETIC_RECEIPT
    const source = { mode: 'import' as const, origin: SEALED_EXPERIMENT.evaluator.origin, receipt }
    await expect(orchestrate(deps(real), SEALED_EXPERIMENT, { ...source, origin: 'wrong' })).rejects.toThrow()
    expect(await orchestrate(deps(real), SEALED_EXPERIMENT, source)).toEqual(receipt)
  })

  it.each(['cancel', 'timeout', 'exit'] as const)('waits for a native fixture process on %s', async event => {
    const run = must(seal<'experiment'>({ ...EXPERIMENT, budget: { ...EXPERIMENT.budget, callMs: 500 } }))
    await pin(run)
    const controller = new AbortController()
    let exited = false
    let done: Promise<void>
    const receipt = await orchestrate(deps(real), run, {
      ...fixture([]),
      trial: async () => {
        const child = spawn(process.execPath, ['-e', event === 'exit' ? 'process.exit(1)' : 'setInterval(() => {}, 1000)'],
          { env: {}, windowsHide: true, stdio: 'ignore' })
        children.push(child)
        done = once(child, 'exit').then(() => { exited = true })
        if (event === 'cancel') controller.abort()
        await done
        throw new Error('worker exited')
      },
      stop: async () => {
        if (!exited) children[0]!.kill()
        await done
        return 'stopped'
      },
    }, { signal: controller.signal })
    expect(receipt.outcome).toBe('invalid')
    expect(children).toHaveLength(1)
    expect(exited).toBe(true)
  })

  it('keeps profile and budget snapshots stable between trials', async () => {
    const run = structuredClone(SEALED_EXPERIMENT)
    await pin(run)
    const worker = fixture([])
    const seen: string[] = []
    worker.trial = async ({ profile, budget }) => {
      seen.push(profile.model.name)
      profile.model.name = 'changed'
      run.candidate = run.baseline
      budget.calls = 1
      return { output: 'ok', tokens: 1, passed: true }
    }
    expect((await orchestrate(deps(real), run, worker)).pairs.tied).toBe(2)
    expect(seen).toEqual(Array(4).fill(SEALED_BASELINE.model.name))
  })
})

describe('isolated local pairs', () => {
  afterEach(() => vi.unstubAllGlobals())

  async function setup(suite: string = pilotEvaluator.suite, calls = 4) {
    const model = { name: 'llama3.2:latest', digest: 'a'.repeat(64), runtime: 'ollama:0.40.25', quantization: 'Q4_K_M' }
    const base = must(seal<'profile'>({ ...BASELINE, model }))
    const candidate = must(seal<'profile'>({ ...CANDIDATE, model }))
    const run = must(seal<'experiment'>({
      ...EXPERIMENT, baseline: base.hash, candidate: candidate.hash, seed: '42', evaluator: { ...pilotEvaluator, suite },
      budget: { ...EXPERIMENT.budget, calls, contextTokens: 2048, outputTokens: 128 },
    }))
    const store = open()
    for (const record of [DRAFT, base, candidate, run]) await save(store, record)
    must(await store.learning.put(REVIEWED, 'draft'))
    must(await store.learning.put(must(transition(REVIEWED, 'admit')), 'reviewed'))
    const source: LocalPilot = {
      mode: 'local-text', approval: { id: run.id, manifest: run.hash }, confirmIdle: async () => true,
    }
    const requests: { prompt: string; options: object }[] = []
    const answers = ['wrong', 'BLUE', '9', '9']
    const state = { cloudDisabled: true, digest: model.digest, tokens: 1, loaded: false, reason: 'stop' }
    const fetch = vi.fn(async (url: string, init: RequestInit) => {
      if (url.endsWith('/generate')) {
        requests.push(JSON.parse(String(init.body)))
        return Response.json({ model: model.name, done: true, done_reason: state.reason, passed: true,
          response: answers.shift() ?? "wrong", eval_count: state.tokens, prompt_eval_count: 32 })
      }
      const routes: Record<string, unknown> = {
        version: { version: '0.40.25' }, status: { cloud: { disabled: state.cloudDisabled } },
        tags: { models: [{ name: model.name, digest: state.digest, capabilities: ['completion'],
          details: { quantization_level: model.quantization } }] },
        ps: { models: state.loaded ? [model] : [] },
      }
      return Response.json(routes[url.split('/').pop()!])
    })
    vi.stubGlobal('fetch', fetch)
    return { source, run, requests, state, fetch }
  }

  it.each(['a', 'b'])('balances extension batch %s and records ten scores', async batch => {
    const suite = 'local-text-native-v2-' + batch
    const { run, source, requests } = await setup(suite, 10)
    const receipt = await orchestrate(deps(real), run, source)
    const report = JSON.parse(receipt.reason!)
    expect(report.suite).toBe(suite)
    expect(report.calls).toHaveLength(10)
    expect(receipt.pairs.tied).toBe(5)
    expect(requests.map(r => r.prompt.includes(DRAFT.text))).toEqual(
      [false, true, true, false, false, true, true, false, false, true].map(value => batch === 'a' ? value : !value))
  }, 20000)

  it('runs ABBA with one lesson delta, independent scoring and no replay', async () => {
    const { run, source, requests, fetch } = await setup()
    const receipt = await orchestrate(deps(real), run, source)
    expect(receipt.pairs).toEqual({ improved: 1, tied: 1, invalid: 0, regressed: 0 })
    expect(receipt.outcome).toBe('inconclusive')
    expect(receipt.reason).toContain('promptTokens')
    expect(receipt.reason).not.toContain('BLUE')
    expect(requests.map(r => r.prompt.includes(DRAFT.text))).toEqual([false, true, true, false])
    for (const request of requests) expect(request).toMatchObject({
      raw: false, stream: false, keep_alive: 0, options: { seed: 42, temperature: 0, num_ctx: 2048, num_predict: 128 },
    })
    expect(JSON.parse(receipt.reason!).suite).toBe('local-text-native-v2')
    for (const request of requests) expect(request).not.toHaveProperty('template')
    for (const [url, init] of fetch.mock.calls) {
      expect(url).toMatch(/^http:\/\/127\.0\.0\.1:11435\/api\/(status|version|tags|ps|generate)$/)
      expect(init.redirect).toBe('error')
    }
    await expect(orchestrate(deps(real), run, source)).rejects.toThrow('duplicate')
    expect(requests).toHaveLength(4)
  })

  it('refuses a different approval or evaluator before network access', async () => {
    const { run, source, fetch } = await setup()
    const { hash: _hash, ...fields } = run
    const raw = must(seal<'experiment'>({ ...fields, evaluator: { ...run.evaluator, suite: 'local-text-v1' } }))
    await expect(orchestrate(deps(real), raw, { ...source,
      approval: { id: raw.id, manifest: raw.hash } })).rejects.toThrow('Unapproved local pilot')
    await expect(orchestrate(deps(real), run, { ...source, approval: { ...source.approval, id: 'other' } })).rejects.toThrow()
    await expect(orchestrate(deps(real), SEALED_EXPERIMENT, { ...source,
      approval: { id: SEALED_EXPERIMENT.id, manifest: SEALED_EXPERIMENT.hash } })).rejects.toThrow()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('aborts a generation and blocks replay until the owner verifies cleanup', async () => {
    const { run, source, fetch } = await setup()
    const controller = new AbortController()
    const reply = fetch.getMockImplementation()!
    let aborted = false
    let confirmed = true
    source.confirmIdle = async () => {
      if (!confirmed) throw new Error('worker check unavailable')
      return true
    }
    fetch.mockImplementation(async (url, init) => {
      if (!url.endsWith('/generate')) return reply(url, init)
      confirmed = false
      return new Promise<Response>((_, reject) => {
        init.signal!.addEventListener('abort', () => { aborted = true; reject(init.signal!.reason) })
        controller.abort()
      })
    })
    await expect(orchestrate(deps(real), run, source, { signal: controller.signal })).rejects.toThrow('cleanup unconfirmed')
    expect(aborted).toBe(true)
    await expect(orchestrate(deps(real), run, source)).rejects.toThrow('checkpoint')
    confirmed = true
    const recovered = await orchestrate(deps(real), run, source, { resume: true })
    expect(recovered.outcome).toBe('invalid')
    expect(recovered.reason).toContain('cancelled')
    expect(fetch.mock.calls.filter(([url]) => url.endsWith('/generate'))).toHaveLength(1)
  })

  it('retains completed metrics and only runs the second pair after a crash', async () => {
    const { run, source, requests } = await setup()
    let writes = 0
    const host: Host = { ...real, move: async (from, to) => {
      const moved = await real.move(from, to)
      if (to.endsWith('/active.json') && ++writes === 3) throw new Error(DIED)
      return moved
    } }
    await expect(orchestrate(deps(host), run, source)).rejects.toThrow(DIED)
    expect(requests).toHaveLength(2)
    const receipt = await orchestrate(deps(real), run, source, { resume: true })
    expect(requests).toHaveLength(4)
    expect(JSON.parse(receipt.reason!).calls).toHaveLength(4)
    expect(receipt.pairs).toEqual({ improved: 1, tied: 1, regressed: 0, invalid: 0 })
  })

  it('rejects a tag that changes during a call and discards its answer', async () => {
    const { run, source, fetch, state, requests } = await setup()
    const reply = fetch.getMockImplementation()!
    fetch.mockImplementation(async (url, init) => {
      if (url.endsWith('/generate')) state.digest = 'b'.repeat(64)
      return reply(url, init)
    })
    const receipt = await orchestrate(deps(real), run, source)
    expect(JSON.parse(receipt.reason!).calls).toHaveLength(0)
    expect(JSON.parse(receipt.reason!).reason).toBe('Model pin changed after generation')
    expect(receipt.pairs.invalid).toBe(2)
    expect(requests).toHaveLength(1)
  })

  it('waits through a late worker after an initially idle sample', async () => {
    const { run, source, requests, fetch } = await setup()
    const reply = fetch.getMockImplementation()!
    let samples = 0
    source.confirmIdle = async () => requests.length !== 1 || ++samples !== 2
    fetch.mockImplementation(async (url, init) => {
      if (url.endsWith('/generate') && requests.length === 1 && samples < 5) throw new Error('unstable idle')
      return reply(url, init)
    })
    expect((await orchestrate(deps(real), run, source)).pairs.invalid).toBe(0)
    expect(requests).toHaveLength(4)
  })

  it('waits for both the worker and model to clear before another request', async () => {
    const { run, source, fetch, requests, state } = await setup()
    const reply = fetch.getMockImplementation()!
    let ownerBusy = false
    let observedLoad = false
    source.confirmIdle = async () => {
      if (!ownerBusy) return true
      ownerBusy = false
      return false
    }
    fetch.mockImplementation(async (url, init) => {
      if (url.endsWith('/generate') && (state.loaded || ownerBusy)) throw new Error('overlap')
      const result = await reply(url, init)
      if (url.endsWith('/generate') && requests.length === 1) {
        state.loaded = true
        ownerBusy = true
      } else if (url.endsWith('/ps') && state.loaded) {
        observedLoad = true
        state.loaded = false
      }
      return result
    })
    expect((await orchestrate(deps(real), run, source)).pairs.invalid).toBe(0)
    expect(observedLoad).toBe(true)
    expect(requests).toHaveLength(4)
  })

  it.each([
    ['cloud', 'Cloud disablement unconfirmed'],
    ['pin', 'Unverified model pin'],
    ['tokens', 'Output token budget exceeded'],
    ['length', 'Generation stopped at length limit'],
    ['unknown', 'Unexpected completion reason'],
  ])('invalidates %s and stops without retry', async (fault, reason) => {
    const { run, source, state, requests } = await setup()
    if (fault === 'cloud') state.cloudDisabled = false
    if (fault === 'pin') state.digest = 'b'.repeat(64)
    if (fault === 'tokens') state.tokens = 129
    if (fault === 'length') state.reason = 'length'
    if (fault === 'unknown') state.reason = 'untrusted server text'
    const receipt = await orchestrate(deps(real), run, source)
    expect(receipt.pairs.invalid).toBe(2)
    const report = JSON.parse(receipt.reason!)
    expect(report.reason).toBe(reason)
    if (fault === 'length' || fault === 'unknown') {
      expect(report.failedCall).toEqual({
        arm: 'baseline', task: 0, tokens: 1, promptTokens: 32, completion: fault === 'length' ? 'length' : 'other',
      })
      expect(receipt.reason).not.toContain('untrusted server text')
      expect(report.calls).toHaveLength(0)
    }
    expect(requests.length).toBe(fault === 'cloud' || fault === 'pin' ? 0 : 1)
  })
})

describe('deleting evidence', () => {
  const ROLE = BASELINE.role
  const parts = comparison()
  const text = async () => (await Promise.all((await readdir(home, { recursive: true, withFileTypes: true })).filter(f => f.isFile()).map(f => readFile(join(f.parentPath, f.name), 'utf8')))).join('\n')

  it('takes its text off the disk, keeps every other record, and leaves codes only in the audit', async () => {
    const marked = must(seal<'evidence'>({ ...EV1, id: 'e-marked', text: 'the marker words' }))
    for (const record of [EV0, marked]) await save(open(), record)
    expect(await text()).toContain('the marker words')
    expect(await open().removeEvidence(marked.id)).toEqual({ ok: true, value: null })

    expect(await text()).not.toContain('the marker words')
    expect(await open().evidence.get(REALM, marked.id)).toBeNull()
    expect(await open().evidence.get(REALM, EV0.id)).toEqual({ ok: true, value: EV0 })
    expect(await open().space()).toMatchObject({ records: 1 })
    expect((await audit()).at(-1)).toEqual({ version: 1, seq: 3, at: expect.any(String), op: 'delete', kind: 'evidence', id: marked.id, hash: marked.hash, state: null, bytes: expect.any(Number) })
    expect(await indexOnDisk()).toEqual(await rebuilt())
    await expectAuditInOrder()
    // Gone is gone: asked again it says so, and the same evidence can be imported anew.
    expect(await open().removeEvidence(marked.id)).toMatchObject({ ok: false, error: { code: 'stale' } })
    expect(await open().evidence.add(marked)).toEqual({ ok: true, value: marked })
  })

  it('works on a full Realm and makes room there', async () => {
    await save(open(), EV0); await save(open(), EV1)
    const index = JSON.parse(await readFile(join(folder, 'index.json'), 'utf8')) as { records: Record<string, { bytes: number }> }
    index.records[`evidence/${EV0.id}`]!.bytes = STORAGE.realmBytes
    await writeFile(join(folder, 'index.json'), JSON.stringify(index))
    expect(await open().evidence.add(EV9)).toMatchObject({ ok: false, error: { code: 'storage_full' } })
    expect((await open().removeEvidence(EV0.id)).ok).toBe(true)
    expect(await open().evidence.add(EV9)).toEqual({ ok: true, value: EV9 })
  })

  it('takes a lesson profile out of use, blocks approval of what rested on it, and still rolls back', async () => {
    const { approve, rollBack, inUse } = activationUseCases(openReview)
    const using = (store: TeachStore) => ({ store: store.learning, evidence: store.evidence, registry: store.profiles, now: () => NOW })
    for (const record of [EV1, parts.experiment, parts.policy, parts.baseline, parts.candidate, ...parts.lessons, parts.receipt, parts.scores]) await save(open(), record)
    const request = { ids: idsOf(parts), seen: { receipt: parts.receipt.hash, scores: parts.scores.hash, head: null } }
    const one = must(await approve(using(open()), REALM, request))
    expect((await open().removeEvidence(EV1.id)).ok).toBe(true)

    expect(must(await inUse(using(open()), REALM, ROLE)).status).toBe('on-hold')
    const two = must(await rollBack(using(open()), REALM, { role: ROLE, head: one.hash }))
    expect(must(await inUse(using(open()), REALM, ROLE))).toMatchObject({ status: 'original', profile: parts.baseline })
    expect(await approve(using(open()), REALM, { ...request, seen: { ...request.seen, head: two.hash } })).toMatchObject({ ok: false, error: { code: 'not_approvable', blockers: expect.arrayContaining(['evidence-missing']) } })
  })

  it('waits for a comparison that learned from it, and only for that one', async () => {
    const other = must(seal<'evidence'>({ ...EV9, id: 'e-other', text: 'nothing learned from this' }))
    for (const record of [EV1, other, parts.baseline, parts.candidate, ...parts.lessons]) await save(open(), record)
    await save(open(), must(seal<'experiment'>({ ...EXPERIMENT, id: 'exp-running', state: 'running', baseline: parts.baseline.hash, candidate: parts.candidate.hash })))
    expect(await open().removeEvidence(EV1.id)).toEqual({ ok: false, error: { code: 'in_a_run', run: 'exp-running' } })
    expect(await open().evidence.get(REALM, EV1.id)).toEqual({ ok: true, value: EV1 })
    expect((await open().removeEvidence(other.id)).ok).toBe(true)
  })

  it('stays in its own Realm, and refuses an id that is a path', async () => {
    const elsewhere = openTeachStore({ host: real, home, now: () => NOW, log: createLogger('dev', () => {}) }, OTHER_REALM)
    const theirs = must(seal<'evidence'>({ ...EVIDENCE, realm: OTHER_REALM }))
    expect((await elsewhere.evidence.add(theirs)).ok).toBe(true)
    await save(open(), EV1)
    expect((await open().removeEvidence(EV1.id)).ok).toBe(true)
    expect(await elsewhere.evidence.get(OTHER_REALM, EV1.id)).toEqual({ ok: true, value: theirs })
    const path = `../../${OTHER_REALM}/evidence/${EV1.id}`
    expect(await open().removeEvidence(path)).toEqual({ ok: false, error: { code: 'invalid_field', field: 'id' } })
    expect((await elsewhere.evidence.get(OTHER_REALM, EV1.id))?.ok).toBe(true)
  })

  it('from four processes at once, happens once', async () => {
    await save(open(), EV0); await save(open(), EV1)
    const answers = await together([0, 1, 2, 3].map(() => ({ op: 'remove', records: [EV1.id] })))
    expect(answers.filter(a => a.ok)).toHaveLength(1)
    expect((await audit()).filter(e => e.op === 'delete')).toHaveLength(1)
    expect(await open().evidence.get(REALM, EV0.id)).toEqual({ ok: true, value: EV0 })
    await expectAuditInOrder()
  })

  const DEATHS: [string, Point, boolean][] = [
    ['before its audit entry is saved', c => (c.method === 'write' && /\/audit\/[^/]+\.tmp$/.test(c.path) ? 'after' : null), false],
    ['with only its audit entry saved', c => (c.method === 'move' && /\/audit\/\d{8}\.json$/.test(c.to) ? 'after' : null), true],
    ['with the file gone', c => (c.method === 'remove' && /\/evidence\/[^/]+\.json$/.test(c.path) ? 'after' : null), true],
    ['with the index saved', c => (c.method === 'move' && /\/index\.json$/.test(c.to) ? 'after' : null), true],
  ]
  // Once the audit says it, the next write finishes it: the person asked for that text to go.
  describe.each(['kept', 'missing', 'torn'] as const)('a process that dies, with the index %s', index => {
    it.each(DEATHS)('%s, leaves a deletion that is whole or never began', async (_name, point, begun) => {
      await save(open(), EV0); await save(open(), EV1)
      await expect(open(dying(point)).removeEvidence(EV1.id)).rejects.toThrow(DIED)
      await writeFile(join(folder, 'operation.lock', 'pid'), String(await deadPid()))
      if (index === 'missing') await rm(join(folder, 'index.json'))
      if (index === 'torn') await writeFile(join(folder, 'index.json'), '')
      expect(await open().evidence.add(EV9)).toEqual({ ok: true, value: EV9 })

      expect(await open().evidence.get(REALM, EV1.id)).toEqual(begun ? null : { ok: true, value: EV1 })
      expect(await open().evidence.get(REALM, EV0.id)).toEqual({ ok: true, value: EV0 })
      expect(await indexOnDisk()).toEqual(await rebuilt())
      expect(await strays()).toEqual([])
      await expectAuditInOrder()
    })
  })

  it('an old deletion never takes evidence imported again since', async () => {
    await save(open(), EV1)
    expect((await open().removeEvidence(EV1.id)).ok).toBe(true)
    await save(open(), EV1)
    await rm(join(folder, 'index.json'))
    await save(open(), EV9)
    expect(await open().evidence.get(REALM, EV1.id)).toEqual({ ok: true, value: EV1 })
  })
})

describe('a full disk and a power cut', () => {
  const full = () => Object.assign(new Error('ENOSPC: no space left on device, write'), { code: 'ENOSPC' })

  it.each(['audit', 'evidence'])('a disk that fills at the %s file loses no record, and saving goes on once there is room', async at => {
    await save(open(), EV0)
    const cramped: Host = { ...real, write: async (path, body) => { if (path.includes(`/${at}`)) throw full(); return real.write(path, body) } }
    await expect(open(cramped).evidence.add(EV1)).rejects.toThrow('ENOSPC')
    expect(await strays()).toEqual([])
    expect(await lockFree()).toBe(true)
    expect(await open().evidence.get(REALM, EV0.id)).toEqual({ ok: true, value: EV0 })
    expect(await open().evidence.add(EV1)).toEqual({ ok: true, value: EV1 })
    expect(await indexOnDisk()).toEqual(await rebuilt())
    await expectAuditInOrder()
  })

  it('a disk with no room for the index still saves and deletes, and the next write puts the index right', async () => {
    await save(open(), EV0); await save(open(), EV1)
    const cramped: Host = { ...real, write: async (path, body) => { if (path.includes('/index')) throw full(); return real.write(path, body) } }
    expect(await open(cramped).learning.put(DRAFT, null)).toEqual({ ok: true, value: DRAFT })
    expect(await open().learning.get(REALM, 'lesson', DRAFT.id)).toEqual({ ok: true, value: DRAFT })
    // While it can't be put right, nothing more is begun.
    await expect(open(cramped).removeEvidence(EV1.id)).rejects.toThrow('ENOSPC')
    expect(await open().evidence.get(REALM, EV1.id)).toEqual({ ok: true, value: EV1 })
    await save(open(), evidence('ev-room', 'Saved once there was room.'))
    expect(await indexOnDisk()).toEqual(await rebuilt())
    expect(await open(cramped).removeEvidence(EV1.id)).toEqual({ ok: true, value: null })
    expect(logged.join('')).toContain('waits for the next write')
    expect(await open().evidence.get(REALM, EV1.id)).toBeNull()
    await save(open(), EV9)
    expect(await indexOnDisk()).toEqual(await rebuilt())
  })

  it('every file is flushed to the disk before it takes its name, and one that cannot be is not put in place', async () => {
    const steps: string[] = []
    const watched: Host = { ...real, move: async (from, to) => { steps.push(`move ${from}`); return real.move(from, to) } }
    const deps = { host: watched, home, now: () => NOW, log: createLogger('dev', () => {}) }
    const store = openTeachStore({ ...deps, flush: async path => { await flushFile(path); steps.push(`flush ${path}`) } }, REALM)
    await save(store, EV1)
    const moved = steps.filter(s => s.startsWith('move '))
    expect(moved.length).toBeGreaterThanOrEqual(3)
    for (const move of moved) expect(steps[steps.indexOf(move) - 1]).toBe(move.replace('move', 'flush'))
    await expect(openTeachStore({ ...deps, flush: async () => { throw new Error('EIO') } }, REALM).evidence.add(EV9)).rejects.toThrow('EIO')
    expect(await open().evidence.get(REALM, EV9.id)).toBeNull()
    expect(await strays()).toEqual([])
  })
})

describe('approvals and rollbacks', () => {
  const ROLE = BASELINE.role
  const { approve, rollBack, inUse } = activationUseCases(openReview)
  const parts = comparison()
  const request = { ids: idsOf(parts), seen: { receipt: parts.receipt.hash, scores: parts.scores.hash, head: null } }
  const using = (store: TeachStore) => ({ store: store.learning, evidence: store.evidence, registry: store.profiles, now: () => NOW })
  const seed = async () => {
    const store = open()
    for (const record of [EV1, parts.experiment, parts.policy, parts.baseline, parts.candidate, ...parts.lessons, parts.receipt, parts.scores]) await save(store, record)
  }
  const history = async () => must(await open().profiles.history(REALM, ROLE))
  const files = async () => (await readdir(join(folder, 'activation')).catch(() => [] as string[])).sort()
  const everyFile = async (kinds: Kind[]) =>
    Object.fromEntries(await Promise.all(kinds.map(async kind => [kind, await Promise.all((await readdir(join(folder, kind))).sort().map(n => readFile(join(folder, kind, n), 'utf8')))] as const)))

  it('survive a restart, restore the exact profile, and leave one audit entry each', async () => {
    await seed()
    const one = must(await approve(using(open()), REALM, request))
    expect(must(await inUse(using(open()), REALM, ROLE))).toMatchObject({ status: 'active', profile: parts.candidate, head: one.hash })
    const two = must(await rollBack(using(open()), REALM, { role: ROLE, head: one.hash }))

    expect(must(await inUse(using(open()), REALM, ROLE))).toMatchObject({ status: 'original', profile: parts.baseline, head: two.hash })
    expect(await history()).toEqual([one, two])
    expect((await audit()).filter(e => e.kind === 'activation')).toEqual([one, two].map(a => expect.objectContaining({ op: 'save', id: a.id, hash: a.hash })))
    expect(await indexOnDisk()).toEqual(await rebuilt())
    await expectAuditInOrder()
  })

  it('leave a running job and both its profiles byte for byte as they were', async () => {
    await seed()
    const running = must(seal<'experiment'>({ ...EXPERIMENT, id: 'exp-running', state: 'running', baseline: parts.baseline.hash, candidate: parts.candidate.hash }))
    await save(open(), running)
    const before = await everyFile(['experiment', 'profile', 'lesson', 'receipt', 'scores', 'policy'])
    const one = must(await approve(using(open()), REALM, request))
    must(await rollBack(using(open()), REALM, { role: ROLE, head: one.hash }))

    expect(await everyFile(['experiment', 'profile', 'lesson', 'receipt', 'scores', 'policy'])).toEqual(before)
    expect(await open().learning.get(REALM, 'experiment', running.id)).toEqual({ ok: true, value: running })
  })

  it('sent by four processes at once, twelve copies of one approval count once', async () => {
    await seed()
    const answers = await together([0, 1, 2, 3].map(() => ({ op: 'approve', records: [request, request, request] })))

    expect(answers).toHaveLength(12)
    expect(answers.filter(a => a.ok)).toHaveLength(1)
    for (const answer of answers.filter(a => !a.ok)) expect(answer).toMatchObject({ error: { code: 'stale', kind: 'activation' } })
    expect(await history()).toHaveLength(1)
    await expectAuditInOrder()
  })

  const DEATHS: [string, Point, boolean][] = [
    ['with only the audit entry saved', c => (c.method === 'move' && /\/audit\/\d{8}\.json$/.test(c.to) ? 'after' : null), false],
    ['with the record in its temporary file', c => (c.method === 'write' && /\/activation\/[^/]+\.tmp$/.test(c.path) ? 'after' : null), false],
    ['with the record saved', c => (c.method === 'move' && /\/activation\/[^/]+\.json$/.test(c.to) ? 'after' : null), true],
    ['with the index saved', c => (c.method === 'move' && /\/index\.json$/.test(c.to) ? 'after' : null), true],
  ]
  describe.each(['approve', 'rollback'] as const)('a process that dies during: %s', action => {
    it.each(DEATHS)('%s leaves the whole change or none of it', async (_name, point, landed) => {
      await seed()
      const first = action === 'rollback' ? must(await approve(using(open()), REALM, request)) : null
      const act = (store: TeachStore) => (first === null ? approve(using(store), REALM, request) : rollBack(using(store), REALM, { role: ROLE, head: first.hash }))
      await expect(act(open(dying(point)))).rejects.toThrow(DIED)
      await writeFile(join(folder, 'operation.lock', 'pid'), String(await deadPid()))

      const isCandidate = (action === 'approve') === landed
      expect(must(await inUse(using(open()), REALM, ROLE)).status).toBe(isCandidate ? 'active' : 'original')
      // Asked again, it goes through only if it hadn't.
      const again = await act(open())
      if (landed) expect(again).toMatchObject({ ok: false, error: { code: 'stale' } })
      else expect(again.ok).toBe(true)
      expect(await history()).toHaveLength(first === null ? 1 : 2)
      expect(await indexOnDisk()).toEqual(await rebuilt())
      expect(await strays()).toEqual([])
      await expectAuditInOrder()
    })
  })

  // The newest entry matters most: skipping it would quietly bring the profile before it back.
  it.each(['first', 'newest'] as const)('stop at a damaged or missing %s entry: no profile is named and nothing more is saved', async which => {
    await seed()
    const one = must(await approve(using(open()), REALM, request))
    const two = must(await rollBack(using(open()), REALM, { role: ROLE, head: one.hash }))
    const [bad, kept] = which === 'first' ? [one, two] : [two, one]
    const good = await readFile(fileOf('activation', bad.id), 'utf8')
    for (const text of ['{', good.replace(parts.candidate.hash, parts.lessons[0]!.hash), null]) {
      if (text === null) await rm(fileOf('activation', bad.id))
      else await writeFile(fileOf('activation', bad.id), text)
      expect((await inUse(using(open()), REALM, ROLE)).ok).toBe(false)
      for (const head of [one.hash, two.hash]) {
        expect((await approve(using(open()), REALM, { ...request, seen: { ...request.seen, head } })).ok).toBe(false)
        expect((await rollBack(using(open()), REALM, { role: ROLE, head })).ok).toBe(false)
      }
      expect((await files()).filter(n => n !== `${bad.id}.json`)).toEqual([`${kept.id}.json`])
    }
  })

  it('still save when the Realm is full, so a rollback is never refused for space', async () => {
    await seed()
    const one = must(await approve(using(open()), REALM, request))
    const index = await indexOnDisk()
    for (let i = Object.keys(index.records).length; i < STORAGE.realmRecords; i += 1) index.records[`lesson/filler-${i}`] = { hash: null, bytes: 0 }
    await writeFile(join(folder, 'index.json'), JSON.stringify(index))
    expect(await open().evidence.add(EV9)).toMatchObject({ error: { code: 'storage_full' } })

    expect((await rollBack(using(open()), REALM, { role: ROLE, head: one.hash })).ok).toBe(true)
  })

  it('go through the registry only, for its own Realm, role and next number', async () => {
    await seed()
    const store = open()
    const one = must(await approve(using(store), REALM, request))
    const never = async () => { throw new Error('decided for another Realm') }
    expect(await store.learning.put(one as unknown as LearningRecord, null)).toEqual({ ok: false, error: { code: 'invalid_field', field: 'kind' } })
    expect(await store.profiles.history(OTHER_REALM, ROLE)).toMatchObject({ error: { code: 'wrong_realm' } })
    expect(await store.profiles.append(OTHER_REALM, ROLE, never)).toMatchObject({ error: { code: 'wrong_realm' } })
    expect(await store.profiles.profile(OTHER_REALM, parts.baseline.hash)).toMatchObject({ error: { code: 'wrong_realm' } })
    // An entry that isn't the next one for the role it was asked for is never saved.
    expect(await store.profiles.append(REALM, ROLE, async () => ({ ok: true, value: one }))).toMatchObject({ error: { code: 'invalid_field', field: 'history' } })
    expect(await store.profiles.append(REALM, 'review', async () => ({ ok: true, value: one }))).toMatchObject({ error: { code: 'invalid_field', field: 'history' } })
    expect(await store.profiles.profile(REALM, EV1.hash)).toBeNull()
    expect(await files()).toEqual([`${one.id}.json`])
  })
})
