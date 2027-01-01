import type { Reply } from '../../../../shared/engine_api'
import { INSTRUCTION_CHARS, isSession, TYPED_CHARS } from '../../../../shared/terminal'
import type { ShellChoice, TerminalCaught, TerminalClosing, TerminalInfo, TerminalKind, TerminalPiece } from '../../../../shared/terminal'
import { projectsFolder } from '../../../core/constants'
import { MESSAGES } from '../../../core/messages'
import { Refusal, reply } from '../../../core/reply'
import { scopeOf } from '../../tasks/api/scope'
import type { TasksDeps } from '../../tasks/api/scope'
import type { Pty, StartPty } from '../data/pty'
import { added, EMPTY_SCROLLBACK, since } from '../domain/scrollback'
import type { Scrollback } from '../domain/scrollback'
import { INTERRUPT, isTaken, pasted, SEND, wordsOf } from '../domain/session_words'
import { LEFT, lineArgs, shellEnv } from '../domain/shells'
import type { Shell } from '../domain/shells'

export const TERMINAL_LIMITS = { open: 24, columns: 500, rows: 300, batchMs: 12, takenMs: 2_000, lookMs: 50 } as const
const FIRST_SIZE = { columns: 100, rows: 30 }

export type TerminalDeps = TasksDeps & {
  platform: NodeJS.Platform
  env: NodeJS.ProcessEnv
  shells: () => Promise<Shell[]>
  start: StartPty
  runningIn: (pid: number) => Promise<string[]>
  newTerminalId: () => string
  tell: (terminals: TerminalInfo[]) => void
  print: (piece: TerminalPiece) => void
  // Asks the window to put this terminal in front.
  show: (terminal: TerminalInfo) => void
}
type Live = { info: TerminalInfo; pty: Pty | null; kept: Scrollback; waiting: string; tail: string; timer: ReturnType<typeof setTimeout> | null }
export type LineAsk = { folder: string; line: string; kind: TerminalKind }

const isSize = (value: unknown, most: number): value is number => Number.isInteger(value) && (value as number) >= 2 && (value as number) <= most

// Every terminal in the app. They belong to main, not to a page: the window
// only looks at them.
export const terminalApi = (d: TerminalDeps) => {
  const all = new Map<string, Live>()
  const list = (): TerminalInfo[] => [...all.values()].map(live => live.info)
  const change = (live: Live, over: Partial<TerminalInfo>) => {
    live.info = { ...live.info, ...over }
    d.tell(list())
  }
  const liveOf = (id: unknown): Live => {
    const live = typeof id === 'string' ? all.get(id) : undefined
    if (live === undefined) throw new Refusal(MESSAGES.terminalGone)

    return live
  }

  // Output comes in many small pieces; the window gets them a frame at a time.
  const flush = (live: Live) => {
    if (live.timer !== null) clearTimeout(live.timer)
    live.timer = null
    if (live.waiting === '') return
    const text = live.waiting
    live.waiting = ''
    const seq = live.kept.next
    live.kept = added(live.kept, text)
    d.print({ id: live.info.id, seq, text })
    if (!isSession(live.info)) return
    // The mark may come in two pieces.
    const seen = live.tail + text
    live.tail = seen.slice(-LEFT.length)
    if (seen.includes(LEFT)) change(live, { hasLeft: true })
  }

  const open = (info: Omit<TerminalInfo, 'id' | 'opened' | 'state' | 'exitCode'>, file: string, args: string[]): TerminalInfo => {
    if ([...all.values()].filter(live => live.pty !== null).length >= TERMINAL_LIMITS.open) throw new Refusal(MESSAGES.terminalsFull(TERMINAL_LIMITS.open))
    const live: Live = { info: { ...info, id: d.newTerminalId(), opened: d.now(), state: 'running', exitCode: null }, pty: null, kept: EMPTY_SCROLLBACK, waiting: '', tail: '', timer: null }
    live.pty = d.start(
      { file, args, folder: info.folder, env: shellEnv(d.env), ...FIRST_SIZE },
      text => {
        live.waiting += text
        live.timer ??= setTimeout(() => flush(live), TERMINAL_LIMITS.batchMs)
      },
      exitCode => {
        flush(live)
        live.pty = null
        d.log.debug(`terminal ${live.info.id} ended with exit ${exitCode}`)
        if (all.has(live.info.id)) change(live, { state: 'ended', exitCode })
      },
    )
    all.set(live.info.id, live)
    d.tell(list())

    return live.info
  }

  const readShells = (): Promise<Reply<ShellChoice[]>> => reply(d.log, MESSAGES.openTerminal, async () => (await d.shells()).map(({ id, name }) => ({ id, name })))
  const readTerminals = (): Promise<Reply<TerminalInfo[]>> => reply(d.log, MESSAGES.readTerminal, async () => list())

  const openTerminal = (key: unknown, ask: unknown): Promise<Reply<TerminalInfo>> =>
    reply(d.log, MESSAGES.openTerminal, async () => {
      const { shell: wanted, questId } = (ask ?? {}) as { shell?: unknown; questId?: unknown }
      const scope = await scopeOf(d, key, questId)
      const quest = questId === null || questId === undefined ? null : scope.record.tasks.find(t => t.id === questId)
      if (quest === undefined) throw new Refusal(MESSAGES.questGone)
      const shells = await d.shells()
      const shell = wanted === null || wanted === undefined ? shells[0] : shells.find(s => s.id === wanted)
      if (shell === undefined) throw new Refusal(MESSAGES.noShell)
      const folder = scope.ctx.cwd
      if (!(await d.host.exists(folder))) throw new Refusal(MESSAGES.terminalFolderGone(folder))

      return open({ realm: scope.key, questId: quest?.id ?? null, kind: 'shell', name: shell.name, folder }, shell.file, shell.args)
    })

  const readTerminal = (id: unknown, seq: unknown): Promise<Reply<TerminalCaught>> =>
    reply(d.log, MESSAGES.readTerminal, async () => {
      const live = liveOf(id)
      flush(live)

      return since(live.kept, Number.isInteger(seq) ? Math.max(0, seq as number) : 0)
    })

  const typeInTerminal = (id: unknown, text: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.typeInTerminal, async () => {
      if (typeof text !== 'string' || text.length > TYPED_CHARS) throw new Refusal(MESSAGES.badValue)
      const live = liveOf(id)
      if (live.pty === null) throw new Refusal(MESSAGES.terminalEnded)
      live.pty.write(text)

      return null
    })

  const sizeTerminal = (id: unknown, columns: unknown, rows: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.readTerminal, async () => {
      if (!isSize(columns, TERMINAL_LIMITS.columns) || !isSize(rows, TERMINAL_LIMITS.rows)) throw new Refusal(MESSAGES.badValue)
      liveOf(id).pty?.resize(columns, rows)

      return null
    })

  // A terminal with work in it says so first; closing it again with isSure ends it.
  const closeTerminal = (id: unknown, isSure: unknown): Promise<Reply<TerminalClosing>> =>
    reply(d.log, MESSAGES.closeTerminal, async () => {
      const live = liveOf(id)
      if (live.pty !== null && isSure !== true) {
        const running = await d.runningIn(live.pty.pid)
        if (running.length > 0) return { kind: 'busy', running }
      }
      all.delete(live.info.id)
      if (live.timer !== null) clearTimeout(live.timer)
      // It may have ended while we asked.
      live.pty?.kill()
      d.tell(list())

      return { kind: 'closed' }
    })

  // A session on a quest or a realm, in a terminal of its own that comes to the front.
  const openLine = async (ask: LineAsk): Promise<TerminalInfo> => {
    const shells = await d.shells()
    // A line for Windows is PowerShell's; elsewhere the person's own shell reads it.
    const shell = d.platform === 'win32' ? shells.find(s => s.id === 'powershell' || s.id === 'pwsh') : shells[0]
    if (shell === undefined) throw new Error('no shell to run a line in')
    const place = await placeOf(d, ask.folder)
    const info = open({ ...place, kind: ask.kind, name: SESSION_NAMES[ask.kind], folder: ask.folder }, shell.file, lineArgs(d.platform, shell, ask.line))
    d.show(info)

    return info
  }

  // The newest running session of that program in this folder, brought to the
  // front. A local model runs in Codex. A Claude Code the record knows may have
  // been started by hand in the shell of one that is over.
  const showSession = (folder: string, of: 'claude' | 'codex'): boolean => {
    const its = list().filter(info => info.folder === folder && info.kind !== 'shell' && (info.kind === 'claude') === (of === 'claude') && info.state === 'running')
    const session = its.filter(isSession).pop() ?? (of === 'claude' ? its.pop() : undefined)
    if (session !== undefined) d.show(session)

    return session !== undefined
  }

  const sessionOf = (id: unknown): Live & { pty: Pty } => {
    const live = liveOf(id)
    if (live.info.kind === 'shell') throw new Refusal(MESSAGES.badValue)
    if (live.pty === null) throw new Refusal(MESSAGES.terminalEnded)
    if (!isSession(live.info)) throw new Refusal(MESSAGES.sessionLeft)

    return live as Live & { pty: Pty }
  }

  // An instruction for a session. It is pasted, and sent only once the session
  // has drawn it in its box: while it asks for a permission, Enter would say yes.
  const tellSession = (id: unknown, text: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.tellSession, async () => {
      const words = typeof text === 'string' ? wordsOf(text) : ''
      if (words === '' || words.length > INSTRUCTION_CHARS) throw new Refusal(MESSAGES.badValue)
      const live = sessionOf(id)
      flush(live)
      const from = live.kept.next
      live.pty.write(pasted(words))
      for (let waited = 0; waited < TERMINAL_LIMITS.takenMs; waited += TERMINAL_LIMITS.lookMs) {
        await new Promise(resolve => setTimeout(resolve, TERMINAL_LIMITS.lookMs))
        flush(live)
        if (live.pty === null) throw new Refusal(MESSAGES.terminalEnded)
        if (!isSession(live.info)) throw new Refusal(MESSAGES.sessionLeft)
        if (!isTaken(since(live.kept, from).text, words)) continue
        live.pty.write(SEND)

        return null
      }
      throw new Refusal(MESSAGES.sessionAsks)
    })

  // The same for the newest session of a quest that runs here.
  const tellQuest = async (key: unknown, questId: unknown, text: unknown): Promise<Reply<null>> => {
    const session = list().filter(info => info.realm === key && info.questId === questId && isSession(info)).pop()

    return session === undefined ? { ok: false, error: { message: MESSAGES.noSessionOpen } } : tellSession(session.id, text)
  }

  // Esc, which is how both Claude Code and Codex stop a turn and wait.
  const pauseSession = (id: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.pauseSession, async () => {
      sessionOf(id).pty.write(INTERRUPT)

      return null
    })

  // What would be lost if the app closed now.
  const working = async (): Promise<string[]> => (await Promise.all([...all.values()].map(live => (live.pty === null ? [] : d.runningIn(live.pty.pid))))).flat()
  const hasOpen = (): boolean => [...all.values()].some(live => live.pty !== null)
  const endAll = () => {
    for (const live of all.values()) live.pty?.kill()
  }

  return { readShells, readTerminals, openTerminal, readTerminal, typeInTerminal, sizeTerminal, closeTerminal, openLine, showSession, tellSession, tellQuest, pauseSession, list, working, hasOpen, endAll }
}

const SESSION_NAMES: Record<TerminalKind, string> = { shell: 'Terminal', claude: 'Claude Code', codex: 'Codex', local: 'Local model' }

// The realm and quest a folder belongs to, so its terminal shows in the right place.
const placeOf = async (d: TasksDeps, folder: string): Promise<{ realm: string; questId: string | null }> => {
  const same = (path: string | null | undefined) => path !== null && path !== undefined && path.replaceAll('\\', '/').replace(/\/+$/, '') === folder.replaceAll('\\', '/').replace(/\/+$/, '')
  for (const file of await d.host.list(projectsFolder(d.home))) {
    const key = file.replace(/\.json$/, '')
    if (key === file) continue
    try {
      const { record } = await scopeOf(d, key)
      const quest = record.tasks.find(t => same(t.worktreePath))
      if (quest !== undefined) return { realm: key, questId: quest.id }
      if (same(record.project.path)) return { realm: key, questId: record.tasks.find(t => t.state === 'current' && t.worktreePath === null)?.id ?? null }
    } catch (err) {
      if (!(err instanceof Refusal)) throw err
      // A realm that can't be read can't be the one a session was just started in.
    }
  }
  throw new Error(`no realm has the folder ${folder}`)
}

export type TerminalApi = ReturnType<typeof terminalApi>
