import { randomUUID } from 'node:crypto'
import { basename } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

import { EVIDENCE_ID_PREFIX, QUEST_PARTS, QUEST_SOURCE_PREFIX } from '../../../../../hooks/features/teach/domain/constants/evidence_text'
import { BYTES, ID_PATTERN, STORAGE, SUPPORTED_VERSIONS } from '../../../../../hooks/features/teach/domain/constants/limits'
import type { Experiment, Kind, ModelPin, Unsealed } from '../../../../../hooks/features/teach/domain/entities/records'
import type { Result, TeachError } from '../../../../../hooks/features/teach/domain/entities/teach_error'
import { previewImport, type QuestPart } from '../../../../../hooks/features/teach/domain/services/evidence_import'
import { seal } from '../../../../../hooks/features/teach/domain/services/parse'
import { type activationUseCases, approve, inUse, qualificationOf, rollBack } from '../../../../../hooks/features/teach/domain/usecases/activation'
import { importEvidenceUseCase } from '../../../../../hooks/features/teach/domain/usecases/import_evidence'
import { changeLesson, draftLesson, saveCandidate } from '../../../../../hooks/features/teach/domain/usecases/lesson_library'
import type { AcademyBusy, AcademyExport, AcademyImported, AcademyLive, AcademyModel, AcademyPreview, AcademyQuest, AcademySeen, AcademyStanding, AcademyView, ImportPart, LessonFields } from '../../../../shared/academy'
import { LESSON_FIELDS, LESSON_FORMS, lessonProblems, typedSteps } from '../../../../shared/academy'
import type { Reply } from '../../../../shared/engine_api'
import { projectsFolder } from '../../../core/constants'
import { LockBusy, withFolderLock } from '../../../core/folder_lock'
import { MESSAGES } from '../../../core/messages'
import { Refusal, reply } from '../../../core/reply'
import { isProjectKey } from '../../projects/api/projects_api'
import { type Scope, scopeOf, type TasksDeps } from '../../tasks/api/scope'
import { type Kept, keepComparison } from '../data/import_results'
import { type Fixture, hasCheckpoint, orchestrate, ownsCheckpoint } from '../data/orchestrate'
import { openTeachStore, type TeachStore } from '../data/teach_store'
import { academyText, comparisonsIn } from '../domain/academy_file'
import { type AcademyNow, type AcademyRecords, blockerSays, evidenceRows, formOf, idsOf, inUseRow, isPracticeEvidence, lessonId, lessonParts, lessonRows, partsOf, rolesOf, standingRows } from '../domain/academy_view'
import { FILE_WORDS, SAYS } from '../domain/academy_words'
import { teachFolder } from '../domain/constants'
import { practiceAnswer, PRACTICE_BUDGET, PRACTICE_EVALUATOR, PRACTICE_LESSON, PRACTICE_PROFILE, PRACTICE_SELECTION, PRACTICE_TASKS, ROLE } from '../domain/practice'
import { looksSecret } from '../domain/secrets'

export type AcademyDeps = TasksDeps & {
  // The running comparison each time it moves on, and null once it has ended.
  tell: (live: AcademyLive | null) => void
  probe: () => Promise<ModelPin[]>
  // Asks where to save an export; null when the person cancels.
  chooseSave: (name: string) => Promise<string | null>
  // Asks which results file to import; null when the person cancels.
  chooseOpen: () => Promise<{ path: string; bytes: number } | null>
  // Keeps each saved file through a power cut.
  flush?: (path: string) => Promise<void>
  // How long each practice answer takes, so a person can see it run and stop it.
  paceMs: number
  // Main leaves these out. Tests pass the gate without its missing-evaluator blockers, and other canned answers.
  gate?: ReturnType<typeof activationUseCases>
  answer?: typeof practiceAnswer
}

type Live = { view: AcademyLive; stop: AbortController; done: Promise<void> }
type Read = { records: AcademyRecords; now: AcademyNow; view: AcademyView }

const PARTS: readonly string[] = QUEST_PARTS.map(p => p.part)
const WHY_MAX = 500
const EXPORTED = Object.keys(SUPPORTED_VERSIONS) as Kind[]
const isText = (v: unknown): v is string => typeof v === 'string'
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

// A failed rename comes back as text, so its words count too.
const isDiskFull = (err: unknown) => err instanceof Error && (/^(ENOSPC|EDQUOT)$/.test((err as NodeJS.ErrnoException).code ?? '') || /\b(ENOSPC|EDQUOT)\b/.test(err.message))

const fieldsOf = (input: unknown): LessonFields => {
  if (!isObject(input) || !LESSON_FIELDS.every(f => isText(input[f]))) throw new Refusal(SAYS.badValue)
  const form = LESSON_FORMS.find(f => f === input.form)
  if (form === undefined) throw new Refusal(SAYS.badValue)
  const fields = { ...Object.fromEntries(LESSON_FIELDS.map(f => [f, (input[f] as string).trim()])), form } as LessonFields
  const [problem] = Object.values(lessonProblems(fields))
  if (problem !== undefined) throw new Refusal(problem)

  return form === 'steps' ? { ...fields, text: typedSteps(fields.text).join('\n') } : fields
}

const leaveOutOf = (input: unknown): QuestPart[] => {
  if (!Array.isArray(input) || !input.every(p => isText(p) && PARTS.includes(p))) throw new Refusal(SAYS.badValue)

  return input as QuestPart[]
}

const seenOf = (input: unknown): AcademySeen => {
  if (!isObject(input) || !isText(input.receipt) || !isText(input.scores) || !(input.head === null || isText(input.head))) throw new Refusal(SAYS.badValue)

  return { receipt: input.receipt, scores: input.scores, head: input.head }
}

// Everything the Academy does. The window sends ids and what it was looking
// at; main finds the realm, reads the records again and checks the same rules
// that decided the button before it changes anything. Changes run one at a
// time. Stop alone skips the line and the realm check: it names a run.
export const academyApi = (d: AcademyDeps) => {
  const gate = d.gate ?? { approve, rollBack, inUse, qualificationOf }
  const answer = d.answer ?? practiceAnswer
  let live: Live | null = null
  // The realm the screen last opened. An action for any other one is from a screen that has moved on.
  let shown: string | null = null
  let turn: Promise<unknown> = Promise.resolve()
  const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
    const mine = turn.then(work, work)
    turn = mine.catch(() => undefined)

    return mine
  }

  const refusalOf = (error: TeachError): Refusal => {
    d.log.warn(`Tea-ch refused: ${JSON.stringify(error)}`)
    if (error.code === 'stale' || error.code === 'illegal_transition') return new Refusal(SAYS.changed)
    if (error.code === 'storage_full') return new Refusal(SAYS.full)
    if (error.code === 'in_a_run') return new Refusal(SAYS.inARun)
    if (error.code === 'not_done') return new Refusal(SAYS.notDone)
    if (error.code === 'not_approvable') return new Refusal(blockerSays(error.blockers))

    return new Refusal(SAYS.damaged)
  }
  const must = <T>(result: Result<T>): T => {
    if (!result.ok) throw refusalOf(result.error)

    return result.value
  }

  const root = `${d.home}/.queue-tea/teach`
  const whyFolder = (realm: string) => `${teachFolder(d.home, realm)}/why`
  const whysOf = async (realm: string): Promise<Record<string, string>> => {
    const whys: Record<string, string> = {}
    for (const name of await d.host.list(whyFolder(realm))) {
      const id = name.replace(/\.txt$/, '')
      if (name.endsWith('.txt') && ID_PATTERN.test(id)) whys[id] = await d.host.read(`${whyFolder(realm)}/${name}`)
    }

    return whys
  }

  // A checkpoint with nobody holding the lock was left by a run that died.
  const busyNow = async (): Promise<AcademyBusy> => {
    if (live !== null) return { kind: 'here', live: live.view }
    if (!(await hasCheckpoint(d))) return null
    try {
      return await withFolderLock(d, root, 0, async () => ({ kind: 'interrupted' as const }))
    } catch (err) {
      if (err instanceof LockBusy) return { kind: 'elsewhere' }
      throw err
    }
  }

  const activation = (store: TeachStore) => ({ store: store.learning, evidence: store.evidence, registry: store.profiles, now: d.now })

  const readAll = async (scope: Scope, store: TeachStore): Promise<Read> => {
    const [evidence, lessons, profiles, experiments, receipts, scores, policies, space, whys, busy] = await Promise.all([
      store.list('evidence'), store.list('lesson'), store.list('profile'), store.list('experiment'), store.list('receipt'), store.list('scores'), store.list('policy'),
      store.space(), whysOf(scope.key), busyNow(),
    ])
    const records: AcademyRecords = {
      evidence: evidence.records, lessons: lessons.records, profiles: profiles.records, experiments: experiments.records,
      receipts: receipts.records, scores: scores.records, policies: policies.records, history: must(await store.profiles.history(scope.key, ROLE)),
    }
    const now: AcademyNow = {
      inUse: must(await gate.inUse(activation(store), scope.key, ROLE)),
      busy,
      isFull: space.bytes >= STORAGE.realmBytes || space.records >= STORAGE.realmRecords,
      whys,
      questTitle: id => scope.record.tasks.find(t => t.id === id)?.title ?? null,
    }
    const view: AcademyView = {
      key: scope.key,
      realm: scope.record.project.name,
      evidence: evidenceRows(records, now),
      lessons: lessonRows(records, now),
      damaged: [evidence, lessons, profiles, experiments, receipts, scores, policies].reduce((sum, l) => sum + l.damaged, 0),
      inUse: inUseRow(records, now.inUse),
      space: { used: space.bytes, cap: STORAGE.realmBytes },
      busy,
      hasPractice: records.evidence.some(isPracticeEvidence),
      importing: { blocked: now.isFull ? SAYS.full : null },
    }

    return { records, now, view }
  }

  const readAcademy = (key: unknown): Promise<Reply<AcademyView>> =>
    reply(d.log, MESSAGES.readAcademy, async () => {
      const scope = await scopeOf(d, key)
      shown = scope.key

      return (await readAll(scope, openTeachStore(d, scope.key))).view
    })

  // One change: in turn, for the realm on screen, against records read now.
  const change = <T>(key: unknown, failure: string, work: (at: Read & { scope: Scope; store: TeachStore }) => Promise<T>): Promise<Reply<{ view: AcademyView; result: T }>> =>
    reply(d.log, failure, () =>
      inTurn(async () => {
        const scope = await scopeOf(d, key)
        if (scope.key !== shown) throw new Refusal(SAYS.switched(scope.record.project.name))
        const store = openTeachStore(d, scope.key)
        try {
          const result = await work({ ...(await readAll(scope, store)), scope, store })
          const { view } = await readAll(scope, store).catch((err: unknown) => {
            // The change is saved, so its own "nothing changed" would be untrue.
            d.log.error('Tea-ch could not read the Academy after a change', err)
            throw new Refusal(SAYS.doneUnread)
          })

          return { view, result }
        } catch (err) {
          if (err instanceof LockBusy) throw new Refusal(SAYS.busyStore)
          if (!isDiskFull(err)) throw err
          d.log.error('Tea-ch ran out of disk', err)
          throw new Refusal(SAYS.diskFull)
        }
      }),
    )
  const allowed = (blocked: string | null): void => {
    if (blocked !== null) throw new Refusal(blocked)
  }
  const lessonIn = ({ records, view }: Read, id: unknown, version: unknown) => {
    const row = view.lessons.find(l => l.id === id)
    const record = records.lessons.find(l => l.id === id)
    if (row === undefined || record === undefined) throw new Refusal(SAYS.gone)
    if (row.version !== version) throw new Refusal(SAYS.changed)

    return { row, record }
  }

  // ---- Evidence

  const listAcademyQuests = (key: unknown): Promise<Reply<AcademyQuest[]>> =>
    reply(d.log, MESSAGES.readAcademyQuests, async () => {
      const scope = await scopeOf(d, key)
      const { records } = await openTeachStore(d, scope.key).list('evidence')

      return scope.record.tasks
        .filter(t => t.state === 'done')
        .map(t => ({ id: t.id, title: t.title, finished: t.finished, imported: records.find(e => e.source === QUEST_SOURCE_PREFIX + t.id)?.id ?? null }))
        .sort((a, b) => (b.finished ?? '').localeCompare(a.finished ?? ''))
    })

  // What an import would store. A part that looks like a credential is left
  // out whatever the window asked, and its text never reaches the window. An
  // oversized quest is cut for the screen only; bytes is its real size.
  const importOf = (scope: Scope, questId: unknown, leaveOut: unknown) => {
    const quest = scope.record.tasks.find(t => t.id === questId)
    if (quest === undefined) throw new Refusal(SAYS.gone)
    const asked = leaveOutOf(leaveOut)
    const first = must(previewImport({ kind: 'quest', quest, redact: asked }))
    const secret = first.parts.filter(p => p.value !== null && looksSecret(p.value)).map(p => p.part as QuestPart)
    const selection = { kind: 'quest', quest, redact: [...new Set([...asked, ...secret])] } as const
    const { parts, text, bytes } = must(previewImport(selection))
    const shownParts = parts.map((p): ImportPart => ({
      part: p.part,
      label: QUEST_PARTS.find(q => q.part === p.part)?.label ?? p.part,
      ...(secret.includes(p.part as QuestPart) ? { state: 'secret', value: null } : { state: p.state, value: p.value?.slice(0, BYTES.evidence) ?? null }),
    }))

    return { selection, preview: { parts: shownParts, text: text.slice(0, BYTES.evidence), bytes, maxBytes: BYTES.evidence } satisfies AcademyPreview }
  }

  const previewAcademyImport = (key: unknown, questId: unknown, leaveOut: unknown): Promise<Reply<AcademyPreview>> =>
    reply(d.log, MESSAGES.previewAcademyImport, async () => importOf(await scopeOf(d, key), questId, leaveOut).preview)

  const importAcademyQuest = (key: unknown, questId: unknown, leaveOut: unknown) =>
    change(key, MESSAGES.importAcademyEvidence, async ({ scope, store, view }) => {
      allowed(view.importing.blocked)
      const { selection, preview } = importOf(scope, questId, leaveOut)
      if (view.evidence.some(e => e.quest === questId)) throw new Refusal(SAYS.imported)
      if (!preview.parts.some(p => p.state === 'present')) throw new Refusal(SAYS.keepOne)
      if (preview.bytes > preview.maxBytes) throw new Refusal(SAYS.tooBig)

      return must(await importEvidenceUseCase({ evidence: store.evidence, now: d.now }, scope.key, selection)).id
    })

  const addAcademyPractice = (key: unknown) =>
    change(key, MESSAGES.importAcademyEvidence, async ({ scope, store, view }) => {
      allowed(view.importing.blocked)
      if (view.hasPractice) throw new Refusal(SAYS.practiceAdded)

      return must(await importEvidenceUseCase({ evidence: store.evidence, now: d.now }, scope.key, PRACTICE_SELECTION)).id
    })

  const readAcademyEvidence = (key: unknown, id: unknown): Promise<Reply<string>> =>
    reply(d.log, MESSAGES.readAcademy, async () => {
      const scope = await scopeOf(d, key)
      if (!isText(id) || !id.startsWith(EVIDENCE_ID_PREFIX) || !ID_PATTERN.test(id)) throw new Refusal(SAYS.gone)
      const held = await openTeachStore(d, scope.key).evidence.get(scope.key, id)
      if (held === null) throw new Refusal(SAYS.gone)

      return must(held).text
    })

  const deleteAcademyEvidence = (key: unknown, id: unknown) =>
    change(key, MESSAGES.deleteAcademyEvidence, async ({ store, view }) => {
      const row = view.evidence.find(e => e.id === id)
      if (row === undefined) throw new Refusal(SAYS.gone)
      allowed(row.remove.blocked)
      must(await store.removeEvidence(row.id))

      return null
    })

  // One realm's records in one file, one record to a line. It holds what the
  // imports kept, so a part that was left out then isn't here either.
  const exportAcademy = (key: unknown): Promise<Reply<AcademyExport | null>> =>
    reply(d.log, MESSAGES.exportAcademy, async () => {
      const scope = await scopeOf(d, key)
      if (scope.key !== shown) throw new Refusal(SAYS.switched(scope.record.project.name))
      const path = await d.chooseSave(`${scope.key}-academy-${new Date(d.now()).toISOString().slice(0, 10)}.json`)
      if (path === null) return null

      return inTurn(async () => {
        const store = openTeachStore(d, scope.key)
        const kinds = await Promise.all(EXPORTED.map(async kind => ({ kind, ...(await store.list(kind)) })))
        const about = { realm: scope.key, name: scope.record.project.name, exported: new Date(d.now()).toISOString(), damaged: kinds.reduce((sum, k) => sum + k.damaged, 0), reasons: await whysOf(scope.key) }
        const records = kinds.flatMap(k => k.records)
        const text = academyText(about, records)
        const temp = `${path}.${randomUUID()}.tmp`
        try {
          await d.host.write(temp, text)
          await d.flush?.(temp)
          const moved = await d.host.move(temp, path)
          if (moved.exitCode) throw new Error(moved.stderr)
        } catch (err) {
          await d.host.remove(temp)
          if (isDiskFull(err)) throw new Refusal(SAYS.exportFull)
          throw err
        }

        return { file: basename(path), records: records.length }
      })
    })

  // Real comparisons made elsewhere, from a file in the export's own format.
  // Every number is worked out again before anything is saved.
  const importAcademyResults = async (key: unknown): Promise<Reply<{ view: AcademyView; result: AcademyImported | null }>> => {
    const picked = await reply(d.log, MESSAGES.importAcademyResults, async () => {
      const scope = await scopeOf(d, key)
      if (scope.key !== shown) throw new Refusal(SAYS.switched(scope.record.project.name))
      const file = await d.chooseOpen()
      if (file === null) return null
      // No export is larger than the Academy it came from may be.
      if (file.bytes > STORAGE.realmBytes) throw new Refusal(FILE_WORDS['not-academy'])

      return { name: basename(file.path), text: await d.host.read(file.path) }
    })
    if (!picked.ok) return picked

    return change(key, MESSAGES.importAcademyResults, async ({ scope, store, view }) => {
      if (picked.data === null) return null
      allowed(view.importing.blocked)
      const found = comparisonsIn(picked.data.text, scope.key)
      if (!found.ok) throw new Refusal(FILE_WORDS[found.problem])
      const kept: Kept[] = []
      for (const filed of found.value) {
        const saved = await keepComparison(store, scope.key, filed, async () => lessonId(await nextLesson(store), 1))
        if (!saved.ok && saved.error.code === 'stale') throw new Refusal(SAYS.nameTaken)
        kept.push(must(saved))
      }

      return { file: picked.data.name, lesson: kept.at(-1)!.lesson, added: kept.filter(k => k.isNew).length, already: kept.filter(k => !k.isNew).length }
    })
  }

  // ---- Lessons

  const lessonsTaken = async (store: TeachStore) => (await store.ids('lesson')).flatMap(id => lessonParts(id) ?? [])
  const nextLesson = async (store: TeachStore) => Math.max(0, ...(await lessonsTaken(store)).map(l => l.number)) + 1
  const newDraft = async (store: TeachStore, realm: string, id: string, from: Pick<Unsealed<'lesson'>, 'provenance' | 'role' | 'sources'>, fields: LessonFields) => {
    const { form, trigger, text, counterexample, reviewWhen } = fields
    const draft: Unsealed<'lesson'> = {
      ...(form === 'steps' ? { version: 2, form } : { version: 1 }), kind: 'lesson', id, realm, provenance: from.provenance, created: new Date(d.now()).toISOString(), state: 'draft',
      role: from.role, trigger, text, counterexample, reviewWhen, sources: [...from.sources],
    }

    return must(await draftLesson(store.learning, realm, draft)).id
  }

  const draftAcademyLesson = (key: unknown, evidenceId: unknown) =>
    change(key, MESSAGES.changeAcademyLesson, async ({ scope, store, view }) => {
      const row = view.evidence.find(e => e.id === evidenceId)
      if (row === undefined) throw new Refusal(SAYS.gone)
      allowed(row.draft.blocked)

      return newDraft(store, scope.key, lessonId(await nextLesson(store), 1), { provenance: row.source, role: ROLE, sources: [row.id] }, { ...PRACTICE_LESSON, form: 'rule' })
    })

  const saveAcademyLesson = (key: unknown, id: unknown, version: unknown, input: unknown) =>
    change(key, MESSAGES.changeAcademyLesson, async at => {
      const { row, record } = lessonIn(at, id, version)
      allowed(row.can.edit.blocked)
      const fields = fieldsOf(input)
      if (fields.form === formOf(record) && LESSON_FIELDS.every(f => fields[f] === record[f])) return record.id
      const parts = lessonParts(record.id)
      if (parts === null) throw new Refusal(SAYS.damaged)
      const revision = Math.max(...(await lessonsTaken(at.store)).filter(l => l.number === parts.number).map(l => l.revision)) + 1
      // The new revision first: if the app stops between the two, the newest one still shows.
      const saved = await newDraft(at.store, at.scope.key, lessonId(parts.number, revision), record, fields)
      must(await changeLesson(at.store.learning, at.scope.key, record, 'reject'))

      return saved
    })

  const reviewAcademyLesson = (key: unknown, id: unknown, version: unknown) =>
    change(key, MESSAGES.changeAcademyLesson, async at => {
      const { row, record } = lessonIn(at, id, version)
      allowed(row.can.review.blocked)

      return must(await changeLesson(at.store.learning, at.scope.key, record, 'review')).id
    })

  const rejectAcademyLesson = (key: unknown, id: unknown, version: unknown) =>
    change(key, MESSAGES.changeAcademyLesson, async at => {
      const { row, record } = lessonIn(at, id, version)
      allowed(row.can.reject.blocked)

      return must(await changeLesson(at.store.learning, at.scope.key, record, 'reject')).id
    })

  const redraftAcademyLesson = (key: unknown, id: unknown, version: unknown) =>
    change(key, MESSAGES.changeAcademyLesson, async at => {
      const { row, record } = lessonIn(at, id, version)
      allowed(row.can.redraft.blocked)

      return newDraft(at.store, at.scope.key, lessonId(await nextLesson(at.store), 1), record, { ...record, form: formOf(record) })
    })

  // ---- Comparisons

  const practice = (): Fixture => ({
    mode: 'synthetic-text',
    tasks: [...PRACTICE_TASKS],
    trial: async ({ input, signal }) => {
      await delay(d.paceMs, undefined, { signal })

      return { ...answer(input), tokens: 12 }
    },
    stop: async () => 'stopped',
  })

  const move = (change: Partial<AcademyLive>) => {
    if (live === null) return
    live.view = { ...live.view, ...change }
    d.tell(live.view)
  }

  // Runs on after the reply; the window follows it through tell.
  const launch = (scope: Scope, run: Experiment, lesson: string) => {
    const stop = new AbortController()
    const view: AcademyLive = {
      key: scope.key, realm: scope.record.project.name, run: run.id, lesson, phase: 'starting', pair: 1, pairs: PRACTICE_TASKS.length,
      calls: 0, maxCalls: run.budget.calls, startedAt: d.now(), maxMs: run.budget.totalMs,
    }
    const mine: Live = { view, stop, done: Promise.resolve() }
    live = mine
    d.tell(view)
    mine.done = orchestrate(d, run, practice(), {
      signal: stop.signal,
      onProgress: ({ task, arm, calls }) => {
        if (!stop.signal.aborted) move({ phase: arm === 'baseline' ? 'original' : 'lesson', pair: task + 1, calls })
      },
    })
      .then(receipt => d.log.debug(`Tea-ch comparison ${run.id} ended: ${receipt.outcome}`))
      .catch((err: unknown) => d.log.error(`Tea-ch comparison ${run.id} failed`, err))
      .finally(() => {
        live = null
        d.tell(null)
      })
  }

  const runAcademyComparison = (key: unknown, id: unknown, version: unknown, why: unknown) =>
    change(key, MESSAGES.runAcademyComparison, async at => {
      const { row, record } = lessonIn(at, id, version)
      if (why !== null && !isText(why)) throw new Refusal(SAYS.badValue)
      allowed(row.can.run.blocked)
      const reason = why?.trim() ?? ''
      if (row.runs.length > 0 && reason === '') throw new Refusal(SAYS.whyAgain)
      if (reason.length > WHY_MAX) throw new Refusal(SAYS.whyLong)

      const { scope, store, store: { learning }, records } = at
      const envelope = { version: 1, realm: scope.key, provenance: 'synthetic', created: new Date(d.now()).toISOString() } as const
      if (record.state === 'reviewed') must(await changeLesson(learning, scope.key, record, 'admit'))
      const original = records.profiles.find(p => p.id === PRACTICE_PROFILE.id)
        ?? must(await learning.put(must(seal<'profile'>({ ...envelope, ...PRACTICE_PROFILE, model: { ...PRACTICE_PROFILE.model }, kind: 'profile', lessons: [], tools: 'none', retrieval: 'none' })), null))
      const candidateId = `practice-${record.id}`
      const candidate = records.profiles.find(p => p.id === candidateId)
        ?? must(await saveCandidate(learning, scope.key, original.id, record.id, { id: candidateId, created: envelope.created })).candidate
      const number = Math.max(0, ...(await store.ids('experiment')).map(id => Number(/^run-(\d{1,6})$/.exec(id)?.[1] ?? 0))) + 1
      const run = must(seal<'experiment'>({
        ...envelope, kind: 'experiment', id: `run-${number}`, state: 'pinned', role: ROLE, baseline: original.hash, candidate: candidate.hash,
        evaluator: { ...PRACTICE_EVALUATOR }, seed: '1', order: 'alternating', budget: { ...PRACTICE_BUDGET },
      }))
      if (row.runs.length > 0) await d.host.write(`${whyFolder(scope.key)}/${run.id}.txt`, reason)
      must(await learning.put(run, null))
      launch(scope, run, row.name)

      return run.id
    })

  // Asks the run to stop now. It names the run, so it works from any realm.
  const stopAcademyRun = (runId: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.stopAcademyRun, async () => {
      if (live === null || live.view.run !== runId) throw new Refusal(SAYS.ended)
      live.stop.abort()
      move({ phase: 'stopping' })

      return null
    })

  // Ends a comparison a closed or crashed Queue-tea left behind, and says so in its record.
  const checkAcademyCleanup = (key: unknown) =>
    change(key, MESSAGES.checkAcademyCleanup, async ({ now }) => {
      if (now.busy?.kind === 'here') throw new Refusal(SAYS.running(now.busy.live.realm))
      if (now.busy?.kind === 'elsewhere') throw new Refusal(SAYS.elsewhere)
      if (now.busy === null) return null
      const realms = (await d.host.list(projectsFolder(d.home))).filter(name => name.endsWith('.json')).map(name => name.slice(0, -'.json'.length))
      for (const realm of realms.filter(isProjectKey)) {
        for (const run of (await openTeachStore(d, realm).list('experiment')).records) {
          if (!(await ownsCheckpoint(d, run, PRACTICE_TASKS))) continue
          await orchestrate(d, { ...run, state: 'pinned' }, practice(), { resume: true, settle: true })

          return null
        }
      }
      throw new Refusal(SAYS.notOurs)
    })

  // ---- The profile in use

  const approveAcademyRun = (key: unknown, runId: unknown, input: unknown) =>
    change(key, MESSAGES.approveAcademyRun, async ({ scope, store, records, now, view }) => {
      const seen = seenOf(input)
      const row = view.lessons.flatMap(l => l.runs).find(r => r.id === runId)
      const run = records.experiments.find(e => e.id === runId)
      if (row === undefined || run === undefined) throw new Refusal(SAYS.gone)
      allowed(row.approve.blocked)
      const ids = idsOf(records, run)
      const { receipt, scores } = partsOf(records, run)
      if (ids === null || receipt === undefined || scores === undefined) throw new Refusal(SAYS.receiptAside)
      const current = { receipt: receipt.hash, scores: scores.hash, head: now.inUse.head }
      if (seen.receipt !== current.receipt || seen.scores !== current.scores || seen.head !== current.head) throw new Refusal(SAYS.changed)

      return must(await gate.approve(activation(store), scope.key, { ids, seen: current })).id
    })

  const rollBackAcademy = (key: unknown, head: unknown) =>
    change(key, MESSAGES.rollBackAcademy, async ({ scope, store, now }) => {
      if (now.inUse.status === 'original') throw new Refusal(SAYS.original)
      if (now.inUse.head === null || head !== now.inUse.head) throw new Refusal(SAYS.changed)

      return must(await gate.rollBack(activation(store), scope.key, { role: ROLE, head: now.inUse.head })).id
    })

  const readAcademyModel = (): Promise<Reply<AcademyModel>> =>
    reply(d.log, MESSAGES.readAcademyModel, async () => {
      try {
        const [model] = await d.probe()

        return model === undefined ? { kind: 'none' } : { kind: 'unverified', name: model.name }
      } catch (err) {
        // Nothing listening is the usual case, not a fault.
        d.log.debug(`Tea-ch found no Ollama: ${err instanceof Error ? err.message : String(err)}`)

        return { kind: 'offline' }
      }
    })

  // What each helper is qualified for, against the model that is here now. It
  // reads and answers; nothing takes a helper or a model from it.
  const readAcademyStandings = (key: unknown): Promise<Reply<AcademyStanding[]>> =>
    reply(d.log, MESSAGES.readAcademy, async () => {
      const scope = await scopeOf(d, key)
      const store = openTeachStore(d, scope.key)
      const [{ records }, installed] = await Promise.all([
        readAll(scope, store),
        d.probe().catch((err: unknown) => {
          d.log.debug(`Tea-ch couldn't check the model: ${err instanceof Error ? err.message : String(err)}`)

          return null
        }),
      ])
      const rows: AcademyStanding[] = []
      for (const [role, families] of rolesOf(records)) rows.push(...standingRows(role, families, must(await gate.qualificationOf(activation(store), scope.key, role, installed))))

      return rows
    })

  // For the guild hall's card and a window opened mid-run.
  const readAcademyRun = (): Promise<Reply<AcademyLive | null>> => reply(d.log, MESSAGES.readAcademy, async () => live?.view ?? null)

  return {
    readAcademy, readAcademyModel, readAcademyStandings, readAcademyRun, readAcademyEvidence, listAcademyQuests, previewAcademyImport,
    importAcademyQuest, addAcademyPractice, deleteAcademyEvidence, exportAcademy, importAcademyResults, draftAcademyLesson, saveAcademyLesson, reviewAcademyLesson, rejectAcademyLesson, redraftAcademyLesson,
    runAcademyComparison, stopAcademyRun, checkAcademyCleanup, approveAcademyRun, rollBackAcademy,
    isBusy: () => live !== null,
    // Resolves once the running comparison has ended, or at once if none is.
    settled: async () => { await live?.done },
  }
}
