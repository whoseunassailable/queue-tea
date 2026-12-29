import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { emptyRecord } from '../../../../../hooks/shared/records/data/datasources/record_source'
import type { Reply } from '../../../../shared/engine_api'
import type { Note, NoteInput } from '../../../../shared/notes'
import type { AuditProgress } from '../../../../shared/teacide'
import { TEACIDE_BLOCK } from '../../../../shared/teacide'
import { createLogger } from '../../../core/logger'
import { MESSAGES } from '../../../core/messages'
import { nodeHost } from '../../../core/node_host'
import type { ProcessRequest, ProcessResult, streamProcess } from '../../../core/stream_process'
import { makeTask } from '../../tasks/api/fixtures'
import { TEACIDE_REFUSED_TOOLS, teacideApi } from './teacide_api'
import * as mac from '../../../core/platform/mac'

const KEY = 'demo-abc123'
const NOW = Date.parse('2026-12-01T10:00:00Z')
const line = (event: object) => `${JSON.stringify(event)}\n`
const INIT = line({ type: 'system', subtype: 'init', agents: ['claude', 'queue-tea:tea-cide'] })
const READ = line({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: '/x/attachments/a.png' } }] } })
const FINDING = { title: 'Save looks disabled', place: 'Notes editor', category: 'visual', kind: 'visual-defect', severity: 'medium', priority: 'high', confidence: 'high', verification: 'seen', wrong: 'Grey on grey.', matters: 'People think it saved.', change: 'Use the primary colour.', evidence: ['E1'], criteria: ['Save is primary in both themes.'], test: 'Save has the primary colour.' }
const answered = (findings: unknown[] = [FINDING]) => line({ type: 'result', subtype: 'success', is_error: false, result: `Looked.\n\`\`\`${TEACIDE_BLOCK}\n${JSON.stringify({ summary: 'One thing.', findings })}\n\`\`\`` })
const ran = (exitCode: number, stderr = '', over: Partial<ProcessResult> = {}): ProcessResult => ({ exitCode, stdout: '', stderr, ...over })
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3])

let home: string
let folder: string
let told: AuditProgress[]
let requests: ProcessRequest[]
let notes: NoteInput[]
let vault: Note[] | null
let script: (request: ProcessRequest, out: (chunk: string) => void) => Promise<ProcessResult>
let logged: string[]
let makeNote: () => Reply<{ view: { notes: never[]; unreadable: never[]; folder: string }; id: string }>
let api: ReturnType<typeof teacideApi>

const data = <T>(answer: Reply<T>): T => {
  if (!answer.ok) throw new Error(answer.error.message)

  return answer.data
}
const refused = <T>(answer: Reply<T>): string => {
  if (answer.ok) throw new Error('expected a refusal')

  return answer.error.message
}
const shot = (name = 'notes.png', bytes = PNG) => api.addTeacideEvidence(KEY, { upload: { name, type: 'image/png', bytes }, label: name, source: 'file' })
const untilStopped = (request: ProcessRequest) =>
  new Promise<ProcessResult>(done => {
    if (request.signal!.aborted) done(ran(130))
    else request.signal!.addEventListener('abort', () => done(ran(130)), { once: true })
  })
const storeFile = () => join(home, '.queue-tea/teacide', `${KEY}.json`)

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'queue-tea-teacide-'))
  folder = join(home, 'demo')
  await mkdir(join(home, '.queue-tea/projects'), { recursive: true })
  await mkdir(folder)
  await writeFile(join(folder, 'CLAUDE.md'), '# Demo')
  await writeFile(`${home}/.queue-tea/projects/${KEY}.json`, JSON.stringify(emptyRecord('demo', folder)))
  told = []
  requests = []
  notes = []
  vault = []
  script = async (_, out) => {
    out(INIT + READ.slice(0, 20))
    out(READ.slice(20) + answered())

    return ran(0)
  }
  logged = []
  makeNote = () => ({ ok: true, data: { view: { notes: [], unreadable: [], folder: '/n' }, id: 'n-made0001' } })
  const log = createLogger('dev', text => logged.push(text))
  const stream = (async (_log, request, out) => {
    requests.push(request)

    return script(request, out ?? (() => {}))
  }) as typeof streamProcess
  api = teacideApi({
    host: nodeHost(log, async () => ran(0)),
    home,
    now: () => NOW,
    log,
    offsetMinutes: () => 0,
    newId: () => 't-new',
    terminal: async () => 'terminal',
    launcher: mac,
    copy: () => {},
    stream,
    // The vault's own import, in small: kept once by content.
    importImage: async (key, upload) => {
      const extension = upload.name.split('.').at(-1)!.toLowerCase()
      if (extension === 'pdf') return { ok: true, data: { path: `attachments/${'c'.repeat(64)}.pdf`, kind: 'pdf' } }
      const path = `attachments/${createHash('sha256').update(upload.bytes).digest('hex')}.${extension}`
      await mkdir(join(home, '.queue-tea/notes', key, 'attachments'), { recursive: true })
      await writeFile(join(home, '.queue-tea/notes', key, path), upload.bytes)

      return { ok: true, data: { path, kind: 'image' } }
    },
    createNote: async (_key, input) => {
      notes.push(input)

      return makeNote()
    },
    readNotes: async () => (vault === null ? { ok: false, error: { message: 'Couldn’t read the notes.' } } : { ok: true, data: { notes: vault, unreadable: [], folder: '/n' } }),
    tell: progress => told.push(progress),
  })
})
afterEach(() => rm(home, { recursive: true, force: true }))

describe('the tray', () => {
  it('starts empty, and keeps a screenshot once however often it is added', async () => {
    expect(data(await api.readTeacide(KEY))).toEqual({ tray: [], audits: [], running: false, setAside: null, filed: {} })
    const first = data(await shot())
    const again = data(await shot('copy.png'))

    expect(again.id).toBe(first.id)
    expect(first).toMatchObject({ label: 'notes.png', source: 'file', added: '2026-12-01T10:00:00.000Z' })
    expect(data(await api.readTeacide(KEY)).tray).toHaveLength(1)
  })

  it('takes only pictures', async () => {
    expect(refused(await shot('plan.pdf'))).toBe(MESSAGES.teacideNotImage)
    expect(refused(await shot('notes.svg'))).toBe(MESSAGES.teacideNotImage)
    expect(refused(await api.addTeacideEvidence(KEY, { upload: { name: 'a.png' } }))).toBe(MESSAGES.teacideNotImage)
  })

  it('refuses a realm it does not know', async () => {
    expect(refused(await api.readTeacide('nope-000000'))).toBe(MESSAGES.unknownProject)
  })

  it('removes a screenshot from the tray', async () => {
    const one = data(await shot())
    data(await api.removeTeacideEvidence(KEY, one.id))

    expect(data(await api.readTeacide(KEY)).tray).toEqual([])
  })

  it('stops at the tray limit', async () => {
    for (let i = 0; i < 24; i += 1) data(await shot(`s${i}.png`, new Uint8Array([i])))

    expect(refused(await shot('one-more.png', new Uint8Array([99])))).toBe(MESSAGES.teacideTrayFull(24))
  })
})

describe('an audit', () => {
  it('runs Tea-cide in the realm’s folder with read-only tools and the screenshots it may read', async () => {
    const one = data(await shot())
    const audit = data(await api.runTeacideAudit(KEY, { mode: 'quick', area: 'The editor', perspectives: ['first-time'], evidence: [one.id] }))

    expect(requests).toHaveLength(1)
    const argv = requests[0]!.argv
    expect(requests[0]!.cwd).toBe(folder)
    expect(argv.slice(0, 7)).toEqual(['claude', '-p', '--agent', 'queue-tea:tea-cide', '--disallowedTools', TEACIDE_REFUSED_TOOLS.join(','), '--add-dir'])
    expect(argv[7]).toBe(`${home}/.queue-tea/notes/${KEY}/attachments`)
    expect(argv.at(-2)).toBe('--')
    expect(argv.at(-1)).toContain(`E1 | ${home}/.queue-tea/notes/${KEY}/${one.path} | notes.png | picked by Rohan`)
    expect(argv.at(-1)).toContain('<area>\nThe editor\n</area>')
    expect(argv.at(-1)).toContain(': CLAUDE.md.')
    expect(requests[0]!.timeoutMs).toBe(10 * 60_000)
    expect(told.map(p => [p.doing?.kind ?? null, p.steps, p.done])).toEqual([
      [null, 0, false],
      ['reading', 1, false],
      [null, 0, true],
    ])
    expect(audit).toMatchObject({ mode: 'quick', area: 'The editor', outcome: 'done', error: null, summary: 'One thing.', held: 0, dropped: 0 })
    expect(audit.findings).toHaveLength(1)
    expect(audit.findings[0]).toMatchObject({ title: 'Save looks disabled', evidence: [one.id], status: 'open' })
    const view = data(await api.readTeacide(KEY))
    // The screenshot goes with the audit and leaves the tray.
    expect(view.tray).toEqual([])
    expect(view.audits[0]!.evidence).toEqual([one])
  })

  it('checks the setup before anything runs', async () => {
    const one = data(await shot())

    expect(refused(await api.runTeacideAudit(KEY, { mode: 'quick', area: '', perspectives: [], evidence: [] }))).toBe(MESSAGES.teacideNoEvidence)
    expect(refused(await api.runTeacideAudit(KEY, { mode: 'deep', area: '', perspectives: [], evidence: [one.id] }))).toBe(MESSAGES.teacideBadSetup)
    expect(refused(await api.runTeacideAudit(KEY, { mode: 'quick', area: 'x'.repeat(601), perspectives: [], evidence: [one.id] }))).toBe(MESSAGES.teacideAreaLong(600))
    expect(refused(await api.runTeacideAudit(KEY, { mode: 'quick', area: '', perspectives: [], evidence: ['e-unknown0'] }))).toBe(MESSAGES.teacideUnknownEvidence)
    expect(requests).toHaveLength(0)
  })

  it('keeps a failed audit with its reason, and leaves the screenshots in the tray', async () => {
    const one = data(await shot())
    script = async (_, out) => {
      out(INIT + line({ type: 'result', subtype: 'success', is_error: false, result: 'Looks fine to me.' }))

      return ran(0)
    }
    const audit = data(await api.runTeacideAudit(KEY, { mode: 'quick', area: '', perspectives: [], evidence: [one.id] }))

    expect(audit).toMatchObject({ outcome: 'failed', error: MESSAGES.teacideUnreadable, findings: [] })
    expect(data(await api.readTeacide(KEY)).tray).toEqual([one])
  })

  it('says so when Claude Code has no Tea-cide', async () => {
    const one = data(await shot())
    script = async (request, out) => {
      out(line({ type: 'system', subtype: 'init', agents: ['claude'] }))

      return untilStopped(request)
    }

    expect(data(await api.runTeacideAudit(KEY, { mode: 'quick', area: '', perspectives: [], evidence: [one.id] }))).toMatchObject({ outcome: 'failed', error: MESSAGES.teacideMissing })
  })

  it('runs one audit a realm at a time, and stops when asked', async () => {
    const one = data(await shot())
    let started: () => void = () => {}
    const isStarted = new Promise<void>(done => (started = done))
    script = async (request, out) => {
      out(INIT)
      started()

      return untilStopped(request)
    }
    const first = api.runTeacideAudit(KEY, { mode: 'quick', area: '', perspectives: [], evidence: [one.id] })
    await isStarted

    expect(data(await api.readTeacide(KEY)).running).toBe(true)
    expect(api.isBusy()).toBe(true)
    expect(refused(await api.runTeacideAudit(KEY, { mode: 'quick', area: '', perspectives: [], evidence: [one.id] }))).toBe(MESSAGES.teacideBusy)
    data(await api.stopTeacideAudit(KEY))

    expect(data(await first)).toMatchObject({ outcome: 'stopped', error: MESSAGES.teacideStopped })
    expect(api.isBusy()).toBe(false)
  })

  it('keeps the newest thirty audits', async () => {
    const one = data(await shot())
    script = async (_, out) => {
      out(INIT + line({ type: 'result', subtype: 'success', is_error: false, result: 'no block' }))

      return ran(0)
    }
    for (let i = 0; i < 31; i += 1) data(await api.runTeacideAudit(KEY, { mode: 'quick', area: '', perspectives: [], evidence: [one.id] }))

    expect(data(await api.readTeacide(KEY)).audits).toHaveLength(30)
  })
})

describe('deciding and sending', () => {
  const audited = async () => {
    const one = data(await shot())

    return data(await api.runTeacideAudit(KEY, { mode: 'critique', area: '', perspectives: [], evidence: [one.id] }))
  }

  it('records each decision, and undoing one puts it back to deciding', async () => {
    const id = (await audited()).findings[0]!.id

    expect(data(await api.decideTeacideFinding(KEY, id, 'deferred'))).toMatchObject({ status: 'deferred', decided: '2026-12-01T10:00:00.000Z' })
    expect(data(await api.decideTeacideFinding(KEY, id, 'open'))).toMatchObject({ status: 'open', decided: null })
    expect(refused(await api.decideTeacideFinding(KEY, id, 'sent'))).toBe(MESSAGES.teacideBadDecision)
    expect(refused(await api.decideTeacideFinding(KEY, 'f-gone0000', 'approved'))).toBe(MESSAGES.teacideUnknownFinding)
  })

  it('holds back a finding Rohan dismissed when the next audit reports it again', async () => {
    const id = (await audited()).findings[0]!.id
    data(await api.decideTeacideFinding(KEY, id, 'dismissed'))
    const next = await audited()

    expect(next).toMatchObject({ findings: [], held: 1 })
    expect(requests.at(-1)!.argv.at(-1)).toContain('<decided>\n- Save looks disabled (visual-defect, Notes editor, dismissed)\n</decided>')
  })

  it('sends only approved findings to BrewQuest as one note, once', async () => {
    const id = (await audited()).findings[0]!.id

    expect(refused(await api.sendTeacideFindings(KEY))).toBe(MESSAGES.teacideNothingApproved)
    data(await api.decideTeacideFinding(KEY, id, 'approved'))
    const sent = data(await api.sendTeacideFindings(KEY))

    expect(sent).toEqual({ noteId: 'n-made0001', title: 'Tea-cide findings for demo, 2026-12-01 10:00', count: 1 })
    expect(notes).toHaveLength(1)
    expect(notes[0]).toMatchObject({ title: sent.title, folder: 'Tea-cide', type: 'feature' })
    expect(notes[0]!.body).toContain('- [ ] Save looks disabled (Notes editor; confirmed visual defect, medium severity, high priority, medium, 2 points)')
    expect(notes[0]!.body).toContain('    - Targeted test for Tea-DD: Save has the primary colour.')
    const after = data(await api.readTeacide(KEY)).audits[0]!.findings[0]!
    expect(after).toMatchObject({ status: 'sent', note: { id: 'n-made0001', title: sent.title } })
    expect(refused(await api.decideTeacideFinding(KEY, id, 'open'))).toBe(MESSAGES.teacideAlreadySent)
    expect(refused(await api.sendTeacideFindings(KEY))).toBe(MESSAGES.teacideNothingApproved)
  })

  it('shows the quest a sent finding became once BrewQuest files it, and none before', async () => {
    const id = (await audited()).findings[0]!.id
    data(await api.decideTeacideFinding(KEY, id, 'approved'))
    const sent = data(await api.sendTeacideFindings(KEY))

    expect(data(await api.readTeacide(KEY)).filed).toEqual({})
    const line = notes[0]!.body.split('\n').find(one => one.startsWith('- [ ] '))!.slice(6)
    const record = { ...emptyRecord('demo', folder), tasks: [makeTask({ id: 't-7', title: 'Make Save look enabled', state: 'queued' }), makeTask({ id: 't-6', title: 'Tea-cide findings', state: 'queued' })] }
    await writeFile(`${home}/.queue-tea/projects/${KEY}.json`, JSON.stringify(record))
    vault = [{ id: sent.noteId, quests: [{ id: 't-6', item: null }, { id: 't-7', item: line }] } as unknown as Note]

    expect(data(await api.readTeacide(KEY)).filed).toEqual({ [id]: [{ id: 't-7', title: 'Make Save look enabled', state: 'queued' }] })
  })

  it('still reads its audits when the notes do not read', async () => {
    const id = (await audited()).findings[0]!.id
    data(await api.decideTeacideFinding(KEY, id, 'approved'))
    data(await api.sendTeacideFindings(KEY))
    vault = null
    const view = data(await api.readTeacide(KEY))

    expect(view.audits[0]!.findings[0]!.status).toBe('sent')
    expect(view.filed).toEqual({})
    expect(logged.some(line => line.includes('couldn\'t read notes for filed quests'))).toBe(true)
  })
})

describe('the file on disk', () => {
  it('sets aside a file that does not read and starts afresh', async () => {
    await mkdir(join(home, '.queue-tea/teacide'), { recursive: true })
    await writeFile(storeFile(), '{ broken')
    const view = data(await api.readTeacide(KEY))

    expect(view.tray).toEqual([])
    expect(view.setAside).toContain(`${KEY}.unreadable-2026-12-01T10-00-00-000Z.json`)
    expect((await readdir(join(home, '.queue-tea/teacide'))).sort()).toEqual([`${KEY}.unreadable-2026-12-01T10-00-00-000Z.json`])
  })

  it('writes what it keeps as readable JSON', async () => {
    data(await shot())

    expect(JSON.parse(await readFile(storeFile(), 'utf8'))).toMatchObject({ format: 1, tray: [{ label: 'notes.png' }], audits: [] })
  })
})

// Cases Tea-DD found missing when it reviewed these tests.
describe('what can go wrong in a run', () => {
  const SETUP = (evidence: string[], mode: 'quick' | 'critique' = 'quick') => ({ mode, area: '', perspectives: [], evidence })

  it('ends done and empty with Tea-cide’s verdict when nothing is wrong', async () => {
    const one = data(await shot())
    script = async (_, out) => (out(INIT + answered([])), ran(0))

    expect(data(await api.runTeacideAudit(KEY, SETUP([one.id])))).toMatchObject({ outcome: 'done', error: null, summary: 'One thing.', findings: [], held: 0, dropped: 0 })
  })

  it.each([
    ['the time limit', ran(124, '', { timedOut: true }), MESSAGES.teacideTimedOut(10)],
    ['no Claude Code', ran(127, 'spawn claude ENOENT\n    at onexit'), MESSAGES.teacideNoClaude],
    ['a crash', ran(1, 'TypeError: boom\n    at onexit'), MESSAGES.teacideFailed],
  ])('after %s it says what went wrong in plain words and keeps the tray', async (_, result, message) => {
    const one = data(await shot())
    script = async (_r, out) => (out(INIT), result)
    const audit = data(await api.runTeacideAudit(KEY, SETUP([one.id])))

    expect(audit).toMatchObject({ outcome: 'failed', error: message, findings: [] })
    expect(audit.error).not.toMatch(/ENOENT|TypeError|onexit/)
    expect(data(await api.readTeacide(KEY)).tray).toEqual([one])
  })

  it('a stopped run leaves the tray, stays in History, and the next run starts', async () => {
    const one = data(await shot())
    let started = () => {}
    const isStarted = new Promise<void>(done => (started = done))
    script = async (request, out) => (out(INIT + READ), started(), untilStopped(request))
    const first = api.runTeacideAudit(KEY, SETUP([one.id]))
    await isStarted
    data(await api.stopTeacideAudit(KEY))

    expect(data(await first)).toMatchObject({ outcome: 'stopped', findings: [] })
    const view = data(await api.readTeacide(KEY))
    expect([view.running, view.tray, view.audits[0]!.outcome]).toEqual([false, [one], 'stopped'])
    script = async (_, out) => (out(INIT + answered()), ran(0))
    expect(data(await api.runTeacideAudit(KEY, SETUP([one.id]))).outcome).toBe('done')
  })

  it('keeps an answer that arrived before Stop was pressed', async () => {
    const one = data(await shot())
    let answeredNow = () => {}
    const hasAnswered = new Promise<void>(done => (answeredNow = done))
    script = async (request, out) => (out(INIT + answered()), answeredNow(), untilStopped(request))
    const run = api.runTeacideAudit(KEY, SETUP([one.id]))
    await hasAnswered
    data(await api.stopTeacideAudit(KEY))

    expect(data(await run)).toMatchObject({ outcome: 'done', findings: [{ title: 'Save looks disabled' }] })
  })

  it('points labels at the right screenshot and marks down a finding whose labels were made up', async () => {
    const a = data(await shot('a.png', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1])))
    const b = data(await shot('b.png', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 2])))
    script = async (_, out) => (out(INIT + answered([{ ...FINDING, evidence: ['E2'] }, { ...FINDING, title: 'Made-up proof', evidence: ['E3', b.id, 'attachments/x.png'] }])), ran(0))
    const audit = data(await api.runTeacideAudit(KEY, SETUP([a.id, b.id], 'critique')))

    expect(audit.findings.map(f => [f.title, f.kind, f.evidence, f.test])).toEqual([
      ['Save looks disabled', 'visual-defect', [b.id], 'Save has the primary colour.'],
      ['Made-up proof', 'hypothesis', [], null],
    ])
  })

  it('leaves out a finding with a bad field, names the field in the log, and keeps the rest', async () => {
    const one = data(await shot())
    script = async (_, out) => (out(INIT + answered([FINDING, { ...FINDING, title: 'Odd one', severity: 'huge' }])), ran(0))

    expect(data(await api.runTeacideAudit(KEY, SETUP([one.id], 'critique')))).toMatchObject({ findings: [{ title: 'Save looks disabled' }], dropped: 1 })
    expect(logged.join('\n')).toMatch(/Odd one/)
  })
})

describe('decisions over time', () => {
  const SECOND = { ...FINDING, title: 'Tab order skips Save' }
  const audited = async (findings: unknown[]) => {
    const one = data(await shot())
    script = async (_, out) => (out(INIT + answered(findings)), ran(0))

    return data(await api.runTeacideAudit(KEY, { mode: 'critique', area: '', perspectives: [], evidence: [one.id] }))
  }

  it('holds back a rejected finding however it is cased or punctuated, but not a deferred one', async () => {
    const [save, tab] = (await audited([FINDING, SECOND])).findings
    data(await api.decideTeacideFinding(KEY, save!.id, 'rejected'))
    data(await api.decideTeacideFinding(KEY, tab!.id, 'deferred'))
    const next = await audited([{ ...FINDING, title: 'SAVE looks — disabled!' }, SECOND])

    expect([next.findings.map(f => f.title), next.held]).toEqual([['Tab order skips Save'], 1])
  })

  it('holds back a dismissed defect that comes back marked down for made-up evidence', async () => {
    const save = (await audited([FINDING])).findings[0]!
    data(await api.decideTeacideFinding(KEY, save.id, 'dismissed'))
    const next = await audited([{ ...FINDING, evidence: ['E9'] }])

    expect([next.findings, next.held]).toEqual([[], 1])
  })

  it.each(['approved', 'rejected', 'deferred', 'dismissed', 'investigate'] as const)('%s is on disk, so it survives a restart, and undoes back to open', async decision => {
    const id = (await audited([FINDING])).findings[0]!.id
    data(await api.decideTeacideFinding(KEY, id, decision))
    const onDisk = JSON.parse(await readFile(storeFile(), 'utf8')) as { audits: { findings: { id: string; status: string }[] }[] }

    expect(onDisk.audits[0]!.findings.find(f => f.id === id)!.status).toBe(decision)
    expect(data(await api.decideTeacideFinding(KEY, id, 'open'))).toMatchObject({ status: 'open', decided: null })
  })

  it('two sends at once make one note', async () => {
    const id = (await audited([FINDING])).findings[0]!.id
    data(await api.decideTeacideFinding(KEY, id, 'approved'))
    // Either send may reach the queue first: one makes the note, the other finds nothing left to send.
    const answers = await Promise.all([api.sendTeacideFindings(KEY), api.sendTeacideFindings(KEY)])

    expect([answers.filter(a => a.ok).length, answers.filter(a => !a.ok).map(refused), notes.length]).toEqual([1, [MESSAGES.teacideNothingApproved], 1])
  })

  it('a note that can’t be made leaves the findings approved to send again', async () => {
    const id = (await audited([FINDING])).findings[0]!.id
    data(await api.decideTeacideFinding(KEY, id, 'approved'))
    makeNote = () => ({ ok: false, error: { message: 'Couldn’t save the note.' } }) as never

    expect(refused(await api.sendTeacideFindings(KEY))).toBe('Couldn’t save the note.')
    expect(data(await api.readTeacide(KEY)).audits[0]!.findings[0]).toMatchObject({ status: 'approved', note: null })
  })

  it('names the note it made when it can’t mark the findings sent, so they aren’t sent twice blind', async () => {
    const id = (await audited([FINDING])).findings[0]!.id
    data(await api.decideTeacideFinding(KEY, id, 'approved'))
    // A folder where the store writes its next copy makes every write fail.
    await mkdir(`${storeFile()}.tmp`)
    const message = refused(await api.sendTeacideFindings(KEY))

    expect(message).toBe(MESSAGES.teacideSentNotMarked(notes[0]!.title))
    expect(logged.join('\n')).toMatch(/n-made0001/)
  })
})
