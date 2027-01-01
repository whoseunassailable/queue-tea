// One conversation call to a model on this computer, through Ollama. Only the
// loopback address, no redirects, and only models that are already here.

export type TalkMessage = { role: 'system' | 'user' | 'assistant' | 'tool'; content: string; thinking?: string; tool_calls?: ToolCall[]; tool_name?: string }
export type ToolCall = { function: { name: string; arguments: Record<string, unknown> } }
export type Tool = { type: 'function'; function: { name: string; description: string; parameters: object } }
// onHeard comes once, with the model's first sign: until then it may be loading,
// or at work for something else on this computer.
export type TalkAsk = { model: string; messages: TalkMessage[]; tools: Tool[]; signal: AbortSignal; onText: (text: string) => void; onHeard: () => void }
// thinking goes back with the calls it led to, or the model starts over each time.
export type Talked = { text: string; thinking: string; calls: ToolCall[]; isCut: boolean }
export type Talk = (ask: TalkAsk) => Promise<Talked>

// The room for the conversation. A longer one costs a small graphics card
// more memory than most have. The answer itself has no limit of its own.
// It waits just under five minutes: at five, fetch gives up with a reason of its own.
export const TALK = { context: 32_768, quietMs: 295_000, lineChars: 4_000_000, keepAlive: '30m' } as const

// The model said nothing for all that time.
export class ModelQuiet extends Error {}

type Part = { message?: { content?: unknown; thinking?: unknown; tool_calls?: unknown }; done?: unknown; done_reason?: unknown; error?: unknown }

// Some models leave their thinking in the answer, with only its closing tag.
export const afterThinking = (text: string): string => (text.split('</think>').at(-1) ?? '').trimStart()

const callsOf = (value: unknown): ToolCall[] =>
  (Array.isArray(value) ? value : []).flatMap((call: { function?: { name?: unknown; arguments?: unknown } } | null) => {
    const { name, arguments: given } = call?.function ?? {}

    return typeof name === 'string' ? [{ function: { name, arguments: typeof given === 'object' && given !== null ? (given as Record<string, unknown>) : {} } }] : []
  })

// Loads a model with the same room a talk gives it, so the first answer doesn't
// wait for that. Nothing is asked.
export const localWake = (port: number) => async (model: string): Promise<void> => {
  const response = await fetch(`http://127.0.0.1:${port}/api/generate`, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(120_000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model, stream: false, keep_alive: TALK.keepAlive, options: { num_ctx: TALK.context } }) })
  if (!response.ok) throw new Error(`Ollama answered ${response.status}`)
  await response.arrayBuffer()
}

export const localTalk = (port: number, quietMs: number = TALK.quietMs): Talk => async ({ model, messages, tools, signal, onText, onHeard }) => {
  // A model that says nothing for minutes has hung; one that writes may go on.
  const quiet = new AbortController()
  const giveUp = () => setTimeout(() => quiet.abort(new ModelQuiet(`${model} said nothing for ${quietMs} ms`)), quietMs)
  let timer = giveUp()
  let hasBegun = false
  const heard = () => {
    clearTimeout(timer)
    timer = giveUp()
    if (!hasBegun) onHeard()
    hasBegun = true
  }
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/chat`, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.any([signal, quiet.signal]),
      headers: { 'Content-Type': 'application/json' },
      // think is left out, so a model that can think does. Without truncate a
      // talk too long for the model fails instead of losing its beginning.
      body: JSON.stringify({ model, messages, stream: true, truncate: false, keep_alive: TALK.keepAlive, options: { num_ctx: TALK.context }, ...(tools.length > 0 ? { tools } : {}) }),
    })
    if (!response.ok || response.body === null) throw new Error(`Ollama answered ${response.status}: ${(await response.text()).slice(0, 400)}`)
    let text = ''
    let thinking = ''
    let rest = ''
    const calls: ToolCall[] = []
    let ended: Part | null = null
    const read = (line: string) => {
      if (line.trim() === '') return
      const part = JSON.parse(line) as Part
      if (part.error !== undefined) throw new Error(`Ollama failed: ${String(part.error)}`)
      if (typeof part.message?.content === 'string' && part.message.content !== '') {
        text += part.message.content
        onText(afterThinking(text))
      }
      if (typeof part.message?.thinking === 'string') thinking += part.message.thinking
      calls.push(...callsOf(part.message?.tool_calls))
      if (part.done === true) ended = part
    }
    const decoder = new TextDecoder()
    const reader = response.body.getReader()
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
      heard()
      const lines = (rest + decoder.decode(next.value, { stream: true })).split('\n')
      rest = lines.pop() ?? ''
      if (rest.length > TALK.lineChars) throw new Error('Ollama sent a line that never ends')
      lines.forEach(read)
    }
    read(rest)
    const end = ended as Part | null
    if (end === null) throw new Error('Ollama stopped before the end')

    return { text: afterThinking(text), thinking, calls, isCut: end.done_reason === 'length' }
  } finally {
    clearTimeout(timer)
  }
}
