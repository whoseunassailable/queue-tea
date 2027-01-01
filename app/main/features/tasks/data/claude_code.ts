import type { Host } from '../../../../../hooks/core/host/host'
import type { SessionFile } from '../../../../../hooks/shared/sessions/domain/entities/session_file'
import type { Handover, TerminalChoice } from '../../../../shared/engine_api'
import type { Logger } from '../../../core/logger'
import type { Launcher } from '../../../core/platform'
import { FORWARD_MISSING, terminalOfProgram } from '../../../core/platform/mac'

// Queue-tea's own terminals: one that runs a line and comes to the front, and
// bringing forward the session already in a folder, false when there is none.
export type InsideTerminals = { openLine: (ask: { folder: string; line: string; kind: 'claude' | 'codex' | 'local' }) => Promise<unknown>; showSession: (folder: string, of: 'claude' | 'codex') => boolean }
type Agent = 'claude' | 'codex' | 'local'

export type ClaudeDeps = { host: Host; home: string; terminal: () => Promise<TerminalChoice>; copy: (text: string) => void; log: Logger; launcher: Launcher; inside?: InsideTerminals; prepareCodex?: (path: string) => Promise<string[]>; localRuns?: LocalRuns }
// Which folders Codex works in with a model on this computer, so opening one
// again never sends its files to another model.
export type LocalRuns = { modelIn: (folder: string) => Promise<string | null>; keep: (folder: string, model: string | null) => Promise<void> }

const CLAUDE = 'claude'

const briefFile = (home: string, taskId: string) => `${home}/.queue-tea/briefs/${taskId}.md`

// Where an open session's terminal is, as far as its file says: its tty, and
// the terminal app it runs in, or null to try the chosen one.
export type OpenSession = { tty: string | null; terminal: TerminalChoice | null }

// A file from an older mod says nothing of its terminal: the tab is then found
// by its title, in the chosen terminal.
export const openSessionOf = (file: SessionFile): OpenSession => ({ tty: file.terminal?.tty ?? null, terminal: terminalOfProgram(file.terminal?.program ?? null) })

// The same, in Queue-tea's own terminal; null sends it to look outside.
const launchInside = async (d: ClaudeDeps, path: string, line: string, session: OpenSession | null, agent: Agent): Promise<Handover | null> => {
  const failed: Handover = { kind: 'failed', terminal: 'inside', command: line }
  if (d.inside === undefined) return failed
  if (session !== null) {
    if (d.inside.showSession(path, agent === 'claude' ? 'claude' : 'codex')) return { kind: 'opened', terminal: 'inside' }

    return session.terminal === null ? null : { kind: 'notFound', terminal: 'inside' }
  }
  try {
    await d.inside.openLine({ folder: path, line, kind: agent })
    d.log.debug(`opened ${agent} inside Queue-tea in ${path}`)

    return { kind: 'opened', terminal: 'inside' }
  } catch (err) {
    d.log.error('opening a session inside Queue-tea failed', err)

    return failed
  }
}

// Opens the chosen terminal on the line, or with a session open only brings
// that session's terminal forward. It never throws: the quest is safe either
// way, and failed gives the screen the line to copy. VS Code can't be told to
// run a line, so it is copied to paste.
const launch = async (d: ClaudeDeps, path: string, line: string, session: OpenSession | null, pasted: string, agent: Agent): Promise<Handover> => {
  const chosen = session?.terminal ?? (await d.terminal())
  if (chosen === 'inside') {
    const inside = await launchInside(d, path, line, session, agent)
    if (inside !== null) return inside
  }
  // A session with no terminal to its name, started before this one was chosen.
  const terminal = chosen === 'inside' ? 'terminal' : chosen
  const failed: Handover = { kind: 'failed', terminal, command: line }
  try {
    // From home: osascript has no need of the project, whose folder may be gone.
    const ran = await d.host.run(session === null ? d.launcher.openLineArgv(terminal, path, line) : d.launcher.bringForwardArgv(terminal, path, session.tty), d.home)
    if (ran.exitCode !== 0) {
      d.log.warn(`opening ${terminal} failed: ${ran.stderr}`)

      return failed
    }
    if (session !== null && ran.stdout.trim() === FORWARD_MISSING) {
      d.log.warn(`no ${terminal} tab holds the session in ${path}`)

      return { kind: 'notFound', terminal }
    }
    if (terminal === 'vscode' && session === null) d.copy(pasted)
    d.log.debug(session === null ? `opened ${terminal} in ${path}` : `brought ${terminal} forward for ${path}`)

    return { kind: 'opened', terminal }
  } catch (err) {
    d.log.error(`opening ${terminal} failed`, err)

    return failed
  }
}

// A session already here only comes forward, because Open in Claude Code must
// not start a second one: null opens a new one, a session brings its own tab.
export const openClaudeCode = (d: ClaudeDeps, path: string, session: OpenSession | null): Promise<Handover> =>
  launch(d, path, d.launcher.claudeLine(path), session, CLAUDE, 'claude')

// Codex writes no session file, so its tab is found by its title in the chosen
// terminal.
const CODEX_TAB: OpenSession = { tty: null, terminal: null }

// Only brings the existing terminal forward. If that fails, recovery stays
// with Codex and carries the brief without relying on a file still existing.
export const focusCodex = async (d: ClaudeDeps, path: string, brief: string): Promise<Handover> => {
  const line = d.launcher.codexPasteLine(path, brief)
  const focused = await launch(d, path, line, CODEX_TAB, line, 'codex')
  if (focused.kind === 'opened' || focused.kind === 'session') return focused

  // An existing session needs no setup and cannot take new configuration.
  // Only a failed focus, or a tab that isn't there, needs a command that can
  // start a replacement session.
  const args = await d.prepareCodex?.(path) ?? []

  return { kind: 'failed', terminal: focused.terminal, command: d.launcher.codexPasteLine(path, brief, args) }
}

// For Codex in Queue-tea's own terminal: the one it has there comes forward, and
// with none it opens again, on the model the quest runs on. One in a window
// outside comes forward instead, because two must not work in one folder. VS
// Code can't say whether it holds one, so it isn't asked.
export const openCodexInside = async (d: ClaudeDeps, path: string, taskId: string, brief: string): Promise<Handover> => {
  if (d.inside?.showSession(path, 'codex') === true) return { kind: 'opened', terminal: 'inside' }
  if ((await d.terminal()) !== 'vscode') {
    const outside = await launch(d, path, '', CODEX_TAB, '', 'codex')
    if (outside.kind === 'opened') return outside
  }
  const model = await d.localRuns?.modelIn(path) ?? null

  return openCodex({ ...d, terminal: async () => 'inside' }, path, taskId, brief, model === null ? 'codex' : 'local')
}

// Codex gets the brief as its first prompt, written to a file first. A brief
// that can't be written fails like a terminal that can't open.
export const openCodex = async (d: ClaudeDeps, path: string, taskId: string, brief: string, agent: 'codex' | 'local' = 'codex'): Promise<Handover> => {
  const file = briefFile(d.home, taskId)
  // Preparation failure reaches the API's normal error path. Do not silently
  // open an unconfigured session and claim the integration is available.
  const args = await d.prepareCodex?.(path) ?? []
  const line = d.launcher.codexLine(path, file, args)
  try {
    const made = await d.host.makeDirs(`${d.home}/.queue-tea/briefs`)
    if (made.exitCode !== 0) throw new Error(made.stderr)
    await d.host.write(file, brief)
  } catch (err) {
    d.log.error('writing the Codex brief failed', err)

    return { kind: 'failed', terminal: await d.terminal(), command: d.launcher.codexPasteLine(path, brief, args) }
  }

  return launch(d, path, line, null, line, agent)
}
