import { randomBytes } from 'node:crypto'

import type { Reply } from '../../../../shared/engine_api'
import type { NoteAttachment, NoteUpload } from '../../../../shared/note_attachments'
import { NOTE_ATTACHMENTS } from '../../../../shared/note_attachments'
import type { NoteInput, NotesView } from '../../../../shared/notes'
import { NOTES_FOLDER } from '../../../../shared/notes'
import type { Audit, AuditProgress, AuditSetup, Evidence, EvidenceSource, Finding, TeacideView } from '../../../../shared/teacide'
import { AUDIT_MODES, approvedOf, fingerprintOf, isFindingDecision, PERSPECTIVES, TEACIDE_AGENT, TEACIDE_IMAGE_TYPES, TEACIDE_LIMITS } from '../../../../shared/teacide'
import { MESSAGES } from '../../../core/messages'
import { Refusal, reply } from '../../../core/reply'
import type { streamProcess } from '../../../core/stream_process'
import { checkPath } from '../../branches/domain/constants'
import { lineReader, seenIn } from '../../helpers/domain/helper_stream'
import type { Seen } from '../../helpers/domain/helper_stream'
import { scopeOf } from '../../tasks/api/scope'
import type { TasksDeps } from '../../tasks/api/scope'
import { readStore, writeStore } from '../data/audit_store'
import type { TeacideStore } from '../domain/audit_shape'
import { withStatus } from '../domain/audit_shape'
import { auditBriefOf, TEACIDE_CONTEXT_FILES } from '../domain/audit_brief'
import { auditOfReply } from '../domain/audit_reply'
import { BREW_NOTE_FOLDER, brewNoteBody, brewNoteTitle } from '../domain/brew_note'
import { filedQuestsOf } from '../domain/filed_quests'

// importImage: the notes vault's own import, which keeps a picture once by its
// content. createNote: Notes' own new note; readNotes: the realm's notes, for
// the quests sent findings became. tell: what Tea-cide is doing.
export type TeacideDeps = TasksDeps & {
  stream: typeof streamProcess
  importImage: (key: string, upload: NoteUpload) => Promise<Reply<NoteAttachment>>
  createNote: (key: string, input: NoteInput) => Promise<Reply<{ view: NotesView; id: string }>>
  readNotes: (key: string) => Promise<Reply<NotesView>>
  tell: (progress: AuditProgress) => void
}

// Tea-cide only reads: these tools are refused even where Rohan's own settings allow them.
export const TEACIDE_REFUSED_TOOLS = ['Bash', 'Edit', 'MultiEdit', 'Write', 'NotebookEdit', 'WebFetch', 'WebSearch', 'Agent', 'Task', 'mcp__queue-tea__task_looks_done'] as const

export type EvidenceInput = { upload: NoteUpload; label: string; source: EvidenceSource }
export type BrewSent = { noteId: string; title: string; count: number }

const idOf = (prefix: 'a' | 'f' | 'e') => `${prefix}-${randomBytes(4).toString('hex')}`
const plain = (text: unknown, limit: number) => (typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().slice(0, limit) : '')

const setupOf = (value: unknown): AuditSetup => {
  const v = (value ?? {}) as Record<string, unknown>
  if (!AUDIT_MODES.includes(v.mode as AuditSetup['mode']) || typeof v.area !== 'string' || !Array.isArray(v.perspectives) || !Array.isArray(v.evidence)) throw new Refusal(MESSAGES.teacideBadSetup)
  if (v.area.trim().length > TEACIDE_LIMITS.areaChars) throw new Refusal(MESSAGES.teacideAreaLong(TEACIDE_LIMITS.areaChars))
  const evidence = [...new Set(v.evidence.filter((id): id is string => typeof id === 'string'))]
  if (evidence.length === 0) throw new Refusal(MESSAGES.teacideNoEvidence)
  if (evidence.length > TEACIDE_LIMITS.evidence) throw new Refusal(MESSAGES.teacideTooMuchEvidence(TEACIDE_LIMITS.evidence))

  return { mode: v.mode as AuditSetup['mode'], area: v.area.trim(), perspectives: PERSPECTIVES.filter(p => (v.perspectives as unknown[]).includes(p)), evidence }
}

const evidenceInputOf = (value: unknown): EvidenceInput => {
  const v = (value ?? {}) as Record<string, unknown>
  const upload = (v.upload ?? {}) as Partial<NoteUpload>
  if (typeof upload.name !== 'string' || typeof upload.type !== 'string' || !(upload.bytes instanceof Uint8Array)) throw new Refusal(MESSAGES.teacideNotImage)
  const extension = upload.name.split('.').at(-1)?.toLowerCase().replace(/^jpeg$/, 'jpg') ?? ''
  if (!(TEACIDE_IMAGE_TYPES as readonly string[]).includes(extension)) throw new Refusal(MESSAGES.teacideNotImage)
  const source = v.source === 'paste' || v.source === 'capture' ? v.source : 'file'

  return { upload: upload as NoteUpload, label: plain(v.label, TEACIDE_LIMITS.labelChars) || upload.name.slice(0, TEACIDE_LIMITS.labelChars), source }
}

// Tea-cide's audits: it reads the screenshots Rohan gathered and the realm's
// own files with Claude Code, in the realm's folder and with read-only tools,
// and its answer is checked finding by finding before it is kept. Rohan's
// decisions are his alone, and only approved findings go to BrewQuest, as a
// note he files from. Nothing here changes the realm's code.
export const teacideApi = (d: TeacideDeps) => {
  const stops = new Map<string, AbortController>()
  // One change to a realm's file at a time, so an audit ending and a decision
  // made meanwhile can't undo each other.
  const turns = new Map<string, Promise<unknown>>()
  const inTurn = <T>(key: string, work: () => Promise<T>): Promise<T> => {
    const next = (turns.get(key) ?? Promise.resolve()).then(work, work)
    turns.set(key, next.catch(() => undefined))

    return next
  }
  const store = { read: (key: string) => readStore(d, key), write: (key: string, s: TeacideStore) => writeStore(d, key, s) }
  const vaultOf = (key: string) => `${d.home}/${NOTES_FOLDER}/${key}`
  const realmOf = async (key: unknown) => (await scopeOf(d, key)).key

  const readTeacide = (key: unknown): Promise<Reply<TeacideView>> =>
    reply(d.log, MESSAGES.readTeacide, async () => {
      const scope = await scopeOf(d, key)
      const realm = scope.key
      const read = await inTurn(realm, () => store.read(realm))
      const sent = read.store.audits.flatMap(a => a.findings).filter(f => f.status === 'sent')
      // Notes that won't read only cost the link to the quest; the audits still show.
      const notes = sent.length === 0 ? null : await d.readNotes(realm)
      if (notes !== null && !notes.ok) d.log.warn(`tea-cide couldn't read notes for filed quests: ${notes.error.message}`)
      const filed = notes?.ok === true ? filedQuestsOf(sent, notes.data.notes, scope.record.tasks) : {}

      return { tray: read.store.tray, audits: read.store.audits, running: stops.has(realm), setAside: read.setAside === null ? null : MESSAGES.teacideSetAside(read.setAside), filed }
    })

  const addTeacideEvidence = (key: unknown, input: unknown): Promise<Reply<Evidence>> =>
    reply(d.log, MESSAGES.addTeacideEvidence, async () => {
      const realm = await realmOf(key)
      const one = evidenceInputOf(input)
      const imported = await d.importImage(realm, one.upload)
      if (!imported.ok) throw new Refusal(imported.error.message)
      if (imported.data.kind !== 'image' || !(TEACIDE_IMAGE_TYPES as readonly string[]).includes(imported.data.path.split('.').at(-1) ?? '')) throw new Refusal(MESSAGES.teacideNotImage)

      return inTurn(realm, async () => {
        const { store: s } = await store.read(realm)
        const same = s.tray.find(e => e.path === imported.data.path)
        if (same !== undefined) return same
        if (s.tray.length >= TEACIDE_LIMITS.tray) throw new Refusal(MESSAGES.teacideTrayFull(TEACIDE_LIMITS.tray))
        const evidence: Evidence = { id: idOf('e'), path: imported.data.path, label: one.label, source: one.source, added: new Date(d.now()).toISOString() }
        await store.write(realm, { ...s, tray: [...s.tray, evidence] })

        return evidence
      })
    })

  const removeTeacideEvidence = (key: unknown, id: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.removeTeacideEvidence, async () => {
      const realm = await realmOf(key)
      await inTurn(realm, async () => {
        const { store: s } = await store.read(realm)
        await store.write(realm, { ...s, tray: s.tray.filter(e => e.id !== id) })
      })

      return null
    })

  type Ran = { kind: 'answered'; text: string } | { kind: 'trouble'; outcome: 'failed' | 'stopped'; trouble: string }

  const look = async (key: string, folder: string, order: string, stop: AbortController): Promise<Ran> => {
    let isMissing = false
    let last: Seen | null = null
    let steps = 0
    const lines = lineReader(line => {
      const seen = seenIn(line, TEACIDE_AGENT)
      if (seen === null) return
      if (seen.kind === 'doing') {
        steps += seen.doing.kind === 'thinking' ? 0 : 1
        d.tell({ key, doing: seen.doing, steps, done: false })
      } else if (seen.kind === 'missing') {
        isMissing = true
        stop.abort()
      } else last = seen
    })
    d.tell({ key, doing: null, steps, done: false })
    const argv = ['claude', '-p', '--agent', TEACIDE_AGENT, '--disallowedTools', TEACIDE_REFUSED_TOOLS.join(','), '--add-dir', `${vaultOf(key)}/${NOTE_ATTACHMENTS}`, '--output-format', 'stream-json', '--verbose', '--', order]
    d.log.debug(`tea-cide audits ${key} in ${folder}`)
    const ran = await d.stream(d.log, { argv, cwd: folder, signal: stop.signal, timeoutMs: TEACIDE_LIMITS.minutes * 60_000, env: { PATH: checkPath(d.home, process.env.PATH) } }, lines)
    const ended = last as Seen | null
    d.log.debug(`tea-cide ended with exit ${ran.exitCode}`)
    if (isMissing) return { kind: 'trouble', outcome: 'failed', trouble: MESSAGES.teacideMissing }
    if (ran.timedOut === true) return { kind: 'trouble', outcome: 'failed', trouble: MESSAGES.teacideTimedOut(TEACIDE_LIMITS.minutes) }
    // An answer that arrived before Stop is kept: the run was over by then.
    if (ended?.kind === 'done') return { kind: 'answered', text: ended.reply }
    if (stop.signal.aborted) return { kind: 'trouble', outcome: 'stopped', trouble: MESSAGES.teacideStopped }
    d.log.warn(`tea-cide failed: ${ended?.kind === 'failed' ? ended.detail : ran.stderr.slice(-2_000)}`)

    return { kind: 'trouble', outcome: 'failed', trouble: /ENOENT/.test(ran.stderr) ? MESSAGES.teacideNoClaude : MESSAGES.teacideFailed }
  }

  const runTeacideAudit = (key: unknown, input: unknown): Promise<Reply<Audit>> =>
    reply(d.log, MESSAGES.runTeacide, async () => {
      const setup = setupOf(input)
      const scope = await scopeOf(d, key)
      const realm = scope.key
      const folder = scope.ctx.projectPath
      if (!(await d.host.exists(folder))) throw new Refusal(MESSAGES.teacideFolderGone(folder))
      const { store: before } = await inTurn(realm, () => store.read(realm))
      const evidence = setup.evidence.map(id => before.tray.find(e => e.id === id))
      if (evidence.some(e => e === undefined)) throw new Refusal(MESSAGES.teacideUnknownEvidence)
      const shots = evidence as Evidence[]
      const files: string[] = []
      for (const file of TEACIDE_CONTEXT_FILES) if (await d.host.exists(`${folder}/${file}`)) files.push(file)
      const order = auditBriefOf({
        realm: { name: scope.ctx.projectName, path: folder },
        mode: setup.mode,
        area: setup.area,
        perspectives: setup.perspectives,
        evidence: shots.map(e => ({ ...e, file: `${vaultOf(realm)}/${e.path}` })),
        files,
        history: before.audits,
      })
      // After the last await before the run, so two quick starts can't both run.
      if (stops.has(realm)) throw new Refusal(MESSAGES.teacideBusy)
      const stop = new AbortController()
      stops.set(realm, stop)
      const started = new Date(d.now()).toISOString()
      let ran: Ran
      try {
        ran = await look(realm, folder, order, stop)
      } finally {
        stops.delete(realm)
        d.tell({ key: realm, doing: null, steps: 0, done: true })
      }
      const auditId = idOf('a')
      const base: Audit = { id: auditId, mode: setup.mode, area: setup.area, perspectives: setup.perspectives, evidence: shots, started, finished: new Date(d.now()).toISOString(), outcome: 'done', error: null, summary: '', findings: [], held: 0, dropped: 0 }
      let audit: Audit
      if (ran.kind === 'trouble') audit = { ...base, outcome: ran.outcome, error: ran.trouble }
      else {
        const held = new Set(before.audits.flatMap(a => a.findings).filter(f => f.status === 'dismissed' || f.status === 'rejected').map(fingerprintOf))
        const read = auditOfReply(ran.text, { auditId, mode: setup.mode, evidence: shots.map(e => e.id), held, newId: () => idOf('f') })
        if (read.kind === 'unreadable') {
          d.log.warn(`tea-cide's answer didn't read as an audit: ${read.why}`)
          audit = { ...base, outcome: 'failed', error: MESSAGES.teacideUnreadable }
        } else {
          for (const left of read.dropped) d.log.warn(`tea-cide finding left out (${left.why}): ${left.title}`)
          audit = { ...base, summary: read.summary, findings: read.findings, held: read.held, dropped: read.dropped.length }
        }
      }
      await inTurn(realm, async () => {
        const { store: now } = await store.read(realm)
        // The screenshots it looked at leave the tray; they stay with the audit.
        const used = new Set(shots.map(e => e.id))
        await store.write(realm, { ...now, tray: audit.outcome === 'done' ? now.tray.filter(e => !used.has(e.id)) : now.tray, audits: [audit, ...now.audits].slice(0, TEACIDE_LIMITS.audits) })
      })

      return audit
    })

  const stopTeacideAudit = (key: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.stopTeacide, async () => {
      if (typeof key !== 'string') throw new Refusal(MESSAGES.unknownProject)
      stops.get(key)?.abort()

      return null
    })

  const decideTeacideFinding = (key: unknown, findingId: unknown, decision: unknown): Promise<Reply<Finding>> =>
    reply(d.log, MESSAGES.decideTeacide, async () => {
      if (!isFindingDecision(decision)) throw new Refusal(MESSAGES.teacideBadDecision)
      const realm = await realmOf(key)

      return inTurn(realm, async () => {
        const { store: s } = await store.read(realm)
        const found = s.audits.flatMap(a => a.findings).find(f => f.id === findingId)
        if (found === undefined) throw new Refusal(MESSAGES.teacideUnknownFinding)
        if (found.status === 'sent') throw new Refusal(MESSAGES.teacideAlreadySent)
        const changed = withStatus(s.audits, found.id, decision, new Date(d.now()).toISOString())
        await store.write(realm, { ...s, audits: changed.audits })

        return changed.finding!
      })
    })

  const sendTeacideFindings = (key: unknown): Promise<Reply<BrewSent>> =>
    reply(d.log, MESSAGES.sendTeacide, async () => {
      const scope = await scopeOf(d, key)
      const realm = scope.key

      return inTurn(realm, async () => {
        const { store: s } = await store.read(realm)
        const approved = approvedOf(s.audits)
        if (approved.length === 0) throw new Refusal(MESSAGES.teacideNothingApproved)
        const evidence = new Map(s.audits.flatMap(a => a.evidence).map(e => [e.id, e] as const))
        const title = brewNoteTitle(scope.ctx.projectName, new Date(d.now()))
        const made = await d.createNote(realm, { title, folder: BREW_NOTE_FOLDER, body: brewNoteBody(approved, evidence), type: 'feature' })
        if (!made.ok) throw new Refusal(made.error.message)
        // The note exists from here: the findings say where they went.
        let audits = s.audits
        for (const f of approved) audits = withStatus(audits, f.id, 'sent', new Date(d.now()).toISOString(), { id: made.data.id, title }).audits
        // Tried twice, because a findings file left saying "approved" would
        // send the same findings again as a second note.
        try {
          await store.write(realm, { ...s, audits })
        } catch (first) {
          d.log.warn(`tea-cide couldn't mark findings sent to ${made.data.id}, trying again: ${String(first)}`)
          try {
            await store.write(realm, { ...s, audits })
          } catch (second) {
            d.log.error(`tea-cide made note ${made.data.id} but couldn't mark its findings sent: ${String(second)}`)
            throw new Refusal(MESSAGES.teacideSentNotMarked(title))
          }
        }

        return { noteId: made.data.id, title, count: approved.length }
      })
    })

  const isBusy = (): boolean => stops.size > 0

  return { readTeacide, addTeacideEvidence, removeTeacideEvidence, runTeacideAudit, stopTeacideAudit, decideTeacideFinding, sendTeacideFindings, isBusy }
}

export type TeacideApi = ReturnType<typeof teacideApi>
