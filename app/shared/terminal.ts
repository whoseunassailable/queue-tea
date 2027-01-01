// Terminals live in main, so leaving a page or reloading the window ends none
// of them. The window shows them, types into them and catches up on what it
// missed by asking for everything after the last piece it has.

export type ShellChoice = { id: string; name: string }

// What a terminal was opened for: a shell of the person's own, or a session on
// a quest.
export type TerminalKind = 'shell' | 'claude' | 'codex' | 'local'

export type TerminalInfo = {
  id: string
  realm: string
  // The quest whose folder it is in; null for the realm's own folder.
  questId: string | null
  kind: TerminalKind
  name: string
  folder: string
  opened: number
  state: 'running' | 'ended'
  exitCode: number | null
  // A session's program is over, and the shell it ran in is still there.
  hasLeft?: true
}

// A session that can still be told something. What is typed in a shell whose
// program is over would be run as an order.
export const isSession = (terminal: TerminalInfo): boolean => terminal.kind !== 'shell' && terminal.state === 'running' && terminal.hasLeft !== true

export type TerminalAsk = { shell: string | null; questId: string | null }
export type TerminalPiece = { id: string; seq: number; text: string }
// isCut says the oldest output is gone, because there was too much to keep.
export type TerminalCaught = { text: string; next: number; isCut: boolean }
// busy: something still runs in it, so closing it would end that too.
export type TerminalClosing = { kind: 'closed' } | { kind: 'busy'; running: string[] }

// The most one call may type: a long paste, not a file.
export const TYPED_CHARS = 1_000_000
// The longest instruction the workspace sends to a session.
export const INSTRUCTION_CHARS = 8_000
