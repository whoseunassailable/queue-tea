import { randomUUID } from 'node:crypto'

import type { Host } from '../../../../../hooks/core/host/host'
import { ID_PATTERN, STORAGE, SUPPORTED_VERSIONS } from '../../../../../hooks/features/teach/domain/constants/limits'
import type { Activation, Kind, RecordOf } from '../../../../../hooks/features/teach/domain/entities/records'
import { fail, type Result, type TeachError } from '../../../../../hooks/features/teach/domain/entities/teach_error'
import type { EvidenceRepo } from '../../../../../hooks/features/teach/domain/repositories/evidence_repo'
import type { LearningStore } from '../../../../../hooks/features/teach/domain/repositories/learning_store'
import type { ProfileRegistry } from '../../../../../hooks/features/teach/domain/repositories/profile_registry'
import { activationPrefix, standing } from '../../../../../hooks/features/teach/domain/services/activation'
import { canonical } from '../../../../../hooks/features/teach/domain/services/canonical'
import { parseRecord } from '../../../../../hooks/features/teach/domain/services/parse'
import { isProjectKey } from '../../../../../hooks/shared/records/domain/services/realm_key'
import { withFolderLock } from '../../../core/folder_lock'
import type { Logger } from '../../../core/logger'
import { AUDIT_FILE, auditName, LOCK_WAIT_MS, teachFolder } from '../domain/constants'

// flush asks the disk to keep a file through a power cut. The app always passes it.
export type TeachStoreDeps = { host: Host; home: string; now: () => number; log: Logger; flush?: (path: string) => Promise<void> }
export type TeachStore = {
  evidence: EvidenceRepo
  learning: LearningStore
  profiles: ProfileRegistry
  // Every record of a kind that reads, in id order, and how many files don't.
  list: <K extends Kind>(kind: K) => Promise<{ records: RecordOf<K>[]; damaged: number }>
  // Every id a kind's files take, damaged ones included, so a new record never lands on one.
  ids: (kind: Kind) => Promise<string[]>
  // Deletes one piece of evidence, its text included. What it was drawn into
  // stays, and finds its source gone the next time it is checked.
  removeEvidence: (id: string) => Promise<Result<null>>
  // What the caps count, from the index.
  space: () => Promise<{ records: number; bytes: number }>
}

// What the index keeps per record file; hash is null when the file doesn't read.
type Entry = { hash: string | null; bytes: number }
type Index = { version: 1; realm: string; next: number; records: Record<string, Entry> }
// One audit entry: codes and hashes, never a record's text.
type Change = { op: 'save' | 'move' | 'delete'; kind: Kind; id: string; hash: string | null; state: string | null; from?: string; bytes: number }
type Outcome = 'completed' | 'not-written' | 'damaged' | 'unreadable'

const KINDS = Object.keys(SUPPORTED_VERSIONS) as Kind[]
const isKind = (kind: unknown): kind is Kind => typeof kind === 'string' && Object.hasOwn(SUPPORTED_VERSIONS, kind)
const stateOf = (record: object): string | null => ('state' in record && typeof record.state === 'string' ? record.state : null)
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

const sameButState = (a: object, b: object): boolean => {
  const x = canonical({ ...a, state: null })
  const y = canonical({ ...b, state: null })

  return x.ok && y.ok && x.value === y.value
}

const isIndex = (v: unknown, realm: string): v is Index =>
  isObject(v) &&
  v.version === 1 &&
  v.realm === realm &&
  Number.isInteger(v.next) &&
  (v.next as number) >= 1 &&
  isObject(v.records) &&
  Object.values(v.records).every(e => isObject(e) && (e.hash === null || typeof e.hash === 'string') && Number.isInteger(e.bytes) && (e.bytes as number) >= 0)

// One Realm's evidence and learning records on disk, under one lock, index and audit.
// Every write goes audit entry, then record, then index, each a temporary file
// renamed into place: an audit entry past the index marks an unfinished write,
// which the next write recovers by rebuilding the index from the record files.
// Infrastructure failures throw; refusals and corruption come back as errors.
export const openTeachStore = (d: TeachStoreDeps, realm: string): TeachStore => {
  if (!isProjectKey(realm)) throw new Error(`not a Realm key: ${String(realm)}`)
  const folder = teachFolder(d.home, realm)
  const recordPath = (kind: Kind, id: string) => `${folder}/${kind}/${id}.json`
  const auditPath = (seq: number) => `${folder}/audit/${auditName(seq)}`
  const indexPath = `${folder}/index.json`

  const place = async (path: string, text: string) => {
    const temp = `${path}.${randomUUID()}.tmp`
    try {
      await d.host.write(temp, text)
      await d.flush?.(temp)
      const moved = await d.host.move(temp, path)
      if (moved.exitCode) throw new Error(`saving ${path}: ${moved.stderr}`)
    } catch (err) {
      await d.host.remove(temp)
      throw err
    }
  }

  // A record file as it reads, or null when there is none.
  const load = async <K extends Kind>(kind: K, id: string): Promise<{ bytes: number; result: Result<RecordOf<K>> } | null> => {
    const path = recordPath(kind, id)
    if (!(await d.host.exists(path))) return null
    let text: string
    try {
      text = await d.host.read(path)
    } catch (err) {
      // Deleted between the two steps.
      if (!(await d.host.exists(path))) return null
      throw err
    }
    const bytes = Buffer.byteLength(text)
    let json: unknown
    try {
      json = JSON.parse(text)
    } catch {
      // Damage, reported to whoever asked for the record rather than logged as a fault.
      return { bytes, result: fail({ code: 'not_json', path: '$' }) }
    }
    const parsed = parseRecord(json, realm, kind)

    return { bytes, result: parsed.ok && parsed.value.id !== id ? fail({ code: 'invalid_field', field: 'id' }) : parsed }
  }

  const readIndex = async (): Promise<Index | 'missing' | 'unreadable'> => {
    if (!(await d.host.exists(indexPath))) return 'missing'
    const text = await d.host.read(indexPath)
    try {
      const index: unknown = JSON.parse(text)

      return isIndex(index, realm) ? index : 'unreadable'
    } catch {
      // A damaged index is rebuilt from the record files, which hold the truth.
      return 'unreadable'
    }
  }

  const outcomeOf = async (seq: number): Promise<Outcome | null> => {
    const text = await d.host.read(auditPath(seq))
    let change: unknown
    try {
      change = JSON.parse(text)
    } catch {
      // A torn entry is reported in the recovery entry.
      return 'unreadable'
    }
    if ((await deletionAt(seq)) !== null) return 'completed'
    if (!isObject(change) || (change.op !== 'save' && change.op !== 'move')) return isObject(change) && change.op === 'recovered' ? null : 'unreadable'
    if (!isKind(change.kind) || typeof change.id !== 'string' || !ID_PATTERN.test(change.id)) return 'unreadable'
    const held = await load(change.kind, change.id)
    if (held === null) return 'not-written'
    if (!held.result.ok) return 'damaged'

    return held.result.value.hash === change.hash && stateOf(held.result.value) === change.state ? 'completed' : 'not-written'
  }

  const erase = async (id: string) => {
    const gone = await d.host.remove(recordPath('evidence', id))
    if (gone.exitCode) throw new Error(`deleting evidence ${id}: ${gone.stderr}`)
  }

  // The evidence an audit entry says was being deleted, or null for any other entry.
  const deletionAt = async (seq: number): Promise<string | null> => {
    let change: unknown
    try {
      change = JSON.parse(await d.host.read(auditPath(seq)))
    } catch {
      // A torn entry is reported by outcomeOf.
      return null
    }

    return isObject(change) && change.op === 'delete' && change.kind === 'evidence' && typeof change.id === 'string' && ID_PATTERN.test(change.id) ? change.id : null
  }

  // Rebuilds the index from the record files and says in the audit what it found.
  // Runs under the lock, so every temporary file is a stray. Running it twice is harmless.
  const recover = async (reason: string, old: Index | null): Promise<Index> => {
    const records: Record<string, Entry> = {}
    let damaged = 0
    for (const dir of [folder, `${folder}/audit`, ...KINDS.map(kind => `${folder}/${kind}`)]) {
      for (const name of await d.host.list(dir)) if (name.endsWith('.tmp')) await d.host.remove(`${dir}/${name}`)
    }
    const seqs = new Set((await d.host.list(`${folder}/audit`)).flatMap(name => AUDIT_FILE.exec(name)?.slice(1).map(Number) ?? []))
    const last = [...seqs].reduce((a, b) => Math.max(a, b), 0)
    // A person asked for that text to go, so a deletion that was cut off is finished, not undone.
    // With no old index only the last entry can be one: any later write would have finished it.
    for (let seq = old?.next ?? Math.max(1, last); seq <= last; seq += 1) {
      const id = seqs.has(seq) ? await deletionAt(seq) : null
      if (id !== null) await erase(id)
    }
    for (const kind of KINDS) {
      for (const name of await d.host.list(`${folder}/${kind}`)) {
        const id = name.slice(0, -'.json'.length)
        if (!name.endsWith('.json') || !ID_PATTERN.test(id)) continue
        const held = await load(kind, id)
        if (held === null) continue
        records[`${kind}/${id}`] = { hash: held.result.ok ? held.result.value.hash : null, bytes: held.bytes }
        if (!held.result.ok) damaged += 1
      }
    }
    const entries: { seq: number; outcome: Outcome }[] = []
    for (let seq = old?.next ?? last + 1; seq <= last; seq += 1) {
      const outcome = seqs.has(seq) ? await outcomeOf(seq) : null
      if (outcome !== null) entries.push({ seq, outcome })
    }
    let next = last + 1
    const count = Object.keys(records).length
    if (count > 0 || last > 0) {
      const note = { version: 1, seq: next, at: new Date(d.now()).toISOString(), op: 'recovered', reason, entries, records: count, damaged }
      await place(auditPath(next), JSON.stringify(note))
      next += 1
      d.log.warn(`Tea-ch recovered the ${realm} store (${reason}): ${count} records, ${damaged} damaged`)
    }
    const index: Index = { version: 1, realm, next, records }
    await place(indexPath, JSON.stringify(index))

    return index
  }

  const indexFor = async (tookOver: boolean): Promise<Index> => {
    const index = await readIndex()
    if (index === 'missing') return recover('index-missing', null)
    if (index === 'unreadable') return recover('index-unreadable', null)
    if (tookOver) return recover('took-over', index)
    if (await d.host.exists(auditPath(index.next))) return recover('interrupted', index)

    return index
  }

  // Only new work is refused at the cap, never a change to what's already admitted.
  const fullness = (index: Index, bytes: number): TeachError | null => {
    const entries = Object.values(index.records)
    const used = entries.reduce((sum, e) => sum + e.bytes, 0)
    if (entries.length >= STORAGE.realmRecords) return { code: 'storage_full', limit: 'records', used: entries.length, cap: STORAGE.realmRecords }
    if (used + bytes > STORAGE.realmBytes) return { code: 'storage_full', limit: 'bytes', used, cap: STORAGE.realmBytes }

    return null
  }

  const refuseFull = (error: TeachError) => {
    d.log.warn(`Tea-ch store for ${realm} is full: ${JSON.stringify(error)}`)

    return fail(error)
  }

  // The record files are already as they should be, so a change whose index
  // can't be written is still done. The next write finds its audit entry past
  // the index and rebuilds it.
  const settleIndex = async (index: Index, seq: number) => {
    index.next = seq + 1
    try {
      await place(indexPath, JSON.stringify(index))
    } catch (err) {
      d.log.warn(`Tea-ch's index for ${realm} waits for the next write: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const commit = async (index: Index, change: Change, text: string) => {
    const seq = index.next
    await place(auditPath(seq), JSON.stringify({ version: 1, seq, at: new Date(d.now()).toISOString(), ...change }))
    await place(recordPath(change.kind, change.id), text)
    index.records[`${change.kind}/${change.id}`] = { hash: change.hash, bytes: change.bytes }
    await settleIndex(index, seq)
    d.log.debug(`Tea-ch ${change.op} ${change.kind} ${change.id} in ${realm}`)
  }

  const get = async <K extends Kind>(asked: string, kind: K, id: string): Promise<Result<RecordOf<K>> | null> => {
    if (asked !== realm) return fail({ code: 'wrong_realm', found: String(asked) })
    if (!isKind(kind)) return fail({ code: 'invalid_field', field: 'kind' })
    if (typeof id !== 'string' || !ID_PATTERN.test(id)) return fail({ code: 'invalid_field', field: 'id' })
    d.log.debug(`Tea-ch read ${kind} ${id} in ${realm}`)

    return (await load(kind, id))?.result ?? null
  }

  const learning: LearningStore = {
    start: async (running, check, from = 'pinned') => {
      const input = parseRecord(running, realm, 'experiment')
      if (!input.ok) return input
      if (running.state !== 'running') return fail({ code: 'invalid_field', field: 'state' })
      return withFolderLock(d, folder, LOCK_WAIT_MS, async tookOver => {
        const index = await indexFor(tookOver)
        const full = fullness(index, 32768)
        if (full) return refuseFull(full)
        const held = await load('experiment', running.id)
        const stale = fail({ code: 'stale', kind: 'experiment', id: running.id })
        if (!held) return stale
        if (!held.result.ok) return held.result
        if (held.result.value.state !== from || !sameButState(held.result.value, running)) return stale
        // The index locates content. Review state must come from the files under this lock.
        const records: RecordOf<'profile' | 'lesson'>[] = []
        const hashes = new Set<string>([running.baseline, running.candidate])
        for (const kind of ['profile', 'lesson'] as const) {
          for (const [key, entry] of Object.entries(index.records)) {
            if (!key.startsWith(kind + '/') || !entry.hash || !hashes.has(entry.hash)) continue
            const id = key.slice(kind.length + 1)
            if (!ID_PATTERN.test(id)) return fail({ code: 'invalid_field', field: 'id' })
            const match = await load(kind, id)
            if (!match) return fail({ code: 'invalid_field', field: kind })
            if (!match.result.ok) return match.result
            const record = match.result.value
            if (record.kind === 'profile') for (const hash of record.lessons) hashes.add(hash)
            records.push(record)
          }
        }
        const checked = check(records)
        if (!checked.ok) return checked
        const text = JSON.stringify(running)
        await commit(index, { op: 'move', kind: 'experiment', id: running.id, hash: running.hash,
          from, state: 'running', bytes: Buffer.byteLength(text) }, text)
        return { ok: true, value: running }
      })
    },
    put: async (record, expected) => {
      const kind: unknown = (record as { kind?: unknown }).kind
      if (!isKind(kind) || kind === 'evidence' || kind === 'activation') return fail({ code: 'invalid_field', field: 'kind' })
      const input = parseRecord(record, realm, kind)
      if (!input.ok) return input
      if (expected !== null && typeof expected !== 'string') return fail({ code: 'invalid_field', field: 'expected' })

      return withFolderLock(d, folder, LOCK_WAIT_MS, async tookOver => {
        const index = await indexFor(tookOver)
        const stale = fail({ code: 'stale', kind, id: record.id })
        const text = JSON.stringify(record)
        const bytes = Buffer.byteLength(text)
        const state = stateOf(record)
        const held = await load(kind, record.id)
        if (held === null) {
          if (expected !== null) return stale
          // A receipt and its scores finish work already admitted, so they always save.
          const full = kind === 'receipt' || kind === 'scores' ? null : fullness(index, bytes)
          if (full !== null) return refuseFull(full)
          await commit(index, { op: 'save', kind, id: record.id, hash: record.hash, state, bytes }, text)

          return { ok: true, value: record }
        }
        // Immutable: a damaged record reports its damage; one with no state or other content is never overwritten.
        if (!held.result.ok) return held.result
        if (expected === null || stateOf(held.result.value) !== expected || !sameButState(held.result.value, record)) return stale
        if (state !== expected) await commit(index, { op: 'move', kind, id: record.id, hash: record.hash, state, from: expected, bytes }, text)

        return { ok: true, value: record }
      })
    },
    get,
  }

  const evidence: EvidenceRepo = {
    add: async input => {
      const checked = parseRecord(input, realm, 'evidence')
      if (!checked.ok) return checked
      const record = checked.value

      return withFolderLock(d, folder, LOCK_WAIT_MS, async tookOver => {
        const index = await indexFor(tookOver)
        const same = Object.keys(index.records).find(key => key.startsWith('evidence/') && index.records[key]!.hash === record.hash)
        const held = same === undefined ? null : await load('evidence', same.slice('evidence/'.length))
        if (held !== null) return held.result
        if ((await load('evidence', record.id)) !== null) return fail({ code: 'stale', kind: 'evidence', id: record.id })
        const text = JSON.stringify(record)
        const bytes = Buffer.byteLength(text)
        const full = fullness(index, bytes)
        if (full !== null) return refuseFull(full)
        await commit(index, { op: 'save', kind: 'evidence', id: record.id, hash: record.hash, state: null, bytes }, text)

        return { ok: true, value: record }
      })
    },
    get: (asked, id) => get(asked, 'evidence', id),
  }

  // The ids of a kind's record files, in name order. A folder not made yet has none.
  const idsIn = async (kind: Kind) =>
    (await d.host.list(`${folder}/${kind}`)).flatMap(name => (name.endsWith('.json') ? [name.slice(0, -'.json'.length)] : [])).filter(id => ID_PATTERN.test(id)).sort()

  // One damaged entry fails the whole history: the profile in use is never guessed from the rest.
  const history: ProfileRegistry['history'] = async (asked, role) => {
    if (asked !== realm) return fail({ code: 'wrong_realm', found: String(asked) })
    const prefix = activationPrefix(role)
    // Read before the files: an entry reaches the index last, so one it names that has no file was lost.
    const index = await readIndex()
    const ids = (await idsIn('activation')).filter(i => i.startsWith(prefix))
    const known = typeof index === 'string' ? [] : Object.keys(index.records).filter(key => key.startsWith(`activation/${prefix}`))
    if (known.some(key => !ids.includes(key.slice('activation/'.length)))) return fail({ code: 'invalid_field', field: 'history' })
    const entries: Activation[] = []
    for (const id of ids) {
      const held = await load('activation', id)
      if (held === null) return fail({ code: 'invalid_field', field: 'history' })
      if (!held.result.ok) return held.result
      entries.push(held.result.value)
    }

    return { ok: true, value: entries }
  }

  const profiles: ProfileRegistry = {
    history,
    append: async (asked, role, decide) => {
      if (asked !== realm) return fail({ code: 'wrong_realm', found: String(asked) })

      return withFolderLock(d, folder, LOCK_WAIT_MS, async tookOver => {
        const index = await indexFor(tookOver)
        const before = await history(realm, role)
        if (!before.ok) return before
        const decided = await decide(before.value)
        if (!decided.ok) return decided
        const next = parseRecord(decided.value, realm, 'activation')
        if (!next.ok) return next
        const after = standing([...before.value, next.value], role)
        if (!after.ok) return after
        const text = JSON.stringify(next.value)
        // Saved even at the cap: a rollback must never be refused for space.
        await commit(index, { op: 'save', kind: 'activation', id: next.value.id, hash: next.value.hash, state: null, bytes: Buffer.byteLength(text) }, text)

        return next
      })
    },
    profile: async (asked, hash) => {
      if (asked !== realm) return fail({ code: 'wrong_realm', found: String(asked) })
      for (const id of await idsIn('profile')) {
        const held = await load('profile', id)
        if (held?.result.ok && held.result.value.hash === hash) return held.result
      }

      return null
    },
  }

  const list: TeachStore['list'] = async <K extends Kind>(kind: K) => {
    const held = await Promise.all((await idsIn(kind)).map(id => load(kind, id)))
    const records = held.flatMap(h => (h?.result.ok ? [h.result.value] : []))

    return { records, damaged: held.filter(h => h !== null && !h.result.ok).length }
  }

  const removeEvidence: TeachStore['removeEvidence'] = async id => {
    if (typeof id !== 'string' || !ID_PATTERN.test(id)) return fail({ code: 'invalid_field', field: 'id' })

    return withFolderLock(d, folder, LOCK_WAIT_MS, async tookOver => {
      const index = await indexFor(tookOver)
      const held = await load('evidence', id)
      if (held === null) return fail({ code: 'stale', kind: 'evidence', id })
      // A run that starts just after this still counts for nothing: approval looks for its evidence again.
      const [runs, own, drawn] = [await list('experiment'), await list('profile'), await list('lesson')]
      const taught = new Set(drawn.records.filter(l => l.sources.includes(id)).map(l => l.hash))
      const using = own.records.filter(p => p.lessons.some(hash => taught.has(hash))).map(p => p.hash)
      const run = runs.records.find(e => e.state === 'running' && (using.includes(e.candidate) || using.includes(e.baseline)))
      if (run !== undefined) return fail({ code: 'in_a_run', run: run.id })
      const seq = index.next
      const change: Change = { op: 'delete', kind: 'evidence', id, hash: held.result.ok ? held.result.value.hash : null, state: null, bytes: held.bytes }
      await place(auditPath(seq), JSON.stringify({ version: 1, seq, at: new Date(d.now()).toISOString(), ...change }))
      await erase(id)
      delete index.records[`evidence/${id}`]
      await settleIndex(index, seq)
      d.log.debug(`Tea-ch delete evidence ${id} in ${realm}`)

      return { ok: true, value: null }
    })
  }

  const space: TeachStore['space'] = async () => {
    const index = await readIndex()
    const entries = typeof index === 'string' ? [] : Object.values(index.records)

    return { records: entries.length, bytes: entries.reduce((sum, e) => sum + e.bytes, 0) }
  }

  return { evidence, learning, profiles, list, ids: idsIn, removeEvidence, space }
}
