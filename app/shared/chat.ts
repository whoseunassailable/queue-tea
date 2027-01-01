import type { HelperId, Priority } from '../../types'

// The realm's chat. What only reads is answered at once. What changes
// something comes back as a card that waits for Do it; the window sends the
// card's id and nothing else, so what is done is what main wrote on it.

export const CHAT_HELPERS = ['brewquest', 'tea-ch', 'tea-cide', 'tea-dd', 'tea-concile', 'mocha-mockup', 'chai-pter', 'commit-chai-n'] as const
export type ChatHelper = (typeof CHAT_HELPERS)[number]

// Who thinks when the words aren't a plain command: a model on this computer,
// or Claude Code. null means commands only.
export type Brain = { kind: 'local'; model: string } | { kind: 'claude' }

// What a quest runs on. A local model runs in Codex, on this computer.
export type StartOn = 'claude' | 'codex' | { local: string }

export type QuestLine = { id: string; title: string; state: 'ready' | 'waiting' | 'running' | 'done'; note: string | null }

export type ChatAction =
  | { kind: 'start'; questIds: string[]; thenAsk?: boolean }
  | { kind: 'putBack'; questIds: string[] }
  | { kind: 'priority'; questId: string; to: Priority }
  | { kind: 'add'; title: string; description: string | null }
  // folder is the one its card named; a card from before it was kept has none.
  | { kind: 'send'; helper: HelperId; order: string; folder?: string }
// thenAsk: the quests that still wait are brought up again once they can start.
export type CardState = 'waiting' | 'doing' | 'done' | 'partly' | 'failed' | 'dropped'
// lines are what it is about, note what happens to them.
export type ChatCard = { id: string; action: ChatAction; title: string; lines: string[]; note?: string; state: CardState; outcome: string | null }

export type ChatMessage = {
  id: string
  at: number
  from: 'you' | ChatHelper
  to: ChatHelper | null
  text: string
  quests?: QuestLine[]
  files?: string[]
  // A file to put in front, once, when the message arrives.
  open?: string
  card?: ChatCard
  // No answer came: these words say why, and it can be asked again.
  isFailed?: true
  // The model that wrote it; absent for Queue-tea's own words.
  by?: string
}
export type Answering = { realm: string; from: ChatHelper; text: string; doing: string | null }
export type ChatView = { messages: ChatMessage[]; answering: Answering | null; brains: Brain[]; brain: Brain | null }
export type HelperMemory = { id: string; text: string; at: number }
export type HelperMemories = Partial<Record<ChatHelper, HelperMemory[]>>

export const CHAT_CHARS = 4_000

export const brainKey = (brain: Brain | null): string => (brain === null ? 'none' : brain.kind === 'claude' ? 'claude' : `local:${brain.model}`)
export const isBrain = (value: unknown): value is Brain => {
  const v = (value ?? {}) as { kind?: unknown; model?: unknown }

  return v.kind === 'claude' || (v.kind === 'local' && typeof v.model === 'string' && isModelName(v.model))
}
// Ollama's own names: a word, a path or an address, and a tag. Never one that
// a program could read as an option.
export const isModelName = (name: string): boolean => /^[A-Za-z0-9][\w./:-]{0,199}$/.test(name)
