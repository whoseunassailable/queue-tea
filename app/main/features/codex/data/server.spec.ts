import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { emptyRecord } from '../../../../../hooks/shared/records/data/datasources/record_source'
import type { ProjectRecord } from '../../../../../types'
import { createLogger } from '../../../core/logger'
import { nodeHost } from '../../../core/node_host'
import { makeTask } from '../../tasks/api/fixtures'
import { CODEX_TEXT } from '../domain/constants'
import type { CodexContext } from '../domain/operations'
import { loadCodexContext } from './context'
import { createCodexServer } from './server'

let root: string
let context: CodexContext
let server: McpServer
let client: Client
let logs: string[]
const seed = (record: ProjectRecord) => writeFile(context.ctx.file, JSON.stringify(record))
const read = async (): Promise<ProjectRecord> => JSON.parse(await readFile(context.ctx.file, 'utf8'))
const call = async (name: string, args: Record<string, unknown> = {}) => {
  const result = await client.callTool({ name, arguments: args })
  const content = result.content as { type: string; text: string }[]

  return { error: result.isError === true, text: content[0]!.text }
}

beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-codex-')))
  const cwd = join(root, 'workspace')
  await mkdir(cwd)
  logs = []
  const log = createLogger('dev', line => logs.push(line))
  context = await loadCodexContext(nodeHost(log, async () => { throw new Error('unexpected open') }), log, cwd, root)
  await mkdir(join(root, '.queue-tea/projects'), { recursive: true })
  await seed({ ...emptyRecord('workspace', cwd), tasks: [
    makeTask({ id: 'other', state: 'current', worktreePath: join(root, 'other') }),
    makeTask({ id: 'ours', state: 'current', worktreePath: cwd }),
    makeTask({ id: 'feature', title: 'New flow' }),
  ] })
  server = createCodexServer(context, log)
  client = new Client({ name: 'test', version: '1' })
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  await server.connect(serverSide)
  await client.connect(clientSide)
})

afterEach(async () => {
  await client?.close()
  await server?.close()
  await rm(root, { recursive: true, force: true })
})

describe('Queue-tea MCP operations', () => {
  it('exposes all workflows and selects the current task in this folder', async () => {
    const names = (await client.listTools()).tools.map(t => t.name)
    expect(names).toEqual(expect.arrayContaining(['queue_tea', 'brew', 'instant', 'tea', 'steep', 'feature', 'done', 'task_looks_done', 'helper_instructions', 'helper_finished']))
    expect(JSON.parse((await call('queue_tea')).text).current.id).toBe('ours')
  })

  it('errands return the request and never write queue records', async () => {
    const before = await readFile(context.ctx.file, 'utf8')
    for (const name of ['brew', 'instant', 'tea']) {
      const result = JSON.parse((await call(name, { request: 'Explain this code' })).text)
      expect(result.request).toBe('Explain this code')
      expect(result.instructions).toContain('outside the Queue-tea queue')
      if (name === 'tea') expect(result.instructions).toContain('change no files')
    }
    expect(await readFile(context.ctx.file, 'utf8')).toBe(before)
  })

  it('queues messages under an explicitly selected feature and preserves both active tasks', async () => {
    await call('feature', { args: 'New flow' })
    expect((await read()).feature).toBe('feature')
    const result = await call('steep', { message: 'Add a keyboard shortcut', parentId: 'feature' })
    expect(result.error).toBe(false)
    const filed = JSON.parse(result.text).task
    expect(filed).toMatchObject({ state: 'queued', parentIds: ['feature'], messages: ['Add a keyboard shortcut'] })
    expect((await read()).tasks.filter(t => t.state === 'current').map(t => t.id)).toEqual(['other', 'ours'])
    await call('feature', { args: 'off' })
    expect((await read()).feature).toBe(null)
  })

  it('reminds once, records completed helpers idempotently, and requests review without finishing', async () => {
    const first = await call('task_looks_done', { taskId: 'ours', checked: 'npm test passed' })
    expect(first.text).toContain('tea-dd')
    expect((await read()).tasks.find(t => t.id === 'ours')!.review).toBe(null)
    await call('helper_finished', { taskId: 'ours', helper: 'tea-dd' })
    await call('helper_finished', { taskId: 'ours', helper: 'tea-dd' })
    await call('done', { taskId: 'ours', checked: 'npm test: 12 passed' })
    const record = await read()
    expect(record.tasks.find(t => t.id === 'ours')).toMatchObject({ state: 'current', helpers: { ran: ['tea-dd'] }, review: { checked: 'npm test: 12 passed' } })
    expect(record.tasks.find(t => t.id === 'other')!.review).toBe(null)
  })

  it('turns back a review that leaves an acceptance criterion out, then asks with the summary', async () => {
    const record = await read()
    await seed({ ...record, tasks: record.tasks.map(t => t.id === 'ours' ? { ...t, criteria: ['Saves the plan'] } : t) })
    const before = await read()
    for (const criteria of [undefined, [{ met: true, evidence: ' ' }]]) {
      const result = await call('task_looks_done', { taskId: 'ours', checked: 'wrote it', ...(criteria === undefined ? {} : { criteria }) })
      expect(result).toMatchObject({ error: false, text: expect.stringContaining('1. Saves the plan') })
    }
    expect(await read()).toEqual(before)
    expect((await call('done', { taskId: 'ours', criteria: [{ met: 'yes', evidence: 'x' }] })).error).toBe(true)

    const criteria = [{ met: true, evidence: 'plan test passed' }]
    expect((await call('done', { taskId: 'ours', criteria })).text).toContain('tea-dd')
    await call('done', { taskId: 'ours', checked: 'npm test passed', criteria })
    expect((await read()).tasks.find(t => t.id === 'ours')!.review).toMatchObject({ checked: 'Criteria: 1 of 1 met. npm test passed tea-dd did not run.' })
  })

  it('rejects other worktrees, stale task IDs, bad schemas and unreadable records', async () => {
    for (const taskId of ['other', 'stale']) {
      expect((await call('done', { taskId })).error).toBe(true)
      expect((await call('helper_finished', { taskId, helper: 'tea-dd' })).error).toBe(true)
    }
    for (const args of [{ message: ' ' }, { message: 'x', cwd: '/elsewhere' }, { message: 'x', parentId: 'missing' }]) {
      expect((await call('steep', args)).error).toBe(true)
    }
    await writeFile(context.ctx.file, 'broken')
    expect((await call('steep', { message: 'Keep this' })).error).toBe(true)
    expect(await readFile(context.ctx.file, 'utf8')).toBe('broken')
    expect(logs.join('')).toContain('Codex tool failed')
  })

  it('keeps concurrent record writers through the shared lock', async () => {
    await Promise.all(Array.from({ length: 8 }, (_, i) => call('steep', { message: `Task ${i}` })))
    expect((await read()).tasks).toHaveLength(11)
  })

  it('loads every shared helper, retaining external skill names without claiming they are installed', async () => {
    for (const helper of ['chai-pter', 'commit-chai-n', 'mocha-mockup', 'tea-dd']) {
      const result = await call('helper_instructions', { helper })
      expect(result.error).toBe(false)
      expect(result.text).toContain('Companion skills:')
      expect(result.text).toContain('Report any missing skills')
    }
    expect((await read()).tasks.find(t => t.id === 'ours')!.helpers.ran).toEqual([])
  })
})

describe('the set_test_profile tool', () => {
  const ours = async () => (await read()).tasks.find(t => t.id === 'ours')!

  it("records Tea-DD's pick with its reason on the current task", async () => {
    expect((await client.listTools()).tools.map(t => t.name)).toContain('set_test_profile')

    const result = await call('set_test_profile', { taskId: 'ours', profile: 'deep', reason: ' a new tool ' })

    expect(result.error).toBe(false)
    expect(JSON.parse(result.text).text).toBe('Recorded deep on ours. Run the checks it asks for.')
    expect((await ours()).testProfile).toEqual({ id: 'deep', by: 'tea-dd', reason: 'a new tool' })
  })

  it("leaves Rohan's pick standing, and says so", async () => {
    const record = await read()
    await seed({ ...record, tasks: record.tasks.map(t => (t.id === 'ours' ? { ...t, testProfile: { id: 'quick', by: 'rohan' } } : t)) })

    expect(JSON.parse((await call('set_test_profile', { taskId: 'ours', profile: 'release', reason: 'x' })).text).text).toBe(CODEX_TEXT.rohansProfile('quick'))
    expect((await ours()).testProfile).toEqual({ id: 'quick', by: 'rohan' })
  })

  it('refuses the task current in another worktree, and writes nothing', async () => {
    const before = await read()

    expect((await call('set_test_profile', { taskId: 'other', profile: 'deep', reason: 'x' })).error).toBe(true)
    expect(await read()).toEqual(before)
  })

  it('refuses a stale task, an unknown profile and a blank or long reason, and writes nothing', async () => {
    const before = await read()

    for (const args of [
      { taskId: 'stale', profile: 'deep', reason: 'x' },
      { taskId: 'ours', profile: 'huge', reason: 'x' },
      { taskId: 'ours', profile: 'deep', reason: '   ' },
      { taskId: 'ours', profile: 'deep', reason: 'x'.repeat(161) },
      { taskId: 'ours', profile: 'deep' },
    ]) {
      expect((await call('set_test_profile', args)).error).toBe(true)
    }
    expect(await read()).toEqual(before)
  })
})

describe('helper reports through Codex', () => {
  const ours = async () => (await read()).tasks.find(t => t.id === 'ours')!
  const REPORT = 'Wrote 6 tests.\n\n```queue-tea-findings\n[{ "kind": "finding", "text": "6 passed." }, { "kind": "recommendation", "text": "Cover the restart." }]\n```'
  const NOTES = [{ kind: 'finding', text: '6 passed.' }, { kind: 'recommendation', text: 'Cover the restart.' }]

  it('keeps the findings a helper reports when it finishes, and marks it run', async () => {
    expect((await call('helper_finished', { taskId: 'ours', helper: 'tea-dd', report: REPORT })).error).toBe(false)

    const task = await ours()
    expect(task.helpers.ran).toEqual(['tea-dd'])
    expect(task.helperReports).toEqual({ 'tea-dd': { state: 'reported', at: expect.any(String), notes: NOTES } })
    expect((await read()).tasks.find(t => t.id === 'other')!.helperReports).toBeUndefined()
  })

  it('keeps the last report when a helper finishes without one, and a report with no findings block as unread', async () => {
    await call('helper_finished', { taskId: 'ours', helper: 'tea-dd', report: REPORT })
    await call('helper_finished', { taskId: 'ours', helper: 'tea-dd' })
    await call('helper_finished', { taskId: 'ours', helper: 'chai-pter', report: 'Updated the spec.' })

    const task = await ours()
    expect(task.helpers.ran).toEqual(['tea-dd', 'chai-pter'])
    expect(task.helperReports?.['tea-dd']?.notes).toEqual(NOTES)
    expect(task.helperReports?.['chai-pter']).toEqual({ state: 'unread', at: expect.any(String), notes: [] })
  })

  it('turns back a review that leaves a recommendation out, then saves the verdicts with the review', async () => {
    await call('helper_finished', { taskId: 'ours', helper: 'tea-dd', report: REPORT })
    const before = await read()
    for (const recommendations of [undefined, [{ implemented: true, evidence: ' ' }]]) {
      const result = await call('task_looks_done', { taskId: 'ours', checked: 'wrote it', ...(recommendations === undefined ? {} : { recommendations }) })
      expect(result).toMatchObject({ error: false, text: expect.stringContaining('1. Tea-DD: Cover the restart.') })
    }
    expect(await read()).toEqual(before)
    expect((await call('done', { taskId: 'ours', recommendations: [{ implemented: 'yes', evidence: 'x' }] })).error).toBe(true)

    await call('done', { taskId: 'ours', checked: 'npm test passed', recommendations: [{ implemented: false, evidence: 'left for the next quest' }] })

    const task = await ours()
    expect(task.review).toMatchObject({ checked: 'Recommendations: 0 of 1 carried out. Not: 1 (left for the next quest). npm test passed' })
    expect(task.helperReports?.['tea-dd']?.notes[1]).toEqual({ kind: 'recommendation', text: 'Cover the restart.', verdict: { implemented: false, evidence: 'left for the next quest', at: task.review!.at } })
    expect(task.helperReports?.['tea-dd']?.notes[0]).toEqual(NOTES[0])
  })

  it('asks as before when no helper recommended anything', async () => {
    await call('helper_finished', { taskId: 'ours', helper: 'tea-dd', report: 'Done.\n\n```queue-tea-findings\n[]\n```' })

    await call('done', { taskId: 'ours', checked: 'npm test passed' })

    expect((await ours()).review).toMatchObject({ checked: 'npm test passed' })
  })
})
