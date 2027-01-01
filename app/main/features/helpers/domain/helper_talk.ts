import { ODD_SPACE, UNSEEN } from '../../../../shared/unseen'
import type { HelperAnswer, HelperAsk, HelperQuestion } from '../../../../shared/engine_api'
import { parse, seenIn } from './helper_stream'
import type { Seen } from './helper_stream'

// Claude Code's two-way stream: what a helper's session says to the app, and
// what the app says back. One line of JSON each, both ways.

export type Given = Record<string, unknown>
export type Heard =
  | Seen
  | { kind: 'session'; id: string }
  // It has read a message that was sent to it.
  | { kind: 'took' }
  | { kind: 'says'; text: string }
  | { kind: 'changes'; id: string; path: string }
  | { kind: 'ended'; id: string; isOk: boolean }
  | { kind: 'asks'; ask: HelperAsk; input: Given }
  | { kind: 'takesBack'; id: string }
  | { kind: 'unknown'; id: string }

export const ASK_LIMITS = { chars: 60_000 } as const
const named = (sign: string): string => `\\u{${sign.codePointAt(0)!.toString(16)}}`
const shown = (text: string): string => {
  const seen = text.replaceAll('\r\n', '\n').replace(UNSEEN, named)

  // Said first, where it is seen before any button.
  return seen.length <= ASK_LIMITS.chars ? seen : `${(seen.length - ASK_LIMITS.chars).toLocaleString('en')} more characters are not shown.\n${seen.slice(0, ASK_LIMITS.chars)}`
}
// What would run: a space that only looks like one is named too.
const exact = (text: string): string => shown(text.replace(ODD_SPACE, named))
const textOf = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' ? shown(value) : null)
const signed = (sign: string, text: unknown): string => (typeof text === 'string' && text !== '' ? text.split('\n').map(line => `${sign} ${line}`).join('\n') : '')

const questionsOf = (value: unknown): HelperQuestion[] | null => {
  if (!Array.isArray(value) || value.length === 0) return null
  const all = value.map((one: unknown) => {
    const { question, header, multiSelect, options } = (one ?? {}) as Given
    if (typeof question !== 'string' || !Array.isArray(options)) return null

    return {
      question: shown(question),
      header: textOf(header) ?? '',
      isMany: multiSelect === true,
      options: options.flatMap((option: unknown) => {
        const { label, description } = (option ?? {}) as Given

        return typeof label === 'string' ? [{ label: shown(label), description: textOf(description) ?? '' }] : []
      }),
    }
  })

  return all.some(one => one === null) ? null : (all as HelperQuestion[])
}

export const askFor = (id: string, tool: string, input: Given): HelperAsk => {
  const questions = tool === 'AskUserQuestion' ? questionsOf(input.questions) : null
  if (questions !== null) return { id, kind: 'question', questions }
  // Each part of the input stands on the card: what it is about, why, what it
  // would write, and under also whatever is left.
  const on = new Set<string>()
  const part = (name: string): string | null => {
    const value = input[name]
    if (typeof value !== 'string' || value.trim() === '') return null
    on.add(name)

    return value
  }
  const what = part('command') ?? part('file_path') ?? part('notebook_path') ?? part('url')
  const why = part('description')
  const isFile = on.has('file_path') || on.has('notebook_path')
  const [old, now, content] = isFile ? [input.old_string, input.new_string, input.content] : []
  let detail: string | null = null
  if (typeof now === 'string') {
    detail = shown([signed('-', old), signed('+', now)].filter(text => text !== '').join('\n'))
    if (old === undefined || typeof old === 'string') on.add('old_string')
    on.add('new_string')
  } else if (typeof content === 'string') {
    detail = shown(content)
    on.add('content')
  }
  const left = Object.entries(input).filter(([name]) => !on.has(name))
  const also = left.length === 0 ? null : JSON.stringify(Object.fromEntries(left), null, 2)

  return {
    id, kind: 'permission', tool: shown(tool), what: exact(what ?? tool), why: why === null ? null : shown(why), detail, also: also === null ? null : exact(also),
    isCut: [what, also].some(text => text !== null && text.length > ASK_LIMITS.chars),
  }
}

const EDITS = ['Edit', 'MultiEdit', 'Write', 'NotebookEdit']
type Block = { type?: unknown; id?: unknown; name?: unknown; text?: unknown; input?: unknown; tool_use_id?: unknown; is_error?: unknown }

export const heardIn = (line: string, agent: string): Heard[] => {
  const event = parse(line) as Given | null
  if (event === null) return []
  const seen = seenIn(line, agent)
  const also: Heard[] = seen === null ? [] : [seen]
  const id = event.request_id
  if (event.type === 'control_cancel_request') return typeof id === 'string' ? [{ kind: 'takesBack', id }] : []
  if (event.type === 'control_request') {
    if (typeof id !== 'string') return []
    const request = (event.request ?? {}) as Given
    if (request.subtype !== 'can_use_tool' || typeof request.tool_name !== 'string') return [{ kind: 'unknown', id }]
    const input = (typeof request.input === 'object' && request.input !== null ? request.input : {}) as Given

    return [{ kind: 'asks', ask: askFor(id, request.tool_name, input), input }]
  }
  if (event.type === 'system' && event.subtype === 'init') return typeof event.session_id === 'string' ? [{ kind: 'session', id: event.session_id }, ...also] : also
  if (event.type === 'user' && event.isReplay === true) return [{ kind: 'took' }]
  const content = (event.message as { content?: unknown } | undefined)?.content
  const blocks = (Array.isArray(content) ? content : []).filter((block): block is Block => typeof block === 'object' && block !== null)
  if (event.type === 'user') return blocks.flatMap(block => (block.type === 'tool_result' && typeof block.tool_use_id === 'string' ? [{ kind: 'ended' as const, id: block.tool_use_id, isOk: block.is_error !== true }] : []))
  if (event.type !== 'assistant') return also
  const isItsOwn = event.parent_tool_use_id === undefined || event.parent_tool_use_id === null

  return [
    ...blocks.flatMap((block): Heard[] => {
      if (block.type === 'text' && isItsOwn && typeof block.text === 'string' && block.text.trim() !== '') return [{ kind: 'says', text: block.text.trim() }]
      const { file_path, notebook_path } = (block.input ?? {}) as Given
      const path = file_path ?? notebook_path

      return block.type === 'tool_use' && typeof block.id === 'string' && EDITS.includes(String(block.name)) && typeof path === 'string' ? [{ kind: 'changes', id: block.id, path }] : []
    }),
    ...also,
  ]
}

const lineOf = (event: object): string => `${JSON.stringify(event)}\n`
export const saidLine = (words: string): string => lineOf({ type: 'user', message: { role: 'user', content: words }, parent_tool_use_id: null, session_id: '' })
export const unknownLine = (id: string): string => lineOf({ type: 'control_response', response: { subtype: 'error', request_id: id, error: 'Queue-tea has no answer for this.' } })
const NO = 'The person said no to this. Do not try to get there another way. Go on without it, or stop and say what is left.'

// For a commit or a push, which no button gives leave for.
export const keptLine = (id: string): string => lineOf({ type: 'control_response', response: { subtype: 'success', request_id: id, response: { behavior: 'deny', message: 'In Queue-tea, commits and pushes are the person’s to make. Leave the work uncommitted and say what is ready.' } } })

// What was asked for goes back as it came, never as the window shows it.
export const answerLine = (id: string, input: Given, answer: HelperAnswer): string => {
  const asked = Array.isArray(input.questions) ? (input.questions as Given[]) : []
  const response =
    answer.kind === 'deny' ? { behavior: 'deny', message: NO }
    : answer.kind === 'allow' ? { behavior: 'allow', updatedInput: input }
    : { behavior: 'allow', updatedInput: { ...input, answers: Object.fromEntries(asked.map((one, i) => [String(one.question), answer.answers[i] ?? ''])) } }

  return lineOf({ type: 'control_response', response: { subtype: 'success', request_id: id, response } })
}
