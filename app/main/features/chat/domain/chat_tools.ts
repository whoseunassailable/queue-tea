import type { HelperId } from '../../../../../types'
import { PRIORITY_ORDER } from '../../../../../hooks/shared/records/domain/services/queue_rules'
import { CHAT_HELPERS } from '../../../../shared/chat'
import type { ChatAction, ChatHelper, NewQuestLine } from '../../../../shared/chat'
import { UNSEEN } from '../../../../shared/unseen'
import type { Tool, ToolCall } from '../../models/data/local_talk'
import { canWork, PERSONAS } from './chat_helpers'
import { questNamed } from './quest_names'

// What a model may ask for while it talks. Reading happens at once. Anything
// else only becomes a card: a model never changes something by itself, and for
// finishing, committing, merging and deleting there is nothing to ask for.

export type Look =
  | { kind: 'folder'; path: string } | { kind: 'commits' } | { kind: 'diff'; commit: string | null; questId: string | null; path: string | null } | { kind: 'notes'; text: string } | { kind: 'talk'; text: string }
  | { kind: 'file'; path: string; from: number } | { kind: 'search'; text: string } | { kind: 'changes'; questId: string } | { kind: 'quest'; questId: string }
export type Wish = { kind: 'look'; look: Look } | { kind: 'open'; path: string } | { kind: 'act'; action: ChatAction } | { kind: 'ask'; helper: ChatHelper } | { kind: 'wrong'; why: string }
export type KnownQuest = { id: string; title: string; state: 'queued' | 'current' | 'done' }

const WORKERS = (Object.keys(PERSONAS) as ChatHelper[]).filter(canWork)
const text = (description: string) => ({ type: 'string', description })
const quests = { type: 'array', items: { type: 'string' }, description: 'The titles of the quests, exactly as they are in the list.' }
const tool = (name: string, description: string, properties: Record<string, object>, required: string[] = Object.keys(properties)): Tool => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } })

export const TOOLS: Tool[] = [
  tool('list_files', 'List the files and folders in one folder of the project.', { folder: text('The path from the project folder, with /, or an empty string for the top') }),
  tool('read_file', "Read a text file of the project. Use it before you say anything about a file's contents.", { path: text('The path from the project folder, with /'), from_line: { type: 'integer', description: 'The line to begin at, for a long file' } }, ['path']),
  tool('search_files', 'Find the files and lines in the project that hold this text, the likeliest first. One name or word as it would stand in the code finds more than a sentence.', { text: text('The text to look for') }),
  tool('read_quest', "Read one quest's description, criteria, checks and last step.", { quest: text('Its title') }),
  tool('read_changes', 'List the files a running quest has changed.', { quest: text('Its title') }),
  tool('recent_commits', 'List the newest commits of the project.', {}),
  tool('read_diff', 'Read the changed lines of one commit, or of a running quest since its branch began.', { commit: text('The name of the commit, or an empty string'), quest: text('The title of the quest, or an empty string'), path: text('Only this file, or an empty string for all') }, []),
  tool('find_notes', "Read the person's notes in this realm that hold these words.", { text: text('Words to look for, or an empty string for a list of all titles') }),
  tool('search_talk', 'Find older messages in this chat that hold this text.', { text: text('The words to look for') }),
  tool('show_to_person', 'Show a file to the person in their editor. Only when they ask to see or open it: you read nothing by it. To read a file yourself, call read_file.', { path: text('The path from the project folder, with /') }),
  tool('start_quests', 'Offer to start quests. Only when the person asks to start them.', { quests }),
  tool('put_back', 'Offer to pause running quests by putting them back in the backlog. Only when the person asks for it.', { quests }),
  tool('set_priority', "Offer to change a quest's priority. Only when the person asks for it.", { quest: text('Its title'), to: { type: 'string', enum: [...PRIORITY_ORDER] } }),
  tool('edit_quest', "Offer to change a quest's title, description or what shows it is done. Only when the person asks for it. Give only what changes.", { quest: text('Its title now'), title: text('The new title'), description: text('The whole new description'), done_when: { type: 'array', items: { type: 'string' }, description: 'The whole new list of what has to be true when it is done' } }, ['quest']),
  tool('add_quests', 'Offer to add new quests to the backlog, all on one card. Only when the person asks for one, or for a plan of work.', { quests: { type: 'array', items: { type: 'object', properties: { title: text('A short title, as an order'), description: text('What it is for, in one or two sentences'), priority: { type: 'string', enum: [...PRIORITY_ORDER] }, done_when: { type: 'array', items: { type: 'string' }, description: 'What has to be true when it is done, each one a thing that can be checked' } }, required: ['title'] }, description: 'The quests, in the order they should be done' } }),
  tool('tell_session', 'Offer to send words to the coding session that works on a running quest. Only when the person wants it told something.', { quest: text('Its title'), words: text('What to tell it, complete in itself') }),
  tool('remember', 'Offer to remember something the person told you, for later talks. Only for what they want kept.', { text: text('One short sentence') }),
  tool('ask_helper', 'Let another helper answer next in this talk, with an opinion. It changes nothing. Use it when the person wants to know what that helper thinks.', { helper: { type: 'string', enum: CHAT_HELPERS } }),
  tool('send_helper', 'Offer to send a helper to do real work in the project: it can read, change and run things. Only when the person asks for work, not for an opinion.', { helper: { type: 'string', enum: WORKERS }, order: text('What to do, complete in itself: the helper sees nothing of this conversation') }),
]

const OFFERS = ['start_quests', 'put_back', 'set_priority', 'edit_quest', 'add_quests', 'tell_session', 'remember', 'send_helper']
// For a question: what reads, and another helper's view of it.
export const READING: Tool[] = TOOLS.filter(one => !OFFERS.includes(one.function.name))

const LONGEST = { title: 200, description: 4_000, order: 4_000, path: 1_000, search: 400, criterion: 500, memory: 300, quests: 12 } as const
const said = (value: unknown, most: number): string | null => {
  const words = typeof value === 'string' ? value.replaceAll('\r\n', '\n').replace(UNSEEN, '').trim() : ''

  return words !== '' && words.length <= most ? words : null
}
// A model writes a helper's name as it reads it: "Commit Chai-n", "@Tea-DD".
const nameIn = (value: unknown): string => typeof value === 'string' ? value.trim().toLowerCase().replace(/^@?(queue-tea:)?/, '').replace(/[\s\u2010-\u2015]+/g, '-') : ''
const workerOf = (value: unknown): HelperId | null => (WORKERS.find(id => id === nameIn(value)) as HelperId | undefined) ?? null
const pathOf = (value: unknown): string | null => said(value, LONGEST.path)?.replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/+$/, '') ?? null
// A list of what has to be true, or the same as lines of text.
const linesIn = (value: unknown): string[] => (Array.isArray(value) ? value : typeof value === 'string' ? value.split('\n') : []).flatMap(one => said(one, LONGEST.criterion)?.replace(/^[-*]\s+/, '').replace(/\s+/g, ' ') ?? []).slice(0, 20)
const newLine = (value: unknown, known: readonly KnownQuest[]): NewQuestLine | string => {
  const given = (typeof value === 'string' ? { title: value } : (value ?? {})) as Record<string, unknown>
  const title = said(given.title ?? given.quest ?? given.name, LONGEST.title)
  if (title === null || title.includes('\n')) return `Give the quest a title of up to ${LONGEST.title} characters.`
  if (known.some(quest => quest.state !== 'done' && quest.title.toLowerCase() === title.toLowerCase())) return `"${title}" is on the board already.`

  return { title, description: said(given.description, LONGEST.description), priority: PRIORITY_ORDER.find(one => one === String(given.priority).trim().toLowerCase()) ?? 'mid', criteria: linesIn(given.done_when) }
}
const wrong = (why: string): Wish => ({ kind: 'wrong', why })

// One quest by its title, or the sentence the model reads to put it right.
const oneOf = (value: unknown, known: readonly KnownQuest[]): KnownQuest | string => {
  const words = said(value, LONGEST.title)
  if (words === null) return 'Name the quest by its title.'
  const match = questNamed(words, known)
  if (match.kind === 'one') return match.quest

  return match.kind === 'none' ? `There is no quest called "${words}". Use a title from the list. If it is only on a card that still waits, call add_quests again with all of that card's quests as they should be.` : `"${words}" fits several quests: ${match.quests.slice(0, 6).map(quest => quest.title).join('; ')}. Use the whole title.`
}

const allOf = (value: unknown, known: readonly KnownQuest[]): KnownQuest[] | string => {
  if (!Array.isArray(value) || value.length === 0 || value.length > 50) return 'Give the titles of the quests as a list.'
  const found = value.map(one => oneOf(one, known))
  const bad = found.find(one => typeof one === 'string')

  return typeof bad === 'string' ? bad : [...new Map((found as KnownQuest[]).map(quest => [quest.id, quest])).values()]
}

// planned: new quests on a card that still waits.
export const wishOf = ({ function: { name, arguments: given } }: ToolCall, known: readonly KnownQuest[], planned: readonly NewQuestLine[] = []): Wish => {
  // gpt-oss reads with a tool called open, whatever this one is called.
  if (name === 'read_file' || name === 'open_file' || name === 'open' || name === 'show_to_person') {
    const path = pathOf(given.path)
    if (path === null) return wrong('Give the path of the file.')

    const from = Math.round(Number(given.from_line ?? given.line_start))

    return name === 'show_to_person' ? { kind: 'open', path } : { kind: 'look', look: { kind: 'file', path, from: Number.isFinite(from) && from > 1 ? from : 1 } }
  }
  if (name === 'list_files') return { kind: 'look', look: { kind: 'folder', path: pathOf(given.folder)?.replace(/^\.$/, '') ?? '' } }
  if (name === 'recent_commits') return { kind: 'look', look: { kind: 'commits' } }
  if (name === 'find_notes') return { kind: 'look', look: { kind: 'notes', text: said(given.text, LONGEST.search) ?? '' } }
  if (name === 'search_talk') {
    const words = said(given.text, LONGEST.search)

    return words === null ? wrong('Give the words to look for.') : { kind: 'look', look: { kind: 'talk', text: words } }
  }
  if (name === 'read_diff') {
    const commit = said(given.commit, LONGEST.title)
    const quest = said(given.quest, LONGEST.title) === null ? null : oneOf(given.quest, known)
    if (typeof quest === 'string') return wrong(quest)
    if (commit === null && quest === null) return wrong('Name a commit or a running quest.')

    return { kind: 'look', look: { kind: 'diff', commit, questId: commit === null ? (quest?.id ?? null) : null, path: pathOf(given.path) } }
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
  if (name === 'add_quests' || name === 'add_quest') {
    const all: unknown[] = Array.isArray(given.quests) ? given.quests : [given]
    if (all.length === 0 || all.length > LONGEST.quests) return wrong(`Give between 1 and ${LONGEST.quests} quests.`)
    const made = all.map(one => newLine(one, known))
    const bad = made.find(one => typeof one === 'string')
    if (typeof bad === 'string') return wrong(bad)
    const quests = made as NewQuestLine[]
    if (new Set(quests.map(quest => quest.title.toLowerCase())).size < quests.length) return wrong('Two of these have the same title.')

    return { kind: 'act', action: quests.length === 1 && quests[0] !== undefined ? { kind: 'add', ...quests[0] } : { kind: 'addMany', quests } }
  }
  if (name === 'edit_quest') {
    const onCard = questNamed(said(given.quest, LONGEST.title) ?? '', planned.map(({ title }) => ({ id: title, title })))
    const quest: KnownQuest | string = onCard.kind === 'one' ? { ...onCard.quest, state: 'queued' } : oneOf(given.quest, known)
    if (typeof quest === 'string') return wrong(quest)
    if (quest.state === 'done') return wrong(`${quest.title} is finished, so it stays as it is.`)
    const title = said(given.title, LONGEST.title)
    if (title?.includes('\n') === true) return wrong('A title is one line.')
    const description = said(given.description, LONGEST.description)
    const criteria = linesIn(given.done_when)
    const change = { ...(title === null || title === quest.title ? {} : { title }), ...(description === null ? {} : { description }), ...(criteria.length === 0 ? {} : { criteria }) }
    if (Object.keys(change).length === 0) return wrong('Say what changes: title, description or done_when.')
    if (onCard.kind === 'one') return { kind: 'act', action: { kind: 'addMany', quests: planned.map(one => (one.title === quest.id ? { ...one, ...change } : one)) } }

    return { kind: 'act', action: { kind: 'edit', questId: quest.id, ...change } }
  }
  if (name === 'tell_session') {
    const quest = oneOf(given.quest, known)
    if (typeof quest === 'string') return wrong(quest)
    if (quest.state !== 'current') return wrong(`${quest.title} is not running, so no session works on it.`)
    const words = said(given.words, LONGEST.order)

    return words === null ? wrong('Give the words to send.') : { kind: 'act', action: { kind: 'tell', questId: quest.id, words } }
  }
  if (name === 'remember') {
    const words = said(given.text, LONGEST.memory)

    return words === null ? wrong(`Give one sentence of up to ${LONGEST.memory} characters.`) : { kind: 'act', action: { kind: 'remember', text: words.replace(/\s+/g, ' ') } }
  }
  if (name === 'ask_helper') {
    const helper = CHAT_HELPERS.find(id => id === nameIn(given.helper))

    return helper === undefined ? wrong(`The helper is one of ${CHAT_HELPERS.join(', ')}.`) : { kind: 'ask', helper }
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
