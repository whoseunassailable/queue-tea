import type { HelperId, Priority } from '../../types'
import type { CalendarEventInput } from './calendar'
import type { HelperDoing } from './engine_api'

// The realm's chat. What only reads is answered at once. What changes
// something comes back as a card that waits for Do it; the window sends the
// card's id and nothing else, so what is done is what main wrote on it.

export const CHAT_HELPERS = ['brewquest', 'tea-ch', 'tea-cide', 'tea-dd', 'tea-concile', 'mocha-mockup', 'chai-pter', 'commit-chai-n'] as const
export type ChatHelper = (typeof CHAT_HELPERS)[number]

// Who thinks when the words aren't a plain command: a model on this computer,
// or one that isn't, through the program the person is signed in to: Claude
// through Claude Code, ChatGPT through Codex. null means commands only.
export type CloudBrain = 'claude' | 'chatgpt'
export type Brain = { kind: 'local'; model: string } | { kind: CloudBrain }
// Whether each can answer now. empty: Ollama runs and has no model yet.
export type MindState = 'ready' | 'missing' | 'signedOut' | 'unknown'
export type Minds = Record<CloudBrain, MindState> & { local: 'ready' | 'empty' | 'stopped' | 'missing' }
export const CLOUD_BRAINS: Readonly<Record<CloudBrain, string>> = { claude: 'Claude Code', chatgpt: 'ChatGPT' }

// What a quest runs on. A local model runs in Codex, on this computer.
export type StartOn = 'claude' | 'codex' | { local: string }

export type QuestLine = { id: string; title: string; state: 'ready' | 'waiting' | 'running' | 'done'; note: string | null }

export type NoteLine = { id: string; title: string }

export type NewQuestLine = { title: string; description: string | null; priority: Priority; criteria: string[] }
// A step of a plan. waitsFor names steps before it, by their place from 0, and
// after the quests already on the board that come first, and afterTitles their names.
export type PlanStep = NewQuestLine & { points: number | null; waitsFor: number[]; after: string[]; afterTitles?: string[] }
export type ChatAction =
  | { kind: 'start'; questIds: string[]; thenAsk?: boolean }
  | { kind: 'putBack'; questIds: string[] }
  | { kind: 'priority'; questId: string; to: Priority }
  // A card from before these were asked for has neither.
  | { kind: 'add'; title: string; description: string | null; priority?: Priority; criteria?: string[] }
  | { kind: 'addMany'; quests: NewQuestLine[] }
  // Only the parts that change are in it.
  | { kind: 'edit'; questId: string; title?: string; description?: string; criteria?: string[]; priority?: Priority; due?: string; waitsFor?: string[] }
  // A goal and the steps to it: a new saga with its chapters, or chapters for
  // the one sagaId names.
  | { kind: 'plan'; title: string; goal: string | null; sagaId: string | null; steps: PlanStep[] }
  | { kind: 'note'; title: string; body: string; folder: string }
  // More at the end of a note that is there.
  | { kind: 'noteAdd'; noteId: string; title: string; text: string }
  | { kind: 'event'; event: CalendarEventInput }
  // Words for the session that works on a quest.
  | { kind: 'tell'; questId: string; words: string }
  | { kind: 'remember'; text: string }
  // folder is the one its card named; a card from before it was kept has none.
  | { kind: 'send'; helper: HelperId; order: string; folder?: string }
// thenAsk: the quests that still wait are brought up again once they can start.
export type CardState = 'waiting' | 'doing' | 'done' | 'partly' | 'failed' | 'dropped'
// lines are what it is about, note what happens to them.
export type ChatCard = { id: string; action: ChatAction; title: string; lines: string[]; note?: string; state: CardState; outcome: string | null }

// What a helper did while it was at work, once it ended. canGoOn: its session
// is still there to talk with.
export type ChatJob = { order: string; status: 'done' | 'failed' | 'stopped'; steps: number; did: HelperDoing[]; changed: string[]; started: number; finished: number; canGoOn: boolean; folder: string }

export type ChatMessage = {
  id: string
  at: number
  from: 'you' | ChatHelper
  to: ChatHelper | null
  text: string
  quests?: QuestLine[]
  files?: string[]
  // The notes an answer is about.
  notes?: NoteLine[]
  // Answers to press, when it asks something back.
  choices?: string[]
  // A file to put in front, once, when the message arrives.
  open?: string
  card?: ChatCard
  // No answer came: these words say why, and it can be asked again.
  isFailed?: true
  job?: ChatJob
  // The model that wrote it; absent for Queue-tea's own words.
  by?: string
}
export type Answering = { realm: string; from: ChatHelper; text: string; doing: string | null }
// Said while a helper still answers: it goes on after that answer.
export type Waiting = { id: string; text: string; to: ChatHelper }
// resting: the helpers whose last words came from work that can go on.
export type ChatView = { messages: ChatMessage[]; answering: Answering | null; waiting: Waiting[]; resting: ChatHelper[]; brains: Brain[]; brain: Brain | null }
// What is open beside the chat, so "this file" means something.
export type Looking = { questId: string | null; path: string | null }
export type HelperMemory = { id: string; text: string; at: number }
export type HelperMemories = Partial<Record<ChatHelper, HelperMemory[]>>

export const CHAT_CHARS = 4_000

export const brainKey = (brain: Brain | null): string => (brain === null ? 'none' : brain.kind === 'local' ? `local:${brain.model}` : brain.kind)
export const isBrain = (value: unknown): value is Brain => {
  const v = (value ?? {}) as { kind?: unknown; model?: unknown }

  return v.kind === 'claude' || v.kind === 'chatgpt' || (v.kind === 'local' && typeof v.model === 'string' && isModelName(v.model))
}
// Ollama's own names: a word, a path or an address, and a tag. Never one that
// a program could read as an option.
export const isModelName = (name: string): boolean => /^[A-Za-z0-9][\w./:-]{0,199}$/.test(name)
