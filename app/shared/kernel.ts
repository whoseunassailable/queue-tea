import type { Place } from './files'

// A notebook's cells run in a Python kernel of their own, which main holds: it
// keeps what the cells made while other pages are looked at. The window asks
// for runs and hears what each one prints.

export type KernelState = 'starting' | 'idle' | 'busy' | 'ended'
export type KernelInfo = {
  place: Place
  path: string
  state: KernelState
  // Which Python it is, such as 3.12.10; null until it has started.
  python: string | null
  // The runs that are under way or wait their turn, the first one first.
  waiting: string[]
}

// What a cell prints, as Jupyter's kernel says it.
export type KernelPiece =
  | { kind: 'stream'; name: 'stdout' | 'stderr'; text: string }
  | { kind: 'display'; data: Record<string, unknown>; metadata: Record<string, unknown>; id: string | null }
  | { kind: 'result'; data: Record<string, unknown>; metadata: Record<string, unknown>; count: number }
  | { kind: 'update'; data: Record<string, unknown>; metadata: Record<string, unknown>; id: string }
  | { kind: 'error'; name: string; value: string; traceback: string[] }
  | { kind: 'clear'; wait: boolean }

// skipped: a cell before it failed, or the kernel was stopped, so it never ran.
export type RunEnd = { how: 'ok' | 'error' | 'skipped'; count: number | null }
export type KernelNews = { place: Place; path: string; run: string; pieces: KernelPiece[]; end: RunEnd | null }
export type RunAsk = { run: string; code: string }

export const KERNEL_LIMITS = { open: 4, runs: 1_000, codeChars: 1_000_000, streamChars: 1_000_000 } as const
