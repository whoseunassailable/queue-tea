import type { HelperId } from '../../../../../types'
import { PRIORITY_ORDER } from '../../../../../hooks/shared/records/domain/services/queue_rules'
import type { ChatAction, ChatHelper } from '../../../../shared/chat'
import type { Tool, ToolCall } from '../../models/data/local_talk'
import { canWork, PERSONAS } from './chat_helpers'
import { questNamed } from './quest_names'

// What a model may ask for while it talks. Reading happens at once. Anything
// else only becomes a card: a model never changes something by itself, and for
// finishing, committing, merging and deleting there is nothing to ask for.

export type Look = { kind: 'file'; path: string } | { kind: 'search'; text: string } | { kind: 'changes'; questId: string } | { kind: 'quest'; questId: string }
export type Wish = { kind: 'look'; look: Look } | { kind: 'open'; path: string } | { kind: 'act'; action: ChatAction } | { kind: 'wrong'; why: string }
export type KnownQuest = { id: string; title: string; state: 'queued' | 'current' | 'done' }

const WORKERS = (Object.keys(PERSONAS) as ChatHelper[]).filter(canWork)
const text = (description: string) => ({ type: 'string', description })
const quests = { type: 'array', items: { type: 'string' }, description: 'The titles of the quests, exactly as they are in the list.' }
const tool = (name: string, description: string, properties: Record<string, object>, required: string[] = Object.keys(properties)): Tool => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } })

export const TOOLS: Tool[] = [
  tool('read_file', "Read a text file of the project. Use it before you say anything about a file's contents.", { path: text('The path from the project folder, with /') }),
  tool('search_files', 'Find lines in the project that hold this text.', { text: text('The exact text to look for') }),
  tool('read_quest', "Read one quest's description, criteria, checks and last step.", { quest: text('Its title') }),
  tool('read_changes', 'List the files a running quest has changed.', { quest: text('Its title') }),
  tool('open_file', 'Show a file to the person in the editor. Only when they ask to see or open it.', { path: text('The path from the project folder, with /') }),
  tool('start_quests', 'Offer to start quests. Only when the person asks to start them.', { quests }),
  tool('put_back', 'Offer to pause running quests by putting them back in the backlog. Only when the person asks for it.', { quests }),
  tool('set_priority', "Offer to change a quest's priority. Only when the person asks for it.", { quest: text('Its title'), to: { type: 'string', enum: [...PRIORITY_ORDER] } }),
  tool('add_quest', 'Offer to add a new quest to the backlog. Only when the person asks for one.', { title: text('A short title, as an order'), description: text('What it is for, in one or two sentences, or an empty string') }),
  tool('send_helper', 'Offer to send a helper to do real work in the project: it can read, change and run things. Only when the person asks for work, not for an opinion.', { helper: { type: 'string', enum: WORKERS }, order: text('What to do, complete in itself: the helper sees nothing of this conversation') }),
]

const LONGEST = { title: 200, description: 4_000, order: 4_000, path: 1_000, search: 400 } as const
// Letters nobody sees: a card would not show them, and the helper would read them.
const UNSEEN = /[\u200b\u2060\u202a-\u202e\u2066-\u2069\ufeff\u{e0000}-\u{e007f}]|(?![\n\t])\p{Cc}/gu
const said = (value: unknown, most: number): string | null => {
  const words = typeof value === 'string' ? value.replaceAll('\r\n', '\n').replace(UNSEEN, '').trim() : ''

  return words !== '' && words.length <= most ? words : null
}
// A model writes a helper's name as it reads it: "Commit Chai-n", "@Tea-DD".
const workerOf = (value: unknown): HelperId | null => {
  const name = typeof value === 'string' ? value.trim().toLowerCase().replace(/^@?(queue-tea:)?/, '').replace(/[\s\u2010-\u2015]+/g, '-') : ''

  return (WORKERS.find(id => id === name) as HelperId | undefined) ?? null
}
const wrong = (why: string): Wish => ({ kind: 'wrong', why })

// One quest by its title, or the sentence the model reads to put it right.
const oneOf = (value: unknown, known: readonly KnownQuest[]): KnownQuest | string => {
  const words = said(value, LONGEST.title)
  if (words === null) return 'Name the quest by its title.'
  const match = questNamed(words, known)
  if (match.kind === 'one') return match.quest

  return match.kind === 'none' ? `There is no quest called "${words}". Use a title from the list.` : `"${words}" fits several quests: ${match.quests.slice(0, 6).map(quest => quest.title).join('; ')}. Use the whole title.`
}

const allOf = (value: unknown, known: readonly KnownQuest[]): KnownQuest[] | string => {
  if (!Array.isArray(value) || value.length === 0 || value.length > 50) return 'Give the titles of the quests as a list.'
  const found = value.map(one => oneOf(one, known))
  const bad = found.find(one => typeof one === 'string')

  return typeof bad === 'string' ? bad : [...new Map((found as KnownQuest[]).map(quest => [quest.id, quest])).values()]
}

export const wishOf = ({ function: { name, arguments: given } }: ToolCall, known: readonly KnownQuest[]): Wish => {
  if (name === 'read_file' || name === 'open_file') {
    const path = said(given.path, LONGEST.path)?.replaceAll('\\', '/').replace(/^\.\//, '') ?? null
    if (path === null) return wrong('Give the path of the file.')

    return name === 'open_file' ? { kind: 'open', path } : { kind: 'look', look: { kind: 'file', path } }
  }
  if (name === 'search_files') {
    const words = said(given.text, LONGEST.search)

    return words === null || words.includes('\n') ? wrong('Give one line of text to look for.') : { kind: 'look', look: { kind: 'search', text: words } }
  }
  if (name === 'read_quest' || name === 'read_changes') {
    const quest = oneOf(given.quest, known)
    if (typeof quest === 'string') return wrong(quest)

    return { kind: 'look', look: { kind: name === 'read_quest' ? 'quest' : 'changes', questId: quest.id } }
  }
  if (name === 'start_quests' || name === 'put_back') {
    const isStart = name === 'start_quests'
    const found = allOf(given.quests, known)
    if (typeof found === 'string') return wrong(found)
    const off = found.filter(quest => quest.state !== (isStart ? 'queued' : 'current'))
    if (off.length > 0) return wrong(`${off.map(quest => quest.title).join('; ')} ${isStart ? "can't be started: not in the backlog" : "can't be put back: not running"}. Leave it out, and tell the person.`)

    return { kind: 'act', action: { kind: isStart ? 'start' : 'putBack', questIds: found.map(quest => quest.id) } }
  }
  if (name === 'set_priority') {
    const quest = oneOf(given.quest, known)
    if (typeof quest === 'string') return wrong(quest)
    const to = PRIORITY_ORDER.find(one => one === String(given.to).trim().toLowerCase())
    if (to === undefined) return wrong(`The priority is one of ${PRIORITY_ORDER.join(', ')}.`)

    return { kind: 'act', action: { kind: 'priority', questId: quest.id, to } }
  }
  if (name === 'add_quest') {
    const title = said(given.title, LONGEST.title)
    if (title === null || title.includes('\n')) return wrong(`Give the quest a title of up to ${LONGEST.title} characters.`)

    return { kind: 'act', action: { kind: 'add', title, description: said(given.description, LONGEST.description) } }
  }
  if (name === 'send_helper') {
    const order = said(given.order, LONGEST.order)
    const helper = workerOf(given.helper)
    if (helper === null) return wrong(`The helper is one of ${WORKERS.join(', ')}.`)
    if (order === null) return wrong('Give the helper a complete order.')

    return { kind: 'act', action: { kind: 'send', helper, order } }
  }

  return wrong(`There is no tool called ${name}.`)
}
