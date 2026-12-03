import { expect, test } from 'claude-code/testing'

import { beat, endBeat } from '../../../../hooks/app/session/session_beat'
import { live } from '../../../../hooks/core/session/live'
import { readSessions, readTerminal, removeSessionFile, TERMINAL_LINE, writeSessionFile } from '../../../../hooks/shared/sessions/data/datasources/session_source'
import type { SessionFile } from '../../../../hooks/shared/sessions/domain/entities/session_file'
import { isFresh, parseSession, sessionPath, sessionsFolder, STALE_MS, terminalOf } from '../../../../hooks/shared/sessions/domain/services/session_rules'
import { CTX, fakePorts, makeTask, memoryHost } from '../../../helpers'

const session = (over: Partial<SessionFile> = {}): SessionFile => ({
  id: 's-1',
  projectPath: '/p',
  recordFile: CTX.file,
  currentTaskId: null,
  isTurnRunning: false,
  cup: { mood: 'idle', line: '' },
  allowance: null,
  options: CTX.options,
  heartbeat: 1000,
  startedAt: 1000,
  ...over,
})

const fresh = () => {
  live.ctx = CTX
  live.isTurnRunning = false
  live.sessionId = null
  live.startedAt = null
  live.terminal = null
}

const SHELL = `sh -c ${TERMINAL_LINE}`

test('a session is fresh up to 90 s and stale past it', () => {
  expect(STALE_MS).toBe(90_000)
  expect(isFresh(session({ heartbeat: 0 }), 90_000)).toBe(true)
  expect(isFresh(session({ heartbeat: 0 }), 90_001)).toBe(false)
})

test('a file that is not a session reads as none', () => {
  expect(parseSession('{half')).toBe(null)
  expect(parseSession('{"id":"s"}')).toBe(null)
  expect(parseSession(JSON.stringify(session()))?.id).toBe('s-1')
})

test('a session file is written through a temp file, read and removed', async () => {
  const mem = memoryHost()

  await writeSessionFile(mem.host, '/h', session())

  expect(mem.writes).toEqual([`${sessionPath('/h', 's-1')}.tmp`])
  expect((await readSessions(mem.host, '/h')).map(s => s.id)).toEqual(['s-1'])
  await removeSessionFile(mem.host, '/h', 's-1')
  expect(await readSessions(mem.host, '/h')).toEqual([])
})

test('an unreadable session file is skipped, the rest still read', async () => {
  const folder = sessionsFolder('/h')
  const mem = memoryHost({ files: { [`${folder}/bad.json`]: '{nope', [`${folder}/s-1.json`]: JSON.stringify(session()) } })

  expect((await readSessions(mem.host, '/h')).map(s => s.id)).toEqual(['s-1'])
})

test('a session file from an older mod gets the default for each option it lacks', async () => {
  const folder = sessionsFolder('/h')
  const { options: _, ...noOptions } = session({ id: 'old' })
  const files = {
    [`${folder}/old.json`]: JSON.stringify(noOptions),
    [`${folder}/part.json`]: JSON.stringify(session({ id: 'part', options: { handoffAtPercent: 80 } as SessionFile['options'] })),
  }

  const [old, part] = await readSessions(memoryHost({ files }).host, '/h')

  expect(old?.options).toEqual({ idleGapMinutes: 15, freshAtTokens: 100000, handoffAtPercent: 90, checkTimeoutSeconds: 10 })
  expect(part?.options).toEqual({ idleGapMinutes: 15, freshAtTokens: 100000, handoffAtPercent: 80, checkTimeoutSeconds: 10 })
})

test('a beat writes where the session is, and its current task', async () => {
  fresh()
  const current = makeTask({ state: 'current' })
  const mem = memoryHost()
  const { ports } = fakePorts(mem, { view: { record: { version: 1, project: { name: 'p', path: '/p' }, docsLogPath: null, playNext: null, feature: null, tasks: [current], unassignedMinutesByDay: {}, requests: [] } } })

  await beat(ports)

  const written = parseSession(mem.files.get(sessionPath('/h', 's-1'))!)
  expect(written).toMatchObject({ id: 's-1', projectPath: '/p', recordFile: CTX.file, currentTaskId: current.id, isTurnRunning: false })
  expect(written?.heartbeat).toBe(Date.parse('2026-10-21T07:12:00Z'))
  expect(written?.options).toEqual(CTX.options)
})

test('a beat carries the commit warning, so the app can show it', async () => {
  const mem = memoryHost()
  const { ports } = fakePorts(mem, { view: { warning: 'During the last turn a commit appeared.' } })
  live.ctx = CTX

  await beat(ports)

  const [written] = await readSessions(mem.host, CTX.home)
  expect(written?.warning).toBe('During the last turn a commit appeared.')
})

test('a beat under a new id, after a /clear, removes the old file', async () => {
  fresh()
  const mem = memoryHost()
  const { ports } = fakePorts(mem)
  await beat(ports)
  ports.session.id = async () => 's-2'

  await beat(ports)

  expect(mem.files.has(sessionPath('/h', 's-1'))).toBe(false)
  expect(mem.files.has(sessionPath('/h', 's-2'))).toBe(true)
})

test('the session file goes at the session end', async () => {
  fresh()
  const mem = memoryHost()
  const { ports } = fakePorts(mem)
  await beat(ports)

  await endBeat(ports)

  expect(mem.files.has(sessionPath('/h', 's-1'))).toBe(false)
})

test('the first beat clears what crashed sessions left, and leaves live ones', async () => {
  fresh()
  const now = Date.parse('2026-10-21T07:12:00Z')
  const mem = memoryHost({
    files: {
      [sessionPath('/h', 'crashed')]: JSON.stringify(session({ id: 'crashed', heartbeat: now - STALE_MS - 1 })),
      [sessionPath('/h', 'alive')]: JSON.stringify(session({ id: 'alive', heartbeat: now })),
    },
  })
  const { ports } = fakePorts(mem)

  await beat(ports)

  expect(mem.files.has(sessionPath('/h', 'crashed'))).toBe(false)
  expect(mem.files.has(sessionPath('/h', 'alive'))).toBe(true)
})

test('a beat that cannot write leaves the session going', async () => {
  fresh()
  const mem = memoryHost()
  mem.host.write = async () => {
    throw new Error('disk full')
  }
  const { ports, done } = fakePorts(mem)

  await beat(ports)

  expect(done.logs.some(line => line.includes('session file'))).toBe(true)
})

test("a session's terminal is its program and its tty, as the shell printed them", () => {
  expect(terminalOf('Apple_Terminal\nttys004\n')).toEqual({ program: 'Apple_Terminal', tty: '/dev/ttys004' })
  expect(terminalOf('iTerm.app\n  ttys012  \n')).toEqual({ program: 'iTerm.app', tty: '/dev/ttys012' })
  expect(terminalOf('\npts/3\n')).toEqual({ program: null, tty: '/dev/pts/3' })
})

test('a session with no terminal, or one that printed nonsense, reads as unknown', () => {
  expect(terminalOf('vscode\n??\n')).toEqual({ program: 'vscode', tty: null })
  expect(terminalOf('')).toEqual({ program: null, tty: null })
  expect(terminalOf('"; rm -rf /\n/dev/../etc\n')).toEqual({ program: null, tty: null })
})

test('the terminal is read through one shell line, and a failing shell throws', async () => {
  const mem = memoryHost()
  mem.git[SHELL] = { stdout: 'Apple_Terminal\nttys004\n' }

  expect(await readTerminal(mem.host)).toEqual({ program: 'Apple_Terminal', tty: '/dev/ttys004' })
  expect(mem.runs).toEqual([['sh', '-c', TERMINAL_LINE]])
  mem.git[SHELL] = { exitCode: 1 }
  await expect(readTerminal(mem.host)).rejects.toThrow('reading the terminal failed')
})

test('a beat says which terminal the session is in, read only once', async () => {
  fresh()
  const mem = memoryHost()
  mem.git[SHELL] = { stdout: 'iTerm.app\nttys007\n' }
  const { ports } = fakePorts(mem)

  await beat(ports)
  await beat(ports)

  const [written] = await readSessions(mem.host, CTX.home)
  expect(written?.terminal).toEqual({ program: 'iTerm.app', tty: '/dev/ttys007' })
  expect(mem.runs.filter(argv => argv[0] === 'sh')).toHaveLength(1)
})

test("a terminal that can't be read is unknown, and the beat still writes", async () => {
  fresh()
  const mem = memoryHost()
  const { ports, done } = fakePorts(mem)

  await beat(ports)

  const [written] = await readSessions(mem.host, CTX.home)
  expect(written?.terminal).toEqual({ program: null, tty: null })
  expect(done.logs.some(line => line.includes('where the terminal is'))).toBe(true)
})

test('a session file from an older mod reads without a terminal, and a broken one loses only it', () => {
  expect(parseSession(JSON.stringify(session()))?.terminal).toBe(undefined)
  const broken = parseSession(JSON.stringify({ ...session(), terminal: { program: 4, tty: 'ttys001' } }))
  expect(broken?.id).toBe('s-1')
  expect(broken?.terminal).toBe(undefined)
  expect(parseSession(JSON.stringify({ ...session(), terminal: { program: 'Apple_Terminal', tty: '/dev/ttys001' } }))?.terminal).toEqual({ program: 'Apple_Terminal', tty: '/dev/ttys001' })
})
