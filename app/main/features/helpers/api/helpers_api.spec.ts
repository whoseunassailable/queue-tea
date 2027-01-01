import { shellEnv, shellFile, testShell, windows } from '../../../../tools/test_shell'
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { RunResult } from '../../../../../hooks/core/host/host'
import { emptyRecord } from '../../../../../hooks/shared/records/data/datasources/record_source'
import type { MergeStage } from '../../../../shared/branches'
import type { HelperJob } from '../../../../shared/engine_api'
import { createLogger } from '../../../core/logger'
import { MESSAGES } from '../../../core/messages'
import { nodeHost } from '../../../core/node_host'
import { streamProcess } from '../../../core/stream_process'
import type { ProcessRequest } from '../../../core/stream_process'
import { mergeOperation } from '../../../../renderer/features/branches/test_fixtures'
import { makeTask } from '../../tasks/api/fixtures'
import { HELPER_LIMITS } from '../domain/helper_stream'
import { CONCILE_ONLY } from '../domain/concile_brief'
import { helpersApi } from './helpers_api'
import * as mac from '../../../core/platform/mac'

const KEY = 'demo-abc123'
const NOW = Date.parse('2026-11-06T09:00:00Z')
const line = (event: object) => `${JSON.stringify(event)}\n`
const INIT = line({ type: 'system', subtype: 'init', agents: ['claude', 'queue-tea:tea-dd', 'queue-tea:chai-pter', 'queue-tea:tea-concile'] })
const READ = line({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: '/x/timer.ts' } }] } })
const DONE = line({ type: 'result', subtype: 'success', is_error: false, result: 'Added three tests.' })
const TALKING = ['claude', '-p', '--agent', 'queue-tea:tea-dd', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--replay-user-messages', '--permission-prompt-tool', 'stdio', '--permission-mode', 'auto']
const ran = (exitCode: number, stderr = ''): RunResult => ({ exitCode, stdout: '', stderr })

let home: string
let folder: string
let told: HelperJob[][]
let requests: ProcessRequest[]
let script: (request: ProcessRequest, out: (chunk: string) => void) => Promise<RunResult>
let api: ReturnType<typeof helpersApi>

const last = (): HelperJob[] => told[told.length - 1] ?? []
const jobOf = (helper: string) => last().find(job => job.helper === helper)
const seed = (tasks = [makeTask({ id: 'a' })]) => writeFile(`${home}/.queue-tea/projects/${KEY}.json`, JSON.stringify({ ...emptyRecord('demo', folder), tasks }))
const data = <T>(reply: { ok: true; data: T } | { ok: false; error: { message: string } }): T => {
  if (!reply.ok) throw new Error(reply.error.message)

  return reply.data
}
// A run that waits until it is stopped, as a long order would. Like the real
// one, it ends at once when the stop came first.
const untilStopped = (request: ProcessRequest) =>
  new Promise<RunResult>(done => {
    if (request.signal!.aborted) done(ran(130))
    else request.signal!.addEventListener('abort', () => done(ran(130)), { once: true })
  })

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'queue-tea-helpers-'))
  folder = join(home, 'demo')
  await mkdir(join(home, '.queue-tea/projects'), { recursive: true })
  await mkdir(folder)
  await seed()
  told = []
  requests = []
  script = async (_, out) => {
    out(INIT + READ.slice(0, 20))
    out(READ.slice(20) + DONE)

    return ran(0)
  }
  const log = createLogger('dev', () => {})
  const stream = (async (_log, request, out) => {
    requests.push(request)

    return script(request, out ?? (() => {}))
  }) as typeof streamProcess
  api = helpersApi({ host: nodeHost(log, async () => ran(0)), home, now: () => NOW, log, offsetMinutes: () => 60, newId: () => 't-new', terminal: async () => 'terminal', launcher: mac, copy: () => {}, stream, tell: jobs => told.push(jobs) })
})
afterEach(() => rm(home, { recursive: true, force: true }))

// A real shell starts slowly while the whole suite runs.
const REAL_WAIT = { timeout: 5_000 }

describe('sending a helper an order', () => {
  it('runs Claude Code as that helper in the realm, and keeps the window told', async () => {
    const job = data(await api.sendHelper(KEY, 'tea-dd', '  Write tests for the timer  '))

    expect(job).toMatchObject({ helper: 'tea-dd', realm: KEY, folder, order: 'Write tests for the timer', status: 'working' })
    await vi.waitFor(() => expect(jobOf('tea-dd')?.status).toBe('done'))
    expect(requests[0]).toMatchObject({ cwd: folder, argv: TALKING })
    expect(requests[0]?.argv.join(' ')).not.toContain('Write tests')
    expect(told.some(jobs => jobs[0]?.doing?.target === 'timer.ts')).toBe(true)
    expect(jobOf('tea-dd')).toMatchObject({ reply: 'Added three tests.', steps: 1, doing: null, finished: NOW })
    expect(data(await api.readHelpers())).toEqual(last())
  })

  it('takes no order for Tea-cide, which runs only from its audit workspace with tools that read', async () => {
    const answer = await api.sendHelper(KEY, 'tea-cide', 'Look at the Notes page')

    expect(answer.ok ? null : answer.error.message).toBe(MESSAGES.helperTeacideOrder)
    expect(requests).toEqual([])
  })

  it('works in the worktree of the quest under way', async () => {
    const worktree = join(home, 'demo-wt')
    await mkdir(worktree)
    await seed([makeTask({ id: 'a', state: 'current', worktreePath: worktree })])

    data(await api.sendHelper(KEY, 'tea-dd', 'Test it'))

    await vi.waitFor(() => expect(requests[0]?.cwd).toBe(worktree))
  })

  it('takes one order at a time per helper, while the others stay free', async () => {
    script = untilStopped
    data(await api.sendHelper(KEY, 'tea-dd', 'First'))

    expect(await api.sendHelper(KEY, 'tea-dd', 'Second')).toEqual({ ok: false, error: { message: MESSAGES.helperBusy } })
    expect((await api.sendHelper(KEY, 'chai-pter', 'Write it up')).ok).toBe(true)
    expect(api.isBusy()).toBe(true)
    data(await api.stopHelper('tea-dd'))
    data(await api.stopHelper('chai-pter'))
    await vi.waitFor(() => expect(api.isBusy()).toBe(false))
  })

  it('starts one run when two sends for the same helper land at once', async () => {
    script = untilStopped

    const both = await Promise.all([api.sendHelper(KEY, 'tea-dd', 'First'), api.sendHelper(KEY, 'tea-dd', 'Second')])

    expect(both.filter(answer => answer.ok)).toHaveLength(1)
    expect(both).toContainEqual({ ok: false, error: { message: MESSAGES.helperBusy } })
    expect(requests).toHaveLength(1)
    data(await api.stopHelper('tea-dd'))
    await vi.waitFor(() => expect(api.isBusy()).toBe(false))
  })

  it('counts a step for each tool, not for thinking', async () => {
    const think = line({ type: 'assistant', message: { content: [{ type: 'text', text: 'Let me look.' }] } })
    script = async (_, out) => {
      out(INIT + think + READ + think + READ + DONE)

      return ran(0)
    }
    data(await api.sendHelper(KEY, 'tea-dd', 'Test it'))

    await vi.waitFor(() => expect(jobOf('tea-dd')).toMatchObject({ status: 'done', steps: 2 }))
    expect(told.some(jobs => jobs[0]?.doing?.kind === 'thinking')).toBe(true)
  })

  it('fails plainly when the run ends without an answer', async () => {
    script = async (_, out) => {
      out(INIT + READ)

      return ran(0)
    }
    data(await api.sendHelper(KEY, 'tea-dd', 'Test it'))

    await vi.waitFor(() => expect(jobOf('tea-dd')).toMatchObject({ status: 'failed', error: MESSAGES.helperFailed, doing: null, finished: NOW }))
  })

  it('stops when told to', async () => {
    script = untilStopped
    data(await api.sendHelper(KEY, 'tea-dd', 'A long one'))

    data(await api.stopHelper('tea-dd'))

    await vi.waitFor(() => expect(jobOf('tea-dd')?.status).toBe('stopped'))
  })

  it("stops and says so when Claude Code doesn't have the helper", async () => {
    script = (request, out) => {
      out(line({ type: 'system', subtype: 'init', agents: ['claude'] }))

      return untilStopped(request)
    }
    data(await api.sendHelper(KEY, 'tea-dd', 'Test it'))

    await vi.waitFor(() => expect(jobOf('tea-dd')).toMatchObject({ status: 'failed', error: MESSAGES.helperMissing }))
  })

  it("says Claude Code couldn't be found", async () => {
    script = async () => ran(1, 'spawn claude ENOENT')
    data(await api.sendHelper(KEY, 'tea-dd', 'Test it'))

    await vi.waitFor(() => expect(jobOf('tea-dd')).toMatchObject({ status: 'failed', error: MESSAGES.helperNoClaude }))
  })

  it('says an order that ran out of time was stopped', async () => {
    script = async () => ran(130)
    data(await api.sendHelper(KEY, 'tea-dd', 'Test it'))

    await vi.waitFor(() => expect(jobOf('tea-dd')).toMatchObject({ status: 'failed', error: MESSAGES.helperTimedOut(HELPER_LIMITS.runMinutes) }))
  })

  it('fails plainly when the run ends in an error', async () => {
    script = async (_, out) => {
      out(INIT + line({ type: 'result', subtype: 'error_during_execution', is_error: true }))

      return ran(1)
    }
    data(await api.sendHelper(KEY, 'tea-dd', 'Test it'))

    await vi.waitFor(() => expect(jobOf('tea-dd')).toMatchObject({ status: 'failed', error: MESSAGES.helperFailed }))
  })
})

// A stand-in session that talks: it hands on what the app says, and ends once
// its input is closed.
const session = (first: string, on: (said: Record<string, unknown>, out: (text: string) => void) => void) => {
  script = (request, out) =>
    new Promise(done => {
      request.signal?.addEventListener('abort', () => done(ran(130)), { once: true })
      out(first)
      let isOpen = true
      request.talk?.({
        write: text => {
          if (isOpen) on(JSON.parse(text), out)
        },
        end: () => {
          isOpen = false
          done(ran(0))
        },
      })
    })
}
const START = line({ type: 'system', subtype: 'init', session_id: 's-1', agents: ['queue-tea:tea-dd'] })
const TOOK = line({ type: 'user', isReplay: true, message: { role: 'user', content: '' } })
const wants = (id: string, tool_name: string, input: object) => line({ type: 'control_request', request_id: id, request: { subtype: 'can_use_tool', tool_name, input } })
const replied = (result: string) => line({ type: 'result', subtype: 'success', is_error: false, result })
const wordsOf = (said: Record<string, unknown>) => (said.message as { content?: string } | undefined)?.content
const now = () => jobOf('tea-dd')

describe('talking with a helper while it works', () => {
  it('asks in the app before it does what needs a yes, and does exactly that', async () => {
    const answers: unknown[] = []
    session(START, (said, out) => {
      if (said.type === 'user') return out(TOOK + wants('r1', 'Bash', { command: 'npm install' }))
      answers.push(said.response)
      out(replied('Installed.'))
    })
    data(await api.sendHelper(KEY, 'tea-dd', 'Install it'))
    await vi.waitFor(() => expect(now()?.asks).toMatchObject([{ id: 'r1', kind: 'permission', what: 'npm install' }]))

    data(await api.answerHelper('tea-dd', 'r1', { kind: 'allow' }))

    await vi.waitFor(() => expect(now()).toMatchObject({ status: 'done', reply: 'Installed.', asks: [] }))
    expect(answers).toEqual([{ subtype: 'success', request_id: 'r1', response: { behavior: 'allow', updatedInput: { command: 'npm install' } } }])
  })

  it('says no by itself to a commit or a push, which are the person’s to make', async () => {
    const answers: unknown[] = []
    session(START, (said, out) => {
      if (said.type === 'user') return out(TOOK + wants('r1', 'PowerShell', { command: 'git.exe push' }))
      answers.push((said.response as { response: unknown }).response)
      out(replied('I left it to you.'))
    })
    data(await api.sendHelper(KEY, 'tea-dd', 'Push it'))
    await vi.waitFor(() => expect(now()).toMatchObject({ status: 'done', reply: 'I left it to you.' }))
    expect(answers).toMatchObject([{ behavior: 'deny', message: expect.stringContaining('commits and pushes') }])
    expect(told.some(jobs => jobs.some(job => job.asks.length > 0))).toBe(false)
  })

  it('answers each thing once', async () => {
    session(START, (said, out) => {
      if (said.type === 'user') out(TOOK + wants('r1', 'Bash', { command: 'npm install' }))
    })
    data(await api.sendHelper(KEY, 'tea-dd', 'Install it'))
    await vi.waitFor(() => expect(now()?.asks).toHaveLength(1))

    expect(await api.answerHelper('tea-dd', 'r1', { kind: 'maybe' })).toEqual({ ok: false, error: { message: MESSAGES.badValue } })
    expect(await api.answerHelper('tea-dd', 'r1', { kind: 'said', answers: ['yes'] })).toEqual({ ok: false, error: { message: MESSAGES.badValue } })
    data(await api.answerHelper('tea-dd', 'r1', { kind: 'deny' }))
    expect(await api.answerHelper('tea-dd', 'r1', { kind: 'allow' })).toEqual({ ok: false, error: { message: MESSAGES.helperAskGone } })
    data(await api.stopHelper('tea-dd'))
  })

  it('never takes typed words for a yes', async () => {
    const heard: string[] = []
    session(START, (said, out) => {
      heard.push(String(said.type))
      if (wordsOf(said) === 'Install it') out(TOOK + wants('r1', 'Bash', { command: 'npm install' }))
    })
    data(await api.sendHelper(KEY, 'tea-dd', 'Install it'))
    await vi.waitFor(() => expect(now()?.asks).toHaveLength(1))

    data(await api.tellHelper(KEY, 'tea-dd', 'yes'))

    expect(heard).toEqual(['user', 'user'])
    expect(now()).toMatchObject({ asks: [{ id: 'r1' }], unread: 1 })
    data(await api.stopHelper('tea-dd'))
    await vi.waitFor(() => expect(now()).toMatchObject({ status: 'stopped', asks: [] }))
  })

  it("hands on the answers to the helper's own questions", async () => {
    let got: unknown
    session(START, (said, out) => {
      if (said.type === 'user') return out(TOOK + wants('r1', 'AskUserQuestion', { questions: [{ question: 'Which?', header: '', options: [{ label: 'A' }, { label: 'B' }] }] }))
      got = (said.response as { response: { updatedInput: { answers: unknown } } }).response.updatedInput.answers
      out(replied('B it is.'))
    })
    data(await api.sendHelper(KEY, 'tea-dd', 'Pick one'))
    await vi.waitFor(() => expect(now()?.asks[0]?.kind).toBe('question'))

    expect((await api.answerHelper('tea-dd', 'r1', { kind: 'said', answers: [] })).ok).toBe(false)
    data(await api.answerHelper('tea-dd', 'r1', { kind: 'said', answers: ['B'] }))

    await vi.waitFor(() => expect(now()?.reply).toBe('B it is.'))
    expect(got).toEqual({ 'Which?': 'B' })
  })

  it('hands words on while it works, and waits for the answer to them too', async () => {
    session(START, (said, out) => {
      if (wordsOf(said) === 'Test it') return out(TOOK + READ)
      out(replied('First part.') + TOOK + replied('And the second case.'))
    })
    data(await api.sendHelper(KEY, 'tea-dd', 'Test it'))
    await vi.waitFor(() => expect(now()?.steps).toBe(1))

    data(await api.tellHelper(KEY, 'tea-dd', 'Add the second case'))

    await vi.waitFor(() => expect(now()).toMatchObject({ status: 'done', unread: 0, reply: 'First part.\n\nAnd the second case.' }))
  })

  it('keeps its steps and the files it really changed', async () => {
    const edit = (id: string, path: string) => line({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name: 'Write', input: { file_path: join(folder, path) } }] } })
    const ended = (id: string, is_error: boolean) => line({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, is_error }] } })
    session(START, (_, out) => out(TOOK + edit('t1', 'src/a.test.ts') + ended('t1', false) + edit('t2', 'no.ts') + ended('t2', true) + edit('t3', 'src/a.test.ts') + ended('t3', false) + replied('Done.')))
    data(await api.sendHelper(KEY, 'tea-dd', 'Test it'))

    await vi.waitFor(() => expect(now()).toMatchObject({ status: 'done', changed: ['src/a.test.ts'], session: 's-1' }))
    expect(now()?.did.map(step => step.target)).toEqual(['a.test.ts', 'no.ts', 'a.test.ts'])
  })

  it('takes words only for a helper at work in that realm', async () => {
    expect(await api.tellHelper(KEY, 'tea-dd', 'Hi')).toEqual({ ok: false, error: { message: MESSAGES.helperNotAtWork } })
  })

  it('takes back a question Claude Code no longer asks', async () => {
    session(START, (_, out) => out(TOOK + wants('r1', 'Bash', { command: 'ls' }) + line({ type: 'control_cancel_request', request_id: 'r1' }) + replied('Never mind.')))
    data(await api.sendHelper(KEY, 'tea-dd', 'Look'))

    await vi.waitFor(() => expect(now()).toMatchObject({ status: 'done', asks: [] }))
  })
})

describe('carrying a talk on', () => {
  it('goes on with the session it had, in its folder', async () => {
    const heard: unknown[] = []
    session(START, (said, out) => {
      heard.push(wordsOf(said))
      out(TOOK + replied('Because of the clock.'))
    })
    data(await api.carryOn(KEY, 'tea-dd', { session: 's-1', folder }, 'Why did it fail?', 'the whole talk'))

    await vi.waitFor(() => expect(now()).toMatchObject({ status: 'done', order: 'Why did it fail?', reply: 'Because of the clock.' }))
    expect(requests[0]?.argv).toEqual([...TALKING, '--resume', 's-1'])
    expect(heard).toEqual(['Why did it fail?'])
  })

  it('starts again with what was said when Claude Code no longer has that session', async () => {
    const heard: unknown[] = []
    script = async (request, out) => {
      if (request.argv.includes('--resume')) return ran(1, 'No conversation found with session ID: s-1')
      request.talk?.({ write: text => heard.push(wordsOf(JSON.parse(text))), end: () => {} })
      out(START + TOOK + replied('Here again.'))

      return ran(0)
    }
    data(await api.carryOn(KEY, 'tea-dd', { session: 's-1', folder }, 'Why?', 'the whole talk'))

    await vi.waitFor(() => expect(now()).toMatchObject({ status: 'done', order: 'Why?', reply: 'Here again.' }))
    expect(heard).toEqual(['the whole talk'])
  })

  it('goes on only in the realm’s folder or a quest’s own', async () => {
    const [elsewhere, tree] = [join(home, 'elsewhere'), join(home, 'tree')]
    for (const path of [elsewhere, tree]) await mkdir(path)
    await seed([makeTask({ id: 'a', state: 'current', worktreePath: tree })])
    expect((await api.carryOn(KEY, 'tea-dd', { session: 's-1', folder: elsewhere }, 'Why?', 'x')).ok).toBe(false)
    expect(requests).toEqual([])
    expect((await api.carryOn(KEY, 'tea-dd', { session: 's-1', folder: tree }, 'Why?', 'x')).ok).toBe(true)
  })

  it('takes no session name that a program could read as an option', async () => {
    expect((await api.carryOn(KEY, 'tea-dd', { session: '--help', folder }, 'Why?', 'x')).ok).toBe(false)
    expect(requests).toEqual([])
  })
})

describe('sending a helper to resolve a merge', () => {
  const OP = '12345678-1234-1234-1234-123456789abc'
  const integration = () => join(home, '.queue-tea/integrations', KEY)
  const prepare = async (stage: MergeStage = 'conflicts') => {
    await mkdir(join(integration(), OP, 'worktree'), { recursive: true })
    await writeFile(join(integration(), `${OP}.json`), JSON.stringify(mergeOperation({ key: KEY, id: OP, stage, source: 'task/guild', target: 'main' })))
  }

  it("runs Tea-Concile in that merge's own folder, with what both quests were for", async () => {
    await seed([
      makeTask({ id: 'one', title: 'Calm timer', branch: 'task/guild', description: 'A timer that never flashes', criteria: ['The timer fades in'] }),
      makeTask({ id: 'two', title: 'Main line', branch: 'main', description: 'Keep the release line green' }),
    ])
    await prepare()

    const job = data(await api.concileMerge(KEY, 'tea-concile', OP))

    expect(job).toMatchObject({ helper: 'tea-concile', realm: KEY, merge: OP, folder: join(integration(), OP, 'worktree'), status: 'working' })
    expect(job.order).toContain('queue-tea:tea-concile')
    expect(job.order).toContain('task/guild into main')
    for (const intent of ['Calm timer', 'A timer that never flashes', 'The timer fades in', 'Main line', 'Keep the release line green']) expect(job.order).toContain(intent)
    await vi.waitFor(() => expect(jobOf('tea-concile')?.status).toBe('done'))
    expect(requests[0]).toMatchObject({ cwd: join(integration(), OP, 'worktree') })
    expect(requests[0]?.argv.slice(0, 4)).toEqual(['claude', '-p', '--agent', 'queue-tea:tea-concile'])
  })

  it('sends only Tea-Concile to a merge', async () => {
    await prepare()

    expect(await api.concileMerge(KEY, 'commit-chai-n', OP)).toEqual({ ok: false, error: { message: CONCILE_ONLY } })
    expect(await api.concileMerge(KEY, 'tea-dd', OP)).toEqual({ ok: false, error: { message: CONCILE_ONLY } })
    expect(requests).toEqual([])
  })

  it('refuses a merge with no conflicts left, one it cannot find, and a busy helper', async () => {
    await prepare('ready')
    expect(await api.concileMerge(KEY, 'tea-concile', OP)).toEqual({ ok: false, error: { message: MESSAGES.helperNoConflicts } })
    expect(await api.concileMerge(KEY, 'tea-concile', '../escape')).toMatchObject({ ok: false })
    expect(await api.concileMerge(KEY, 'not-one', OP)).toEqual({ ok: false, error: { message: MESSAGES.badValue } })
    await prepare()
    script = untilStopped
    data(await api.sendHelper(KEY, 'tea-concile', 'Reconcile the open merge'))
    expect(await api.concileMerge(KEY, 'tea-concile', OP)).toEqual({ ok: false, error: { message: MESSAGES.helperBusy } })
    data(await api.stopHelper('tea-concile'))
    expect(requests).toHaveLength(1)
  })

  it('an order from the Guild Hall belongs to no merge', async () => {
    expect(data(await api.sendHelper(KEY, 'tea-dd', 'Test it')).merge).toBeNull()
  })
})

describe('what it refuses', () => {
  it('a helper that is not one, or an order that is empty or too long', async () => {
    expect(await api.sendHelper(KEY, 'barista', 'Hi')).toEqual({ ok: false, error: { message: MESSAGES.badValue } })
    expect(await api.sendHelper(KEY, 'tea-dd', '   ')).toEqual({ ok: false, error: { message: MESSAGES.helperOrderEmpty } })
    expect(await api.sendHelper(KEY, 'tea-dd', 'x'.repeat(HELPER_LIMITS.orderChars + 1))).toEqual({ ok: false, error: { message: MESSAGES.helperOrderLong(HELPER_LIMITS.orderChars) } })
    expect(await api.stopHelper('barista')).toEqual({ ok: false, error: { message: MESSAGES.badValue } })
    expect(requests).toEqual([])
  })

  it('a realm it does not know, or one whose folder has gone', async () => {
    expect(await api.sendHelper('nope-000000', 'tea-dd', 'Hi')).toEqual({ ok: false, error: { message: MESSAGES.unknownProject } })
    await rm(folder, { recursive: true })

    expect(await api.sendHelper(KEY, 'tea-dd', 'Hi')).toEqual({ ok: false, error: { message: MESSAGES.folderGone(folder) } })
    expect(requests).toEqual([])
  })

  it('a realm whose record cannot be read', async () => {
    await writeFile(`${home}/.queue-tea/projects/${KEY}.json`, '{ not json')

    expect(await api.sendHelper(KEY, 'tea-dd', 'Hi')).toEqual({ ok: false, error: { message: MESSAGES.unreadableRealm } })
    expect(requests).toEqual([])
  })
})

// The same API over a real process: a stand-in claude, found first on the
// path, so no test spends tokens.
describe('with a real process', () => {
  const plant = async (body: string) => {
    const bin = join(home, '.local/bin')
    await mkdir(bin, { recursive: true })
    await writeFile(join(bin, 'claude'), `#!/bin/sh\n${body}\n`)
    await chmod(join(bin, 'claude'), 0o755)
    // Only the planted bin and the system folders, never a real claude.
    vi.stubEnv('PATH', '')
  }
  const say = (event: object) => `printf '%s\\n' '${JSON.stringify(event)}'`
  const real = () => {
    const log = createLogger('dev', () => {})

    return helpersApi({ host: nodeHost(log, async () => ran(0)), home, now: () => NOW, log, offsetMinutes: () => 60, newId: () => 't-new', terminal: async () => 'terminal', launcher: mac, copy: () => {}, stream: (logger, request, output) => {
      if (!windows) return streamProcess(logger, request, output)
      return streamProcess(logger, {
        ...request, env: shellEnv, argv: [testShell, shellFile(join(home, '.local/bin/claude')), ...request.argv.slice(1)],
      }, output)
    }, tell: jobs => told.push(jobs) })
  }
  afterEach(() => vi.unstubAllEnvs())

  it('stops an order before its first step', async () => {
    await plant('sleep 20')
    const helpers = real()
    data(await helpers.sendHelper(KEY, 'tea-dd', 'A long one'))

    data(await helpers.stopHelper('tea-dd'))

    await vi.waitFor(() => expect(jobOf('tea-dd')).toMatchObject({ status: 'stopped', steps: 0, doing: null }), REAL_WAIT)
  })

  it('a line it cannot read does not end the order', async () => {
    await plant(
      [
        say({ type: 'system', subtype: 'init', agents: ['claude', 'queue-tea:tea-dd'] }),
        say({ type: 'assistant', message: { content: [null] } }),
        'sleep 0.3',
        say({ type: 'result', subtype: 'success', is_error: false, result: 'Added three tests.' }),
      ].join('\n'),
    )
    const helpers = real()
    data(await helpers.sendHelper(KEY, 'tea-dd', 'Test it'))

    await vi.waitFor(() => expect(jobOf('tea-dd')?.status).not.toBe('working'), REAL_WAIT)
    expect(jobOf('tea-dd')).toMatchObject({ status: 'done', reply: 'Added three tests.', error: null })
  })
})
