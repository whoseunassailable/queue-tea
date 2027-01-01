import type { ActiveQuest, Settings, WorkspaceView } from '../../../../shared/engine_api'
import { isSession } from '../../../../shared/terminal'
import type { TerminalInfo } from '../../../../shared/terminal'

// A realm not opened yet is shown the way the last one was.
export const workspaceOf = (settings: Pick<Settings, 'workspaces' | 'workspaceMode'>, realm: string): WorkspaceView => settings.workspaces?.[realm] ?? { mode: settings.workspaceMode ?? 'companion', isDockOpen: false }

// The session a quest has inside Queue-tea: the newest that still runs, of the
// program the quest is with when that has one. A local model runs in Codex.
export const sessionOf = (terminals: readonly TerminalInfo[], realm: string, questId: string, codexSince: string | null): TerminalInfo | null => {
  const its = terminals.filter(terminal => terminal.realm === realm && terminal.questId === questId && isSession(terminal))

  return its.filter(terminal => (terminal.kind === 'claude') === (codexSince === null)).at(-1) ?? its.at(-1) ?? null
}

// What to draw for it: its session, or else the last one's terminal, where
// what it said, or why it didn't start, can still be read.
export const drawnOf = (terminals: readonly TerminalInfo[], realm: string, questId: string, session: TerminalInfo | null): TerminalInfo | null =>
  session ?? terminals.filter(terminal => terminal.realm === realm && terminal.questId === questId && terminal.kind !== 'shell').at(-1) ?? null

export type QuestRunState = 'judge' | 'working' | 'waiting' | 'codex' | 'local' | 'none'
// Codex and a local model tell nothing of their turns, so an open terminal is
// all that is known of them.
export const runStateOf = (quest: ActiveQuest, session: TerminalInfo | null): QuestRunState => {
  if (quest.review !== null || quest.session?.state === 'needsYou') return 'judge'
  if (quest.session?.state === 'working') return 'working'
  if (session?.kind === 'local' || session?.kind === 'codex') return session.kind
  if (quest.session?.state === 'open' || quest.session?.state === 'several' || session !== null) return 'waiting'

  return quest.codexSince === null ? 'none' : 'codex'
}
// What waits for Rohan: an answer first, then a session with nothing to do.
export const needOf = (state: QuestRunState): number => (state === 'judge' ? 2 : state === 'waiting' ? 1 : 0)
export const isRunning = (state: QuestRunState): boolean => state === 'working' || state === 'codex' || state === 'local'
