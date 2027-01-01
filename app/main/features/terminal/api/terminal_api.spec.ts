import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { emptyRecord } from '../../../../../hooks/shared/records/data/datasources/record_source'
import type { Reply } from '../../../../shared/engine_api'
import type { TerminalInfo, TerminalPiece } from '../../../../shared/terminal'
import { createLogger } from '../../../core/logger'
import { MESSAGES } from '../../../core/messages'
import { nodeHost } from '../../../core/node_host'
import * as mac from '../../../core/platform/mac'
import { makeTask } from '../../tasks/api/fixtures'
import type { PtyAsk } from '../data/pty'
import { LEFT } from '../domain/shells'
import { TERMINAL_LIMITS, terminalApi } from './terminal_api'

const KEY = 'demo-abc123'
const SHELLS = [{ id: 'zsh', name: 'Zsh', file: '/bin/zsh', args: ['-l'] }, { id: 'bash', name: 'Bash', file: '/bin/bash', args: ['-l'] }]

type Started = PtyAsk & { typed: string[]; size: [number, number][]; isKilled: boolean; say: (text: string) => void; end: (exitCode: number) => void }
let home: string
let folder: string
let worktree: string
let started: Started[]
let told: TerminalInfo[][]
let printed: TerminalPiece[]
let shown: TerminalInfo[]
let children: string[]
let api: ReturnType<typeof terminalApi>

const data = <T>(answer: Reply<T>): T => {
  if (!answer.ok) throw new Error(`should succeed: ${answer.error.message}`)

  return answer.data
}
const refused = <T>(answer: Reply<T>): string => (answer.ok ? 'was not refused' : answer.error.message)
const settle = () => new Promise(resolve => setTimeout(resolve, TERMINAL_LIMITS.batchMs + 15))
const open = async (questId: string | null = null, shell: string | null = null) => data(await api.openTerminal(KEY, { shell, questId }))

beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-term-')))
  folder = join(home, 'repo')
  worktree = join(home, 'tree')
  for (const path of [folder, worktree, join(home, '.queue-tea/projects')]) await mkdir(path, { recursive: true })
  await writeFile(join(home, '.queue-tea/projects', `${KEY}.json`), JSON.stringify({ ...emptyRecord('demo', folder), tasks: [makeTask({ id: 'q-1', state: 'current', started: '2026-10-27T16:00:00+01:00', worktreePath: worktree }), makeTask({ id: 'q-2' })] }))
  started = []
  told = []
  printed = []
  shown = []
  children = []
  let ids = 0
  const log = createLogger('dev', () => {})
  api = terminalApi({
    host: nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' })),
    home, log, now: () => 1_000, offsetMinutes: () => 0, newId: () => 'q-new', terminal: async () => 'inside', launcher: mac, copy: () => {},
    platform: 'darwin',
    env: { PATH: '/bin', ELECTRON_RUN_AS_NODE: '1' },
    shells: async () => SHELLS,
    start: (ask, onText, onEnd) => {
      const pty: Started = { ...ask, typed: [], size: [], isKilled: false, say: onText, end: onEnd }
      started.push(pty)

      return { pid: started.length, write: text => pty.typed.push(text), resize: (columns, rows) => pty.size.push([columns, rows]), kill: () => { pty.isKilled = true } }
    },
    runningIn: async () => children,
    newTerminalId: () => `term-${(ids += 1)}`,
    tell: list => told.push(list),
    print: piece => printed.push(piece),
    show: terminal => shown.push(terminal),
  })
})
afterEach(async () => {
  vi.useRealTimers()
  await rm(home, { recursive: true, force: true })
})

describe('opening a terminal', () => {
  it('runs the first shell in the realm’s folder, without Electron’s own settings', async () => {
    const info = await open()
    expect(info).toMatchObject({ realm: KEY, questId: null, kind: 'shell', name: 'Zsh', folder, state: 'running', exitCode: null })
    expect(started[0]).toMatchObject({ file: '/bin/zsh', args: ['-l'], folder })
    expect(started[0]?.env).not.toHaveProperty('ELECTRON_RUN_AS_NODE')
    expect(told.at(-1)).toEqual([info])
  })

  it('runs in a quest’s own folder when one is named, in the shell that was picked', async () => {
    expect(await open('q-1', 'bash')).toMatchObject({ questId: 'q-1', name: 'Bash', folder: worktree })
  })

  it('refuses a quest, a shell and a realm that aren’t there', async () => {
    expect(refused(await api.openTerminal(KEY, { shell: null, questId: 'q-9' }))).toBe(MESSAGES.questGone)
    expect(refused(await api.openTerminal(KEY, { shell: 'evil', questId: null }))).toBe(MESSAGES.noShell)
    expect(refused(await api.openTerminal('../x', { shell: null, questId: null }))).toBe(MESSAGES.unknownProject)
    expect(started).toEqual([])
  })

  it('says which folder is gone instead of opening somewhere else', async () => {
    await rm(folder, { recursive: true })
    expect(refused(await api.openTerminal(KEY, { shell: null, questId: null }))).toBe(MESSAGES.terminalFolderGone(folder))
  })

  it('stops at the most that may be open, counting only running ones', async () => {
    for (let i = 0; i < TERMINAL_LIMITS.open; i += 1) await open()
    expect(refused(await api.openTerminal(KEY, { shell: null, questId: null }))).toBe(MESSAGES.terminalsFull(TERMINAL_LIMITS.open))
    started[0]?.end(0)
    expect((await open()).state).toBe('running')
  })
})

describe('what a terminal prints', () => {
  it('reaches the window a frame at a time and is still there for one that opens later', async () => {
    const { id } = await open()
    started[0]?.say('a')
    started[0]?.say('b')
    await settle()
    started[0]?.say('c')
    await settle()
    expect(printed).toEqual([{ id, seq: 0, text: 'ab' }, { id, seq: 1, text: 'c' }])
    expect(data(await api.readTerminal(id, 0))).toEqual({ text: 'abc', next: 2, isCut: false })
    expect(data(await api.readTerminal(id, 1)).text).toBe('c')
  })

  it('gives a reader what is still on its way too, once', async () => {
    const { id } = await open()
    started[0]?.say('late')
    expect(data(await api.readTerminal(id, 0)).text).toBe('late')
    await settle()
    expect(printed).toHaveLength(1)
  })

  it('keeps the last words of one that ended, with its exit code', async () => {
    const { id } = await open()
    started[0]?.say('bye')
    started[0]?.end(3)
    expect(told.at(-1)).toMatchObject([{ id, state: 'ended', exitCode: 3 }])
    expect(data(await api.readTerminal(id, 0)).text).toBe('bye')
    expect(refused(await api.typeInTerminal(id, 'x'))).toBe(MESSAGES.terminalEnded)
  })
})

describe('typing and size', () => {
  it('passes both on as they are', async () => {
    const { id } = await open()
    data(await api.typeInTerminal(id, 'ls\r'))
    data(await api.sizeTerminal(id, 120, 40))
    expect(started[0]).toMatchObject({ typed: ['ls\r'], size: [[120, 40]] })
  })

  it.each([[0, 40], [120, 1.5], [9_999, 40], ['120', 40]])('refuses a size of %s by %s', async (columns, rows) => {
    const { id } = await open()
    expect(refused(await api.sizeTerminal(id, columns, rows))).toBe(MESSAGES.badValue)
    expect(started[0]?.size).toEqual([])
  })

  it('refuses a terminal that isn’t there and text that isn’t text', async () => {
    const { id } = await open()
    expect(refused(await api.typeInTerminal('term-9', 'x'))).toBe(MESSAGES.terminalGone)
    expect(refused(await api.typeInTerminal(id, 7))).toBe(MESSAGES.badValue)
  })
})

describe('closing', () => {
  it('asks first when something runs in it, and ends it once sure', async () => {
    const { id } = await open()
    children = ['node']
    expect(data(await api.closeTerminal(id, false))).toEqual({ kind: 'busy', running: ['node'] })
    expect(started[0]?.isKilled).toBe(false)
    expect(data(await api.closeTerminal(id, true))).toEqual({ kind: 'closed' })
    expect(started[0]?.isKilled).toBe(true)
    expect(told.at(-1)).toEqual([])
  })

  it('closes an idle one at once, and stays quiet when its shell ends after that', async () => {
    const { id } = await open()
    expect(data(await api.closeTerminal(id, false))).toEqual({ kind: 'closed' })
    const before = told.length
    started[0]?.end(0)
    expect(told).toHaveLength(before)
  })
})

describe('a session started by Queue-tea', () => {
  it('runs its line in the quest’s folder, belongs to that quest and comes to the front', async () => {
    const info = await api.openLine({ folder: worktree, line: 'claude', kind: 'claude' })
    expect(info).toMatchObject({ realm: KEY, questId: 'q-1', kind: 'claude', name: 'Claude Code', folder: worktree })
    expect(started[0]?.args.at(-1)).toMatch(/^claude; .*; exec/)
    expect(shown).toEqual([info])
  })

  it('is found again by its folder while it runs, and not after', async () => {
    await open('q-1')
    expect(api.showSession(worktree, 'codex')).toBe(false)
    await api.openLine({ folder: worktree, line: 'codex', kind: 'codex' })
    expect(api.showSession(worktree, 'codex')).toBe(true)
    expect(shown).toHaveLength(2)
    started[1]?.end(0)
    expect(api.showSession(worktree, 'codex')).toBe(false)
  })

  it.each([
    ['claude', 'claude', 'codex'],
    ['codex', 'codex', 'claude'],
    ['codex', 'local', 'claude'],
  ] as const)('shows the terminal of the %s the quest is with (%s), even when the %s one is newer', async (wanted, older, newer) => {
    const mine = await api.openLine({ folder: worktree, line: older, kind: older })
    await api.openLine({ folder: worktree, line: newer, kind: newer })
    expect(api.showSession(worktree, wanted)).toBe(true)
    expect(shown.at(-1)).toEqual(mine)
  })

  it('leaves the other one where it is when that is all there is', async () => {
    const codex = await api.openLine({ folder: worktree, line: 'codex', kind: 'codex' })
    expect(api.showSession(worktree, 'claude')).toBe(false)
    expect(shown).toEqual([codex])
  })

  it('fails for a folder that is no realm’s, rather than showing it nowhere', async () => {
    await expect(api.openLine({ folder: home, line: 'claude', kind: 'claude' })).rejects.toThrow('no realm')
    expect(started).toEqual([])
  })
})

describe('quitting', () => {
  it('knows what still runs, and ends every terminal', async () => {
    await open()
    await open()
    started[1]?.end(0)
    children = ['claude']
    expect(api.hasOpen()).toBe(true)
    expect(await api.working()).toEqual(['claude'])
    api.endAll()
    expect(started.map(pty => pty.isKilled)).toEqual([true, false])
  })
})

describe('telling a session', () => {
  const session = async () => {
    const info = await api.openLine({ folder: worktree, line: 'claude', kind: 'claude' })

    return { info, pty: started.at(-1)! }
  }

  it('pastes the words, and sends them once the session has drawn them', async () => {
    const { info, pty } = await session()
    const telling = api.tellSession(info.id, 'Use the parser\nand test it')
    await settle()
    expect(pty.typed).toEqual(['\x1b[200~Use the parser\nand test it\x1b[201~'])
    pty.say('\x1b[1G> Use the parser')
    data(await telling)
    expect(pty.typed.at(-1)).toBe('\r')
  })

  it('never presses Enter on a session that asks for a permission instead', async () => {
    const { info, pty } = await session()
    pty.say('Use the parser')
    const telling = api.tellSession(info.id, 'Use the parser')
    await settle()
    pty.say('Do you want to proceed? 1. Yes')
    expect(refused(await telling)).toBe(MESSAGES.sessionAsks)
    expect(pty.typed).not.toContain('\r')
  })

  it('pauses with Esc, and only a session that runs', async () => {
    const { info, pty } = await session()
    data(await api.pauseSession(info.id))
    expect(pty.typed).toEqual(['\x1b'])
    const shell = await open()
    expect(refused(await api.pauseSession(shell.id))).toBe(MESSAGES.badValue)
    expect(refused(await api.tellSession(info.id, '  '))).toBe(MESSAGES.badValue)
    pty.end(0)
    expect(refused(await api.pauseSession(info.id))).toBe(MESSAGES.terminalEnded)
  })
})

describe('a session whose program was left, in a shell that stays', () => {
  const left = async (kind: 'claude' | 'codex') => {
    const info = await api.openLine({ folder: worktree, line: kind, kind })
    const pty = started.at(-1)!
    // It may come in two pieces.
    pty.say(`bye${LEFT.slice(0, 4)}`)
    await settle()
    pty.say(`${LEFT.slice(4)}$ `)
    await settle()

    return { info, pty }
  }

  it('is a session no more: the list says so, and no words or keys reach the shell', async () => {
    const { info, pty } = await left('claude')
    expect(told.at(-1)).toEqual([{ ...info, hasLeft: true }])
    expect(refused(await api.tellSession(info.id, 'rm -r build'))).toBe(MESSAGES.sessionLeft)
    expect(refused(await api.pauseSession(info.id))).toBe(MESSAGES.sessionLeft)
    expect(refused(await api.tellQuest(KEY, 'q-1', 'rm -r build'))).toBe(MESSAGES.noSessionOpen)
    expect(pty.typed).toEqual([])
  })

  it('never presses Enter when it is left while the words are on their way', async () => {
    const info = await api.openLine({ folder: worktree, line: 'claude', kind: 'claude' })
    const telling = api.tellSession(info.id, 'rm -r build')
    started.at(-1)?.say(`${LEFT}$ rm -r build`)
    expect(refused(await telling)).toBe(MESSAGES.sessionLeft)
    expect(started.at(-1)?.typed).not.toContain('\r')
  })

  it('doesn’t come forward in place of a Codex that could be opened again', async () => {
    await left('codex')
    expect(api.showSession(worktree, 'codex')).toBe(false)
  })

  it('comes forward for a Claude Code the record knows, which was started in that shell by hand', async () => {
    await left('claude')
    expect(api.showSession(worktree, 'claude')).toBe(true)
  })
})

describe('words for the session of a quest', () => {
  it('says so when that quest has no session open here', async () => {
    await open('q-1')
    expect(refused(await api.tellQuest(KEY, 'q-1', 'Use the parser'))).toBe(MESSAGES.noSessionOpen)
  })
})
