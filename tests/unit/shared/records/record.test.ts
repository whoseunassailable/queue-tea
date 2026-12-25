import { expect, test } from 'claude-code/testing'

import { FileTooLarge } from '../../../../hooks/core/host/host'
import { RECORD_TEXT } from '../../../../hooks/shared/records/domain/constants/record_text'
import { backupPath, carryOverRecords, emptyRecord, parseRecord, projectKey, readOthers, readProblem, readRecord, recordPath, restoreRecord, updateRecord, whyUnreadable } from '../../../../hooks/shared/records/data/datasources/record_source'
import { defaultHelpers, isHelperId, isQuestHelperId, onlyHelpers } from '../../../../hooks/shared/records/domain/services/helpers'
import { newTask } from '../../../../hooks/shared/records/domain/services/queue_rules'
import type { HelperReport, ProjectRecord, Task } from '../../../../types'
import { makeTask, memoryHost } from '../../../helpers'

const FILE = recordPath('/Users/example', 'example-app-abc123')
const json = (r: ProjectRecord) => JSON.stringify(r)

test('recordPath is under ~/.queue-tea/projects', () => {
  expect(FILE).toBe('/Users/example/.queue-tea/projects/example-app-abc123.json')
})

test('projectKey: same folder name, different paths, different keys', () => {
  const a = projectKey('/a/frontend')
  const b = projectKey('/b/frontend')

  expect(a).toMatch(/^frontend-[0-9a-f]{6}$/)
  expect(b).toMatch(/^frontend-[0-9a-f]{6}$/)
  expect(a === b).toBe(false)
  expect(projectKey('/a/frontend/')).toBe(a)
})

test('a missing file reads as an empty record', async () => {
  const { host } = memoryHost()

  expect(await readRecord(host, FILE, 'example-app', '/x/example-app')).toEqual(
    emptyRecord('example-app', '/x/example-app'),
  )
})

test('updateRecord keeps a task another session wrote in between', async () => {
  const a = makeTask({ title: 'A' })
  const c = makeTask({ title: 'C' })
  const b = makeTask({ title: 'B' })
  const mem = memoryHost({ files: { [FILE]: json({ ...emptyRecord('p', '/p'), tasks: [a] }) } })

  // Another session writes C after this one last read the file.
  mem.files.set(FILE, json({ ...emptyRecord('p', '/p'), tasks: [a, c] }))
  const saved = await updateRecord(mem.host, FILE, r => ({ ...r, tasks: [...r.tasks, b] }), 'p', '/p')

  expect(saved === 'unreadable' ? [] : saved.tasks.map(t => t.title)).toEqual(['A', 'C', 'B'])
  expect((JSON.parse(mem.files.get(FILE)!) as ProjectRecord).tasks.map(t => t.title)).toEqual([
    'A',
    'C',
    'B',
  ])
})

test('updateRecord writes through a temp file and mv', async () => {
  const mem = memoryHost()

  await updateRecord(mem.host, FILE, r => r, 'p', '/p')

  const tmp = mem.writes[0]!
  expect(tmp).toMatch(/\.[0-9a-f]{8}\.tmp$/)
  expect(mem.runs).toEqual([['mkdir', `${FILE}.lock`], ['mv', '-f', tmp, FILE], ['rmdir', `${FILE}.lock`]])
  expect(mem.files.has(tmp)).toBe(false)
  expect(mem.files.has(FILE)).toBe(true)
})

test('an unreadable record is never overwritten', async () => {
  const mem = memoryHost({ files: { [FILE]: '{not json' } })

  expect(await updateRecord(mem.host, FILE, r => r, 'p', '/p')).toBe('unreadable')
  expect(mem.writes).toEqual([])
  expect(mem.runs).toEqual([['mkdir', `${FILE}.lock`], ['rmdir', `${FILE}.lock`]])
  expect(mem.files.get(FILE)).toBe('{not json')
})

test('a record of version 3 is unreadable', async () => {
  const { host } = memoryHost({ files: { [FILE]: JSON.stringify({ ...emptyRecord('p', '/p'), version: 3 }) } })

  expect(await readRecord(host, FILE, 'p', '/p')).toBe('unreadable')
})

const OLD = '/h/.queue-tie/projects'
const NEW = '/h/.queue-tea/projects'
const COPY = { 'mkdir -p /h/.queue-tea': {}, [`cp -Rp ${OLD} ${NEW}`]: {} }

test('the first start after the rename copies the Queue-tie records over', async () => {
  const mem = memoryHost({ files: { [OLD]: '' }, git: COPY })

  expect(await carryOverRecords(mem.host, '/h')).toBe('copied')
  expect(mem.runs).toEqual([
    ['mkdir', '-p', '/h/.queue-tea'],
    ['cp', '-Rp', OLD, NEW],
  ])
})

test('records are not copied once ~/.queue-tea exists, without old ones, or without a home', async () => {
  const both = memoryHost({ files: { [OLD]: '', [NEW]: '' }, git: COPY })
  const none = memoryHost({ git: COPY })
  const homeless = memoryHost({ files: { '/.queue-tie/projects': '' }, git: COPY })

  expect(await carryOverRecords(both.host, '/h')).toBe('none')
  expect(await carryOverRecords(none.host, '/h')).toBe('none')
  expect(await carryOverRecords(homeless.host, '')).toBe('none')
  expect([...both.runs, ...none.runs, ...homeless.runs]).toEqual([])
})

test('a copy that fails says so', async () => {
  const mem = memoryHost({ files: { [OLD]: '' }, git: { 'mkdir -p /h/.queue-tea': {} } })

  await expect(carryOverRecords(mem.host, '/h')).rejects.toThrow('cp of the old records failed')
})

test('why a record cannot be read: bad JSON, a newer Queue-tea, or not a record', () => {
  expect(whyUnreadable('{bad').reason).toBe("it isn't valid JSON (line 1, column 2)")
  expect(whyUnreadable(json({ ...emptyRecord('p', '/p'), version: 3 as 1 }))).toEqual({
    reason: 'it was written by a newer Queue-tea (record version 3); update Queue-tea to read it',
    isNewer: true,
  })
  expect(whyUnreadable('[1, 2]')).toEqual({ reason: "it isn't a Queue-tea record", isNewer: false })
})

test('bad JSON says the line and column it goes wrong at, never the parser’s words, which are passed on to log', () => {
  const why = whyUnreadable('{ not json')

  expect(why.reason).toBe("it isn't valid JSON (line 1, column 3)")
  expect(why.parserError).toBeDefined()
  expect(why.reason).not.toContain(why.parserError!)
  expect(whyUnreadable('{\n  "a": 1,\n  "b": ]\n}').reason).toBe("it isn't valid JSON (line 3, column 8)")
  expect(whyUnreadable('{"tasks": [').reason).toBe("it isn't valid JSON (line 1, column 12)")
  expect(whyUnreadable('[1, 2]').parserError).toBeUndefined()
})

test('a broken record’s parser message goes to the log, and its reason names only the place', async () => {
  const mem = memoryHost({ files: { [FILE]: '{ not json' } })
  const logged: string[] = []

  const problem = await readProblem(mem.host, FILE, text => logged.push(text))

  expect(problem?.reason).toBe("it isn't valid JSON (line 1, column 3)")
  expect(logged).toHaveLength(1)
  expect(logged[0]).toContain(`record ${FILE} isn't valid JSON: `)
})

test('each write keeps the record it replaced as the last good copy', async () => {
  const before = json({ ...emptyRecord('p', '/p'), tasks: [makeTask({ title: 'A' })] })
  const mem = memoryHost({ files: { [FILE]: before } })

  await updateRecord(mem.host, FILE, r => ({ ...r, tasks: [] }), 'p', '/p')

  expect(mem.files.get(backupPath(FILE))).toBe(before)
  expect((JSON.parse(mem.files.get(FILE)!) as ProjectRecord).tasks).toEqual([])
})

test('the first write of a new record has no copy to keep', async () => {
  const mem = memoryHost()

  await updateRecord(mem.host, FILE, r => r, 'p', '/p')

  expect(mem.files.has(backupPath(FILE))).toBe(false)
})

test('the last good copy is not taken for another project', async () => {
  const other = recordPath('/Users/example', 'other-def456')
  const mem = memoryHost({
    files: {
      [FILE]: json(emptyRecord('example-app', '/x')),
      [backupPath(other)]: json({ ...emptyRecord('other', '/o'), tasks: [makeTask()] }),
      [`${other}.broken-2026-10-26T09-00-00`]: json({ ...emptyRecord('other', '/o'), tasks: [makeTask()] }),
    },
  })

  expect(await readOthers(mem.host, FILE, () => null)).toEqual([])
})

test('a broken record with a good copy can be restored; the broken file is kept', async () => {
  const good = json({ ...emptyRecord('p', '/p'), tasks: [makeTask({ title: 'Kept' })] })
  const mem = memoryHost({ files: { [FILE]: '{bad', [backupPath(FILE)]: good } })

  expect(await readProblem(mem.host, FILE)).toMatchObject({ canRestore: true })
  const restored = await restoreRecord(mem.host, FILE, '2026-10-26T09-00-00')

  expect(restored).toMatchObject({ keptAt: `${FILE}.broken-2026-10-26T09-00-00` })
  expect(restored !== 'readable' && restored !== 'no-copy' && restored.record.tasks.map(t => t.title)).toEqual(['Kept'])
  expect(mem.files.get(FILE)).toBe(good)
  expect(mem.files.get(`${FILE}.broken-2026-10-26T09-00-00`)).toBe('{bad')
})

test('no restore over a newer Queue-tea’s record, without a copy, or from a broken copy', async () => {
  const good = json(emptyRecord('p', '/p'))
  const newer = json({ ...emptyRecord('p', '/p'), version: 3 as 1 })
  const cases = [
    memoryHost({ files: { [FILE]: newer, [backupPath(FILE)]: good } }),
    memoryHost({ files: { [FILE]: '{bad' } }),
    memoryHost({ files: { [FILE]: '{bad', [backupPath(FILE)]: '{also bad' } }),
  ]

  for (const mem of cases) {
    const before = new Map(mem.files)
    expect((await readProblem(mem.host, FILE))?.canRestore).toBe(false)
    expect(await restoreRecord(mem.host, FILE, 'x')).toBe('no-copy')
    expect(mem.files).toEqual(before)
  }
})

test('a record that reads is never restored over', async () => {
  const now = json({ ...emptyRecord('p', '/p'), tasks: [makeTask({ title: 'Now' })] })
  const mem = memoryHost({ files: { [FILE]: now, [backupPath(FILE)]: json(emptyRecord('p', '/p')) } })

  expect(await readProblem(mem.host, FILE)).toBe(null)
  expect(await restoreRecord(mem.host, FILE, 'x')).toBe('readable')
  expect(mem.files.get(FILE)).toBe(now)
})

// Lets other work waiting on promises run, n turns of it.
const turns = async (n: number) => {
  for (let i = 0; i < n; i += 1) await Promise.resolve()
}

test('two sessions writing at once both keep their change', async () => {
  const mem = memoryHost({ files: { [FILE]: json(emptyRecord('p', '/p')) } })
  // The first session is held after its read, until the second has started:
  // without the lock, the second would read the same record and one change
  // would be lost. The second's waits are real turns of the event loop.
  let letGo = () => {}
  const held = new Promise<void>(resolve => (letGo = resolve))
  const read = mem.host.read
  let reads = 0
  mem.host.read = async path => {
    const text = await read(path)
    reads += 1
    if (path === FILE && reads === 1) await held

    return text
  }
  mem.host.sleep = () => turns(10)
  const add = (title: string) => (r: ProjectRecord) => ({ ...r, tasks: [...r.tasks, makeTask({ title })] })

  const first = updateRecord(mem.host, FILE, add('From A'), 'p', '/p')
  const second = updateRecord(mem.host, FILE, add('From B'), 'p', '/p')
  await turns(20)
  letGo()
  await Promise.all([first, second])

  expect((JSON.parse(mem.files.get(FILE)!) as ProjectRecord).tasks.map(t => t.title)).toEqual(['From A', 'From B'])
  expect(mem.dirs.has(`${FILE}.lock`)).toBe(false)
})

test('a lock left by a session that stopped is taken over', async () => {
  const mem = memoryHost({ files: { [FILE]: json(emptyRecord('p', '/p')) } })
  mem.dirs.add(`${FILE}.lock`)

  const saved = await updateRecord(mem.host, FILE, r => ({ ...r, docsLogPath: 'docs/log.md' }), 'p', '/p')

  expect(saved === 'unreadable' ? null : saved.docsLogPath).toBe('docs/log.md')
  expect(mem.runs.filter(argv => argv[0] === 'mkdir')).toHaveLength(40)
  expect(mem.dirs.has(`${FILE}.lock`)).toBe(false)
})

test('the first record of all makes its folder before the lock', async () => {
  const mem = memoryHost()
  const mkdir = mem.host.run
  let isFolder = false
  // Without the folder, mkdir of the lock fails and nothing is there.
  mem.host.run = async argv => {
    if (argv[0] === 'mkdir' && argv[1] === '-p') isFolder = true
    else if (argv[0] === 'mkdir' && !isFolder) return { exitCode: 1, stdout: '', stderr: 'No such file or directory' }

    return mkdir(argv)
  }

  expect(await updateRecord(mem.host, FILE, r => r, 'p', '/p')).not.toBe('unreadable')
  expect(mem.runs.map(argv => argv.join(' '))).toEqual([
    `mkdir ${FILE.slice(0, FILE.lastIndexOf('/'))}`.replace('mkdir ', 'mkdir -p '),
    `mkdir ${FILE}.lock`,
    expect.stringMatching(/^mv -f /),
    `rmdir ${FILE}.lock`,
  ])
})

test('a record from before the app reads with the new fields empty', () => {
  const old = { version: 1, project: { name: 'p', path: '/p' }, tasks: [{ title: 'A', created: 'x' }] }

  const read = parseRecord(JSON.stringify(old))

  if (read === 'unreadable') throw new Error('should read')
  expect(read.requests).toEqual([])
  expect(read.tasks[0]).toMatchObject({ description: null, criteria: [], review: null })
})

test('requests that are not a list read as none', () => {
  const read = parseRecord(JSON.stringify({ version: 1, project: { name: 'p', path: '/p' }, tasks: [], requests: 'nonsense' }))

  if (read === 'unreadable') throw new Error('should read')
  expect(read.requests).toEqual([])
})

test('fields one side does not know survive a write by the other', async () => {
  const written = { ...emptyRecord('p', '/p'), fromTheApp: 1, tasks: [{ ...makeTask({ title: 'A' }), fromTheApp: 2 }] }
  const mem = memoryHost({ files: { [FILE]: JSON.stringify(written) } })

  await updateRecord(mem.host, FILE, r => ({ ...r, playNext: null }), 'p', '/p')

  const after = JSON.parse(mem.files.get(FILE)!)
  expect(after.fromTheApp).toBe(1)
  expect(after.tasks[0].fromTheApp).toBe(2)
})

const readFirst = (task: object) => {
  const read = parseRecord(JSON.stringify({ version: 1, project: { name: 'p', path: '/p' }, tasks: [task] }))

  return read === 'unreadable' ? null : read.tasks[0]
}

test('an older task without helpers reads with every quest helper on', () => {
  expect(readFirst({ title: 'Old', created: '2026-10-01' })?.helpers).toEqual({ on: ['commit-chai-n', 'mocha-mockup', 'chai-pter', 'tea-dd', 'tea-cide'], ran: [], reminded: false })
})

test('an older task that saved only Tea-DD on keeps just Tea-DD on', () => {
  expect(readFirst({ title: 'Old', created: '2026-10-01', helpers: { on: ['tea-dd'], ran: [], reminded: false } })?.helpers.on).toEqual(['tea-dd'])
})

test('a partial helpers field is filled in', () => {
  expect(readFirst({ title: 'Old', created: '2026-10-01', helpers: { on: ['chai-pter'] } })?.helpers).toEqual({
    on: ['chai-pter'],
    ran: [],
    reminded: false,
  })
})

test('a malformed helpers field is read as the default', () => {
  const read = (helpers: object) => readFirst({ title: 'Old', created: '2026-10-01', helpers })?.helpers

  expect(read({ on: null })).toEqual(defaultHelpers())
  expect(read({ on: 'tea-dd' })?.on).toEqual(defaultHelpers().on)
  expect(read({ on: ['nobody', 'chai-pter'], ran: 'x' })).toEqual({ on: ['chai-pter'], ran: [], reminded: false })
  expect(read({ reminded: 'yes' })?.reminded).toBe(false)
})

test('a new task starts with every quest helper on', () => {
  const t = newTask({ title: 'T', priority: 'mid', difficulty: 'medium', messages: [], now: '2026-11-03', id: 't-1' })

  expect(t.helpers).toEqual(defaultHelpers())
})

test('onlyHelpers drops repeats and keeps the list order', () => {
  expect(onlyHelpers(['tea-dd', 'commit-chai-n', 'tea-dd'])).toEqual(['commit-chai-n', 'tea-dd'])
})

test('isHelperId knows only the six', () => {
  expect(isHelperId('tea-dd')).toBe(true)
  expect(isHelperId('tea-concile')).toBe(true)
  expect(isHelperId('tea-cide')).toBe(true)
  for (const v of ['general-purpose', '', 3, null]) expect(isHelperId(v)).toBe(false)
})

test('a quest can turn on every helper but Tea-Concile, which works on merges', () => {
  expect(isQuestHelperId('tea-dd')).toBe(true)
  expect(isQuestHelperId('tea-cide')).toBe(true)
  for (const v of ['tea-concile', 'general-purpose', null]) expect(isQuestHelperId(v)).toBe(false)
})

test('a hand-edited helpers field keeps Tea-Concile off the quest, and still notes its run', () => {
  expect(readFirst({ title: 'Old', created: '2026-10-01', helpers: { on: ['tea-concile', 'chai-pter'], ran: ['tea-concile'] } })?.helpers).toEqual({ on: ['chai-pter'], ran: ['tea-concile'], reminded: false })
})

test("a task saved before Codex reads as Claude Code's, and a new task starts with Claude Code", () => {
  const old = makeTask({ state: 'current' }) as Partial<Task>
  delete old.codexSince
  const read = parseRecord(json({ ...emptyRecord('p', '/p'), tasks: [old as Task] }))

  expect(read === 'unreadable' ? 'unreadable' : read.tasks[0]?.codexSince).toBeNull()
  expect(newTask({ title: 'X', priority: 'mid', difficulty: 'light', messages: [], now: '2026-10-21T09:00:00+02:00', id: 't-1' }).codexSince).toBeNull()
})

test('when a task went to Codex survives a write and a read', async () => {
  const mem = memoryHost()
  const task = makeTask({ state: 'current', codexSince: '2026-10-21T09:00:00+02:00' })

  await updateRecord(mem.host, FILE, r => ({ ...r, tasks: [task] }), 'p', '/p')
  const read = await readRecord(mem.host, FILE, 'p', '/p')

  expect(read === 'unreadable' ? 'unreadable' : read.tasks[0]?.codexSince).toBe('2026-10-21T09:00:00+02:00')
})


test('version 1 migrates without moving its current task or losing unknown fields', () => {
  const old = { ...emptyRecord('p', '/p'), version: 1, future: 'preserved', tasks: [makeTask({ state: 'current' })] }
  const parsed = parseRecord(JSON.stringify(old))
  expect(parsed).not.toBe('unreadable')
  if (parsed === 'unreadable') return
  expect(parsed.version).toBe(2)
  expect(parsed.tasks[0]!.worktreePath).toBeNull()
  expect((parsed as unknown as { future: string }).future).toBe('preserved')
})

test('a task saved before test profiles reads with no profile and no testing time', () => {
  const read = readFirst({ title: 'Old', created: '2026-10-01' })

  expect(read?.testProfile).toBeUndefined()
  expect(read?.testPeriods).toBeUndefined()
  expect(read?.minutesInChecks).toBeUndefined()
  expect(Object.keys(read ?? {})).not.toContain('testProfile')
})

test("Tea-DD's pick, Rohan's pick and the testing time survive a write and a read", async () => {
  const mem = memoryHost()
  const tasks = [
    makeTask({ id: 'a', testProfile: { id: 'deep', by: 'tea-dd', reason: 'a new tool' }, testPeriods: [{ start: 1_000, end: 61_000 }], minutesInChecks: 0.75 }),
    makeTask({ id: 'b', testProfile: { id: 'quick', by: 'rohan' } }),
  ]

  await updateRecord(mem.host, FILE, r => ({ ...r, tasks }), 'p', '/p')
  const read = await readRecord(mem.host, FILE, 'p', '/p')

  if (read === 'unreadable') throw new Error('should read')
  expect(read.tasks[0]).toMatchObject({ testProfile: { id: 'deep', by: 'tea-dd', reason: 'a new tool' }, testPeriods: [{ start: 1_000, end: 61_000 }], minutesInChecks: 0.75 })
  expect(read.tasks[1]?.testProfile).toEqual({ id: 'quick', by: 'rohan' })
})

test('a malformed profile is read as none, and the realm still reads', () => {
  const profile = (testProfile: unknown) => readFirst({ title: 'Old', created: '2026-10-01', testProfile })?.testProfile

  for (const bad of [null, 'deep', [], { id: 'huge', by: 'tea-dd', reason: 'x' }, { id: 'deep' }, { id: 'deep', by: 'someone' }, { id: 'deep', by: 'tea-dd' }, { id: 'deep', by: 'tea-dd', reason: '   ' }, { id: 'deep', by: 'tea-dd', reason: 7 }]) {
    expect(profile(bad)).toBeUndefined()
  }
})

test("a hand-edited profile is tidied: Rohan's loses a reason, a long reason is cut to 160 characters", () => {
  const profile = (testProfile: unknown) => readFirst({ title: 'Old', created: '2026-10-01', testProfile })?.testProfile

  expect(profile({ id: 'critical', by: 'rohan', reason: 'ignored' })).toEqual({ id: 'critical', by: 'rohan' })
  expect(profile({ id: 'deep', by: 'tea-dd', reason: `  ${'x'.repeat(200)}` })).toEqual({ id: 'deep', by: 'tea-dd', reason: 'x'.repeat(160) })
})

test('malformed testing spans and minutes are dropped, and the realm still reads', () => {
  const task = (over: object) => readFirst({ title: 'Old', created: '2026-10-01', ...over })

  for (const testPeriods of ['x', {}, [{ start: 5, end: 1 }], [{ start: 1, end: 1 }], [{ start: '1', end: 2 }], [{ start: 1, end: 2 }, null]]) {
    expect(task({ testPeriods })?.testPeriods).toBeUndefined()
  }
  for (const minutesInChecks of [-1, '3', null, Number.NaN]) {
    expect(task({ minutesInChecks })?.minutesInChecks).toBeUndefined()
  }
  expect(task({ minutesInChecks: 0 })?.minutesInChecks).toBe(0)
})

test('a task saved before due dates reads with none', () => {
  const read = readFirst({ title: 'Old', created: '2026-10-01' })

  expect(Object.keys(read ?? {})).not.toContain('due')
})

test('a due date survives a write and a read', async () => {
  const mem = memoryHost()

  await updateRecord(mem.host, FILE, r => ({ ...r, tasks: [makeTask({ id: 'a', due: '2026-12-01' })] }), 'p', '/p')
  const read = await readRecord(mem.host, FILE, 'p', '/p')

  if (read === 'unreadable') throw new Error('should read')
  expect(read.tasks[0]?.due).toBe('2026-12-01')
})

test('a malformed due date is dropped, and the realm still reads', () => {
  const due = (value: unknown) => readFirst({ title: 'Old', created: '2026-10-01', due: value })

  for (const bad of [null, 7, '', 'soon', '2026-13-01', '2026-02-30', '2026-12-01T09:00', ' 2026-12-01', ['2026-12-01']]) {
    expect(Object.keys(due(bad) ?? {})).not.toContain('due')
  }
  expect(due('2028-02-29')?.due).toBe('2028-02-29')
})

test('testing spans saved overlapping read back merged, in order', () => {
  const read = readFirst({ title: 'Old', created: '2026-10-01', testPeriods: [{ start: 50, end: 90 }, { start: 10, end: 30 }, { start: 20, end: 40 }] })

  expect(read?.testPeriods).toEqual([{ start: 10, end: 40 }, { start: 50, end: 90 }])
})

// An entry of the step log records kept before the one-step line.
const logged = (id: string, at: string, extra: Record<string, unknown> = {}) => ({
  id, at, finished: at, kind: 'test', status: 'succeeded', subject: 'npm test', output: `output of ${id}`, truncated: false, ...extra,
})

test("an older record's step log is dropped: the task keeps its latest step, and the checks it still waits on, without output", () => {
  const task = {
    ...makeTask({ title: 'A' }),
    activity: [
      logged('s2', '2026-10-21T09:20:00+02:00', { kind: 'edit', subject: '/p/a.ts' }),
      logged('s1', '2026-10-21T09:10:00+02:00', { status: 'running', finished: null, backgroundId: 'bg-1' }),
      { id: 'bad', at: 'never' },
    ],
  }
  const read = parseRecord(JSON.stringify({ ...emptyRecord('p', '/p'), tasks: [task] }))
  if (read === 'unreadable') throw new Error('unreadable')
  const kept = read.tasks[0] as Task & { activity?: unknown }

  expect(kept.activity).toBeUndefined()
  expect(kept.step).toEqual({ id: 's2', at: '2026-10-21T09:20:00+02:00', finished: '2026-10-21T09:20:00+02:00', kind: 'edit', status: 'succeeded', subject: '/p/a.ts' })
  expect(kept.waiting).toEqual([{ id: 's1', at: '2026-10-21T09:10:00+02:00', finished: null, kind: 'test', status: 'running', subject: 'npm test', backgroundId: 'bg-1' }])
  expect(JSON.stringify(read)).not.toContain('output of')
})

test('a hand-edited step that is malformed is dropped, never the record', () => {
  const read = parseRecord(JSON.stringify({ ...emptyRecord('p', '/p'), tasks: [{ ...makeTask(), step: { id: 's1', kind: 'dance' }, waiting: 'soon' }] }))
  if (read === 'unreadable') throw new Error('unreadable')

  expect(read.tasks[0]?.step).toBeUndefined()
  expect(read.tasks[0]?.waiting).toBeUndefined()
})

test('a record too large to keep as it read is kept as its last good copy without the old step log', async () => {
  const task = { ...makeTask({ title: 'A' }), activity: [logged('s1', '2026-10-21T09:10:00+02:00')] }
  const before = JSON.stringify({ ...emptyRecord('p', '/p'), tasks: [task] })
  const mem = memoryHost({ files: { [FILE]: before } })
  const write = mem.host.write
  mem.host.write = async (path, text) => {
    if (text === before) throw new FileTooLarge(path, text.length, text.length - 1)
    await write(path, text)
  }

  await updateRecord(mem.host, FILE, r => r, 'p', '/p')

  const copy = parseRecord(mem.files.get(backupPath(FILE))!)
  if (copy === 'unreadable') throw new Error('unreadable')
  expect(copy.tasks[0]?.title).toBe('A')
  expect(mem.files.get(backupPath(FILE))).not.toContain('output of')
  expect(mem.files.get(FILE)).not.toContain('"activity"')
})

test('any other failure to keep the last good copy stops the write', async () => {
  const before = json({ ...emptyRecord('p', '/p'), tasks: [makeTask({ title: 'A' })] })
  const mem = memoryHost({ files: { [FILE]: before } })
  const write = mem.host.write
  mem.host.write = async (path, text) => {
    if (path === backupPath(FILE)) throw new Error('disk full')
    await write(path, text)
  }

  let failed = ''
  try {
    await updateRecord(mem.host, FILE, r => ({ ...r, tasks: [] }), 'p', '/p')
  } catch (err) {
    failed = err instanceof Error ? err.message : String(err)
  }

  expect(failed).toBe('disk full')
  expect(mem.files.get(FILE)).toBe(before)
})

test('a record the host will not open says so, and what to check, with no copy offered', async () => {
  const mem = memoryHost({ files: { [FILE]: json(emptyRecord('p', '/p')) } })
  mem.host.read = async () => { throw new Error('EACCES: permission denied') }

  expect(await readProblem(mem.host, FILE)).toEqual({ reason: RECORD_TEXT.cannotOpen, canRestore: false, fix: RECORD_TEXT.cannotOpenFix(FILE) })
})

test('a task saved before helper usage reads with none, and the totals survive a write and a read', async () => {
  expect(Object.keys(readFirst({ title: 'Old', created: '2026-10-01' }) ?? {})).not.toContain('helperUsage')

  const mem = memoryHost()
  const usage = { 'tea-dd': { runs: 3, failed: 1, timed: 2, ms: 95_000, counted: 1, tokens: 21_000 } }
  await updateRecord(mem.host, FILE, r => ({ ...r, tasks: [makeTask({ id: 'a', helperUsage: usage })] }), 'p', '/p')
  const read = await readRecord(mem.host, FILE, 'p', '/p')

  if (read === 'unreadable') throw new Error('should read')
  expect(read.tasks[0]?.helperUsage).toEqual(usage)
})

test('hand-edited helper usage keeps the helpers whose totals add up, and the realm still reads', () => {
  const usage = (helperUsage: unknown) => readFirst({ title: 'Old', created: '2026-10-01', helperUsage })?.helperUsage
  const good = { runs: 2, failed: 0, timed: 2, ms: 10, counted: 2, tokens: 30 }

  for (const bad of [null, 'x', [], {}, { 'tea-dd': null }, { nobody: good }, { 'tea-dd': { ...good, runs: -1 } }, { 'tea-dd': { ...good, failed: 3 } }, { 'tea-dd': { ...good, tokens: '30' } }]) {
    expect(usage(bad)).toBeUndefined()
  }
  expect(usage({ 'tea-dd': good, 'chai-pter': { ...good, counted: 9 } })).toEqual({ 'tea-dd': good })
})

const REPORT: HelperReport = { state: 'reported', at: '2026-11-27T10:00:00+01:00', notes: [{ kind: 'recommendation', text: 'Test the empty list.', verdict: { implemented: true, evidence: 'empty list test passes', at: '2026-11-27T11:00:00+01:00' } }, { kind: 'finding', text: 'Deep checks: 41 passed.' }] }

test('a task saved before helper reports reads with none, and a report survives a write and a read', async () => {
  expect(Object.keys(readFirst({ title: 'Old', created: '2026-10-01' }) ?? {})).not.toContain('helperReports')

  const mem = memoryHost()
  const reports = { 'tea-dd': REPORT }
  await updateRecord(mem.host, FILE, r => ({ ...r, tasks: [makeTask({ id: 'a', helperReports: reports })] }), 'p', '/p')
  const read = await readRecord(mem.host, FILE, 'p', '/p')

  if (read === 'unreadable') throw new Error('should read')
  expect(read.tasks[0]?.helperReports).toEqual(reports)
})

test('a hand-edited helper reports field that reads as nothing is dropped, and the task still reads', () => {
  const read = (helperReports: unknown) => readFirst({ title: 'Old', created: '2026-10-01', helperReports })

  for (const bad of [null, 'x', [], {}, { 'tea-dd': null }, { nobody: REPORT }, { 'tea-dd': { ...REPORT, state: 'maybe' } }]) {
    expect(read(bad)?.title).toBe('Old')
    expect(read(bad)?.helperReports).toBeUndefined()
  }
})

test('Git and native Windows separators give the same Realm key', () => {
  expect(projectKey('D:\\work\\demo\\')).toBe(projectKey('D:/work/demo'))
  expect(projectKey('D:\\work\\demo')).toMatch(/^demo-[0-9a-f]{6}$/)
})
