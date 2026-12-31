import { CHAT_HELPERS, isBrain } from '../../../../shared/chat'
import type { Brain, ChatMessage, HelperMemories } from '../../../../shared/chat'
import type { Host } from '../../../../../hooks/core/host/host'
import type { Logger } from '../../../core/logger'
import { readMemories } from '../domain/memory'

// What a realm's chat keeps on this computer: the newest messages, what each
// helper was told to remember, the quests it promised to bring up again, and
// who thinks: null for commands only, absent until someone picks.
export type ChatRecord = { version: 1; messages: ChatMessage[]; memories: HelperMemories; expecting: string[]; brain?: Brain | null }
export const CHAT_KEPT = 300
const EMPTY: ChatRecord = { version: 1, messages: [], memories: {}, expecting: [] }

type StoreDeps = { host: Host; home: string; log: Logger; now: () => number; write: (path: string, text: string) => Promise<unknown> }

const isMessage = (value: unknown): value is ChatMessage => {
  const v = (value ?? {}) as Partial<Record<keyof ChatMessage, unknown>>

  return typeof v.id === 'string' && typeof v.at === 'number' && typeof v.text === 'string' && (v.from === 'you' || (CHAT_HELPERS as readonly unknown[]).includes(v.from))
}

// A card that was being carried out when the app closed can't say how it went.
const settled = (message: ChatMessage, cutOff: string): ChatMessage => (message.card?.state === 'doing' ? { ...message, card: { ...message.card, state: 'failed', outcome: cutOff } } : message)

const recordOf = (value: unknown, cutOff: string): ChatRecord | null => {
  const v = (value ?? {}) as Partial<Record<keyof ChatRecord, unknown>>
  if (v.version !== 1 || !Array.isArray(v.messages)) return null
  const kept = (v.memories ?? {}) as Record<string, unknown>

  return {
    version: 1,
    messages: v.messages.filter(isMessage).slice(-CHAT_KEPT).map(message => settled(message, cutOff)),
    memories: Object.fromEntries(CHAT_HELPERS.map(helper => [helper, readMemories(kept[helper])] as const).filter(([, memories]) => memories.length > 0)),
    expecting: Array.isArray(v.expecting) ? v.expecting.filter((id): id is string => typeof id === 'string') : [],
    ...(v.brain === null || isBrain(v.brain) ? { brain: v.brain } : {}),
  }
}

export const chatStore = (d: StoreDeps, cutOff: string) => {
  const folder = `${d.home}/.queue-tea/chat`
  const loaded = new Map<string, Promise<ChatRecord>>()
  const last = new Map<string, Promise<unknown>>()

  const load = async (key: string): Promise<ChatRecord> => {
    const file = `${folder}/${key}.json`
    if (!(await d.host.exists(file))) return EMPTY
    const text = await d.host.read(file)
    let record: ChatRecord | null = null
    try {
      record = recordOf(JSON.parse(text), cutOff)
    } catch (err) {
      d.log.error(`the chat of ${key} couldn't be read`, err)
    }
    if (record !== null) return record
    // Set aside, never written over: the words in it may be wanted.
    await d.write(`${file}.unread-${d.now()}`, text)

    return EMPTY
  }

  const read = (key: string): Promise<ChatRecord> => {
    const known = loaded.get(key)
    if (known !== undefined) return known
    const loading = load(key)
    loaded.set(key, loading)
    loading.catch(() => loaded.delete(key))

    return loading
  }

  // One change at a time for each realm, each on what the one before left.
  const change = (key: string, work: (from: ChatRecord) => ChatRecord): Promise<ChatRecord> => {
    const next = (last.get(key) ?? Promise.resolve()).catch(() => {}).then(async () => {
      const from = await read(key)
      const to = work(from)
      if (to === from) return from
      const kept = { ...to, messages: to.messages.slice(-CHAT_KEPT) }
      const made = await d.host.makeDirs(folder)
      if (made.exitCode !== 0) throw new Error(made.stderr)
      await d.write(`${folder}/${key}.json`, JSON.stringify(kept))
      loaded.set(key, Promise.resolve(kept))

      return kept
    })
    last.set(key, next)

    return next
  }

  return { read, change }
}

export type ChatStore = ReturnType<typeof chatStore>
