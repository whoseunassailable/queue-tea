import type { HelperId, Priority } from '../../../../../types'
import { PRIORITY_ORDER } from '../../../../../hooks/shared/records/domain/services/queue_rules'
import type { CalendarWhen } from '../../../../shared/calendar'
import { CHAT_HELPERS } from '../../../../shared/chat'
import type { ChatAction, ChatHelper, NewQuestLine, NoteLine, PlanStep } from '../../../../shared/chat'
import { INBOX, NOTE_FOLDER_BAD } from '../../../../shared/notes'
import { EFFORT_POINTS } from '../../../../shared/plan'
import { UNSEEN } from '../../../../shared/unseen'
import type { PartKind } from '../../finder/domain/search_index'
import type { Tool, ToolCall } from '../../models/data/local_talk'
import { mayStart, onlyAsked } from './asked_only'
import { canWork, PERSONAS } from './chat_helpers'
import { isTheirs, speaksOfPlan, wantsHelper } from './chat_turns'
import { dayOf, timeOf, wrongWeekday } from './day_words'
import { questNamed } from './quest_names'

// What a model may ask for while it talks. Reading happens at once. Anything
// else only becomes a card: a model never changes something by itself, and for
// finishing, committing, merging and deleting there is nothing to ask for.

type PlanAction = Extract<ChatAction, { kind: 'plan' }>
export type Look =
  | { kind: 'folder'; path: string } | { kind: 'commits' } | { kind: 'diff'; commit: string | null; questId: string | null; path: string | null }
  | { kind: 'find'; text: string; in: PartKind[] | null } | { kind: 'note'; noteId: string | null }
  | { kind: 'file'; path: string; from: number } | { kind: 'search'; text: string } | { kind: 'changes'; questId: string } | { kind: 'quest'; questId: string }
export type Wish = { kind: 'look'; look: Look } | { kind: 'open'; path: string } | { kind: 'act'; action: ChatAction } | { kind: 'ask'; helper: ChatHelper } | { kind: 'choices'; question: string; choices: string[] } | { kind: 'wrong'; why: string }
export type KnownQuest = { id: string; title: string; state: 'queued' | 'current' | 'done'; priority?: Priority }
// What a wish is read against. asked: the person's own words. planned: new quests on a card that still waits.
// sagas: what a plan can go under, by every name it has: a chapter's name
// stands for its saga. plan: the one that waits on its card.
export type Around = { planned: readonly NewQuestLine[]; sagas: readonly NoteLine[]; notes: readonly NoteLine[]; asked: string; today: string; zone: string; wouldLoop: (id: string, on: string) => boolean; plan?: PlanAction | null }
const NOWHERE: Around = { planned: [], sagas: [], notes: [], asked: '', today: '1970-01-01', zone: 'UTC', wouldLoop: () => false }

const WORKERS = (Object.keys(PERSONAS) as ChatHelper[]).filter(canWork)
const text = (description: string) => ({ type: 'string', description })
const quests = { type: 'array', items: { type: 'string' }, description: 'The titles of the quests, exactly as they are in the list.' }
const tool = (name: string, description: string, properties: Record<string, object>, required: string[] = Object.keys(properties)): Tool => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } })

const PLACES = { notes: 'note', quests: 'quest', code: 'file', commits: 'commit', talk: 'talk', calendar: 'event' } as const satisfies Record<string, PartKind>
const list = (description: string) => ({ type: 'array', items: { type: 'string' }, description })
const priority = { type: 'string', enum: [...PRIORITY_ORDER] }
const done = list('What has to be true when it is done, each one a thing that can be checked')
const day = (description: string) => text(`${description}, as YYYY-MM-DD`)

export const TOOLS: Tool[] = [
  tool('find', 'Find anything by what it is about: in the code, the docs, the notes, the quests, the commits, the calendar and the older talk at once, the likeliest first. Use this first. The words may be wrong or misspelled; give the words it is likely to be written with, in English too.', { text: text('What to look for, in a few words'), in: { type: 'string', enum: ['everywhere', ...Object.keys(PLACES)], description: 'Leave it out to look everywhere' } }, ['text']),
  tool('read_file', "Read a text file of the project. Use it before you say anything about a file's contents.", { path: text('The path from the project folder, with /'), from_line: { type: 'integer', description: 'The line to begin at, for a long file' } }, ['path']),
  tool('read_note', 'Read one of the notes whole, or list the titles of all notes.', { note: text('Its title, or an empty string for the list') }),
  tool('read_quest', "Read one quest's description, criteria, checks and last step.", { quest: text('Its title') }),
  tool('search_files', 'List every line in the project that holds exactly this text, such as all the places a name is used.', { text: text('The exact text') }),
  tool('list_files', 'List the files and folders in one folder of the project.', { folder: text('The path from the project folder, with /, or an empty string for the top') }),
  tool('recent_commits', 'List the newest commits of the project.', {}),
  tool('read_changes', 'List the files a running quest has changed.', { quest: text('Its title') }),
  tool('read_diff', 'Read the changed lines of one commit, or of a running quest since its branch began.', { commit: text('The name of the commit, or an empty string'), quest: text('The title of the quest, or an empty string'), path: text('Only this file, or an empty string for all') }, []),
  tool('show_to_person', 'Show a file to the person in their editor. Only when they ask to see or open it: you read nothing by it. To read a file yourself, call read_file.', { path: text('The path from the project folder, with /') }),
  tool('ask_person', 'Ask the person one short question with two to four answers they can press. Only when their words could lead to quite different work.', { question: text('The question'), choices: list('The answers, each a few words as the person would say them') }),
  tool('ask_helper', 'Let another helper answer next in this talk, with an opinion. It changes nothing. Use it when the person wants to know what that helper thinks.', { helper: { type: 'string', enum: CHAT_HELPERS } }),
  tool('write_note', 'Offer to write a new note. When the person wants something written down, noted or written up.', { title: text('A short title'), text: text('The whole note, in Markdown, complete enough to be understood in a month'), folder: text('A folder of the notes, or leave it out') }, ['title', 'text']),
  tool('add_to_note', 'Offer to add something at the end of a note that is there. Give only what is new.', { note: text('The title of the note'), text: text('What to add, in Markdown') }),
  tool('make_plan', 'Offer a plan for something bigger: a goal and the steps to it, each a quest of its own that one session can finish. Look at the project first, so the steps name what is really there. To change a plan that still waits, call this again with all of its steps as they should be.', {
    goal: text('What it is for, as a short title. To split a quest or saga that is there, its title'), why: text('What is different for the person once it is done, in one or two sentences'),
    steps: { type: 'array', items: { type: 'object', properties: { title: text('A short title, as an order'), description: text('What to do and where, in a few sentences'), done_when: done, waits_for: { type: 'array', items: { type: 'integer' }, description: 'The numbers of the steps, from 1, that have to be done before this one. Empty for a step that can begin at once' }, points: { type: 'integer', enum: [...EFFORT_POINTS], description: 'How big it is, 1 for tiny' }, priority }, required: ['title', 'description', 'done_when', 'waits_for'] }, description: 'The steps, first to last' },
  }, ['goal', 'steps']),
  tool('add_quests', 'Offer to add new quests to the backlog, all on one card. Only when the person asks for one.', { quests: { type: 'array', items: { type: 'object', properties: { title: text('A short title, as an order'), description: text('What it is for, in one or two sentences'), priority, done_when: done }, required: ['title'] }, description: 'The quests, in the order they should be done' } }),
  tool('edit_quest', "Offer to change a quest: its title, description, what shows it is done, its priority, the day it is due, or which quests it waits for. Only when the person asks for it. Give only what changes.", { quest: text('Its title now'), title: text('The new title'), description: text('The whole new description'), done_when: list('The whole new list of what has to be true when it is done'), priority, due: day('The day it is due'), waits_for: list('The titles of quests that have to be finished before it') }, ['quest']),
  tool('start_quests', 'Offer to start quests. Only when the person asks to start them.', { quests }),
  tool('put_back', 'Offer to pause running quests by putting them back in the backlog. Only when the person asks for it.', { quests }),
  tool('add_event', "Offer to put something in the realm's calendar, such as a call or a day away. For the day a quest has to be done, call edit_quest with due.", { title: text('What it is'), day: day('The day'), start: text('When it starts, as HH:MM, or leave it out for the whole day'), end: text('When it ends, as HH:MM'), last_day: day('The last day, when it runs over several'), place: text('Where'), notes: text('Anything else to know') }, ['title', 'day']),
  tool('tell_session', 'Offer to send words to the coding session that works on a running quest. Only when the person wants it told something.', { quest: text('Its title'), words: text('What to tell it, complete in itself') }),
  tool('remember', 'Offer to remember a wish or habit of the person for later talks, such as how they like their answers. Anything about the project goes in a note.', { text: text('One short sentence') }),
  tool('send_helper', 'Offer to send a helper to do real work in the project: it can read, change and run things. Only when the person asks for work, not for an opinion.', { helper: { type: 'string', enum: WORKERS }, order: text('What to do, complete in itself: the helper sees nothing of this conversation') }),
]

const OFFERS = ['write_note', 'add_to_note', 'make_plan', 'add_quests', 'edit_quest', 'start_quests', 'put_back', 'add_event', 'tell_session', 'remember', 'send_helper']
// What only looks through the project itself.
const IN_CODE = ['search_files', 'list_files', 'read_diff']
// A question gets what reads; a wish about the board gets nothing to wander
// through the code with.
export const toolsFor = ({ canOffer, hasCode, isForOthers }: { canOffer: boolean; hasCode: boolean; isForOthers: boolean }): Tool[] =>
  TOOLS.filter(({ function: { name } }) => (canOffer || !OFFERS.includes(name)) && (hasCode || !IN_CODE.includes(name)) && (isForOthers || name !== 'ask_helper'))

// What is left once it has looked enough for a plan: what makes one, or asks.
export const onlyOffers = (tools: readonly Tool[]): Tool[] => tools.filter(({ function: { name } }) => OFFERS.includes(name) || name === 'ask_person')

// What can change a plan that waits, when it is the plan they speak of.
const FOR_PLAN = ['make_plan', 'add_quests']
export const forPlan = (tools: readonly Tool[]): Tool[] => tools.filter(({ function: { name } }) => !OFFERS.includes(name) || FOR_PLAN.includes(name))

const LONGEST = { title: 200, description: 4_000, order: 4_000, path: 1_000, search: 400, criterion: 500, memory: 300, quests: 12, steps: 20, note: 40_000, more: 10_000, choice: 80, event: 2_000 } as const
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
// A priority written into the title, such as "Draw it (high priority)".
const withPriority = (title: string): { title: string; priority?: string } => {
  const priority = new RegExp(`\\s*\\((${PRIORITY_ORDER.join('|')})(?: priority)?\\)`, 'i').exec(title)

  return { title: (priority === null ? title : title.replace(priority[0], '')).trim().replace(/\.$/, ''), ...(priority?.[1] === undefined ? {} : { priority: priority[1] }) }
}
// A new quest that is one on the board but for a word.
const nearlyOne = (title: string, known: readonly KnownQuest[]): KnownQuest | undefined => {
  const wordsOf = (text: string): string[] => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ')
  const words = wordsOf(title)

  return known.find(quest => {
    const theirs = wordsOf(quest.title)
    const [few, many] = theirs.length < words.length ? [theirs, words] : [words, theirs]

    return quest.state !== 'done' && few.length > 2 && many.length - few.length < 2 && few.every(word => many.includes(word))
  })
}
// A step that came as one line, such as "1. Draw it (high priority): in the box".
const inParts = (line: string): Record<string, unknown> => {
  const text = line.trim().replace(/^(?:step )?\d+[.):]\s*/i, '')
  const [, head = text, rest] = /^([^\n]{3,120}?)(?::\s+|\.\s+|\n+)([\s\S]+)$/.exec(text) ?? []

  return { ...withPriority(head), description: rest ?? null }
}

// Small models call the parts of a quest what they like. A step's number is no title.
const NAMES = { title: ['title', 'step', 'name', 'quest', 'task'], description: ['description', 'notes', 'details', 'what', 'how', 'text'], done_when: ['done_when', 'criteria', 'acceptance_criteria', 'done'], waits_for: ['waits_for', 'depends_on', 'after', 'blocked_by'] } as const
const namedRight = (value: unknown): unknown => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value
  const given = value as Record<string, unknown>
  const right = Object.entries(NAMES).flatMap(([name, others]) => {
    const found = others.map(one => given[one]).find(one => (name === 'title' ? typeof one === 'string' && !/^\d*$/.test(one.trim()) : one !== undefined && one !== null && one !== ''))

    return found === undefined ? [] : [[name, name === 'waits_for' && !Array.isArray(found) ? [found] : found] as const]
  })

  return { ...given, ...Object.fromEntries(right) }
}

const newLine = (value: unknown, known: readonly KnownQuest[]): NewQuestLine | string => {
  const whole = (typeof value === 'string' ? inParts(value) : (namedRight(value) ?? {})) as Record<string, unknown>
  const isUntitled = (whole.title ?? whole.quest ?? whole.name) === undefined && typeof whole.description === 'string'
  const named = isUntitled ? { ...whole, ...inParts(whole.description as string) } : whole
  const titled = named.title ?? named.quest ?? named.name
  const given = typeof titled === 'string' && named.priority === undefined ? { ...named, ...withPriority(titled) } : named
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

// The card for changes to a quest that is there.
const changeOf = (given: Record<string, unknown>, quest: KnownQuest, known: readonly KnownQuest[], around: Around): Wish => {
  if (quest.state === 'done') return wrong(`${quest.title} is finished, so it stays as it is.`)
  const title = said(given.title, LONGEST.title)
  if (title?.includes('\n') === true) return wrong('A title is one line.')
  const description = said(given.description, LONGEST.description)
  const criteria = linesIn(given.done_when)
  const named = said(given.priority, LONGEST.title)?.toLowerCase() ?? null
  const to = PRIORITY_ORDER.find(one => one === named)
  if (named !== null && to === undefined) return wrong(`The priority is one of ${PRIORITY_ORDER.join(', ')}.`)
  const when = said(given.due, LONGEST.title)
  const due = when === null ? null : dayOf(when, around.today)
  if (when !== null && due === null) return wrong('Give the day it is due as YYYY-MM-DD.')
  const off = due === null ? null : wrongWeekday(around.asked, due, around.today)
  if (off !== null) return wrong(off)
  const waits = Array.isArray(given.waits_for) && given.waits_for.length > 0 ? allOf(given.waits_for, known) : []
  if (typeof waits === 'string') return wrong(waits)
  if (waits.length > 0 && quest.state === 'current') return wrong(`${quest.title} is running, so it can't wait for another. Offer to put it back first.`)
  const finished = waits.find(one => one.state === 'done')
  if (finished !== undefined) return wrong(`${finished.title} is finished already, so there is nothing to wait for.`)
  if (waits.some(one => one.id === quest.id || around.wouldLoop(quest.id, one.id))) return wrong('Then these quests would wait for each other. Tell the person.')
  const change = onlyAsked(around.asked, { ...(title === null || title === quest.title ? {} : { title }), ...(description === null ? {} : { description }), ...(criteria.length === 0 ? {} : { criteria }), ...(to === undefined ? {} : { priority: to }), ...(due === null ? {} : { due }), ...(waits.length === 0 ? {} : { waitsFor: waits.map(one => one.id) }) }, quest.priority)
  const parts = Object.keys(change)
  if (parts.length === 0) return wrong('Say what changes: title, description, done_when, priority, due or waits_for.')
  if (change.priority !== undefined && parts.length === 1) return { kind: 'act', action: { kind: 'priority', questId: quest.id, to: change.priority } }

  return { kind: 'act', action: { kind: 'edit', questId: quest.id, ...change } }
}

const sizeOf = (value: unknown): number | null => {
  const points = Number(value)
  if (value === undefined || value === null || !Number.isFinite(points) || points <= 0) return null

  return [...EFFORT_POINTS].sort((a, b) => Math.abs(a - points) - Math.abs(b - points) || a - b)[0] ?? null
}

// Steps in an order where each comes after what it waits for, or null when
// some wait for each other.
const inOrder = (steps: readonly PlanStep[]): PlanStep[] | null => {
  const placed: number[] = []
  while (placed.length < steps.length) {
    const next = steps.findIndex((step, i) => !placed.includes(i) && step.waitsFor.every(at => placed.includes(at)))
    if (next === -1) return null
    placed.push(next)
  }

  return placed.map(at => ({ ...(steps[at] as PlanStep), waitsFor: (steps[at] as PlanStep).waitsFor.map(one => placed.indexOf(one)).sort((a, b) => a - b) }))
}

// More steps for the plan that waits, at its end. Anywhere else, the one who
// planned it has to say where.
const intoPlan = (plan: PlanAction, quests: NewQuestLine[], asked: string): Wish => {
  const titles = new Set(plan.steps.map(step => step.title.toLowerCase()))
  const isElsewhere = /\b(?:first|second|third|before|between|after|instead|replace|swap|merge|remove|drop|without)\b|\bsteps? \d/i.test(asked)
  if (isElsewhere || plan.steps.length + quests.length > LONGEST.steps || quests.some(quest => titles.has(quest.title.toLowerCase()))) return wrong('The plan still waits on its card. Call make_plan again with every step, this one in its place.')
  const waited = new Set(plan.steps.flatMap(step => step.waitsFor))
  // Last means after all that nothing else waits for.
  const ends = /\b(?:last|final|finally|end)\b/i.test(asked) ? plan.steps.flatMap((_, i) => (waited.has(i) ? [] : [i])) : []

  return { kind: 'act', action: { ...plan, steps: [...plan.steps, ...quests.map(quest => ({ ...quest, points: null, waitsFor: ends, after: [] }))] } }
}

const planOf = (given: Record<string, unknown>, known: readonly KnownQuest[], around: Around): Wish => {
  const goal = said(given.goal ?? given.title, LONGEST.title)
  if (goal === null || goal.includes('\n')) return wrong('Give the goal as a short title.')
  const all: unknown[] = Array.isArray(given.steps) ? given.steps.map(namedRight) : []
  const saga = around.sagas.find(one => one.title.toLowerCase() === goal.toLowerCase())
  if (all.length === 0 || all.length > LONGEST.steps) return wrong(`Give between 2 and ${LONGEST.steps} steps.`)
  // A step that is on the board already is left out: what waits for it waits
  // for that quest.
  const there = all.map(one => {
    const title = typeof one === 'string' ? inParts(one).title : ((one ?? {}) as Record<string, unknown>).title

    return known.find(quest => quest.state !== 'done' && quest.title.toLowerCase() === said(title, LONGEST.title)?.toLowerCase())
  })
  const kept = all.flatMap((_one, i) => (there[i] === undefined ? [i] : []))
  if (kept.length === 0) return wrong('All of these steps are on the board already.')
  const lines = kept.map(i => newLine(all[i], known))
  const bad = lines.find(one => typeof one === 'string')
  if (typeof bad === 'string') return wrong(bad)
  const quests = lines as NewQuestLine[]
  const places = quests.map((quest, i) => ({ id: String(i), title: quest.title }))
  if (new Set(quests.map(quest => quest.title.toLowerCase())).size < quests.length) return wrong('Two of these steps have the same title.')
  const steps: PlanStep[] = []
  for (const [i, quest] of quests.entries()) {
    const given = all[kept[i] ?? i]
    const { waits_for: waits, points } = (typeof given === 'object' && given !== null ? given : {}) as Record<string, unknown>
    const [waitsFor, after] = [new Set<number>(), new Set<string>()]
    for (const one of Array.isArray(waits) ? (waits as unknown[]) : []) {
      const number = /^(?:step )?\d+$/i.test(String(one)) ? Number(String(one).replace(/\D/g, '')) : null
      const onBoard = number === null ? undefined : there[number - 1]
      if (onBoard !== undefined) {
        if (onBoard.id !== saga?.id) after.add(onBoard.id)
        continue
      }
      const step = number !== null ? (places[kept.indexOf(number - 1)] ?? null) : questNamed(String(one), places)
      const place = step === null ? null : 'kind' in step ? (step.kind === 'one' ? step.quest : null) : step
      if (place !== null) {
        waitsFor.add(Number(place.id))
        continue
      }
      const other = number !== null ? `There is no step ${number}.` : oneOf(one, known)
      if (typeof other === 'string') return wrong(other)
      if (other.state !== 'done' && other.id !== saga?.id) after.add(other.id)
    }
    if (waitsFor.has(i)) return wrong(`Step ${i + 1} waits for itself. The steps count from 1.`)
    steps.push({ ...quest, points: sizeOf(points), waitsFor: [...waitsFor], after: [...after] })
  }
  const ordered = inOrder(steps)
  if (ordered === null) return wrong('Some of these steps wait for each other. The steps count from 1.')
  if (ordered.length === 1 && quests[0] !== undefined) return around.plan != null && speaksOfPlan(around.asked) ? intoPlan(around.plan, quests, around.asked) : { kind: 'act', action: { kind: 'add', ...quests[0] } }
  const title = saga === undefined ? goal : (around.sagas.find(one => one.id === saga.id)?.title ?? goal)

  return { kind: 'act', action: { kind: 'plan', title, goal: said(given.why, LONGEST.description), sagaId: saga?.id ?? null, steps: ordered } }
}

// A title is what [[links]] are made of, so it can't hold what they end with.
const noteTitle = (value: unknown, body: string): string => (said(value, 1_000) ?? body.split('\n').find(line => line.trim() !== '') ?? '').replace(/^#+\s+/, '').replace(/[[\]|#\r\n*`]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120).trim()
const noteOf = (value: unknown, notes: readonly NoteLine[]): NoteLine | string => {
  const words = said(value, LONGEST.title)
  if (words === null) return 'Name the note by its title.'
  const match = questNamed(words, notes)
  if (match.kind === 'one') return match.quest

  return match.kind === 'none' ? `There is no note called "${words}". Look with find, or call write_note for a new one.` : `"${words}" fits several notes: ${match.quests.slice(0, 6).map(note => note.title).join('; ')}. Use the whole title.`
}

const eventOf = (given: Record<string, unknown>, { asked, today, zone }: Around): Wish => {
  const title = said(given.title, LONGEST.title)
  if (title === null || title.includes('\n')) return wrong('Give the event a short title.')
  const first = dayOf(said(given.day, LONGEST.title) ?? '', today)
  if (first === null) return wrong('Give the day as YYYY-MM-DD.')
  const off = wrongWeekday(asked, first, today)
  if (off !== null) return wrong(off)
  const [from, until] = [said(given.start, LONGEST.title), said(given.end, LONGEST.title)]
  const [start, end] = [from === null ? null : timeOf(from), until === null ? null : timeOf(until)]
  if ((from !== null && start === null) || (until !== null && end === null)) return wrong('Give the time as HH:MM.')
  const last = dayOf(said(given.last_day, LONGEST.title) ?? '', today)
  const at = (moment: number): string => new Date(moment).toISOString().slice(0, 16)
  const begin = Date.parse(`${first}T${start ?? '00:00'}:00Z`)
  const ending = end === null ? begin + 3_600_000 : Date.parse(`${last !== null && last > first ? last : first}T${end}:00Z`)
  const when: CalendarWhen = start === null
    ? { kind: 'allDay', startDay: first, endDay: last !== null && last > first ? last : first }
    // An end before its start is on the next day.
    : { kind: 'timed', start: `${first}T${start}`, end: at(ending <= begin ? ending + 86_400_000 : ending), zone }

  return { kind: 'act', action: { kind: 'event', event: { title, when, place: said(given.place, LONGEST.title), notes: said(given.notes, LONGEST.event) } } }
}

export const wishOf = ({ function: { name, arguments: given } }: ToolCall, known: readonly KnownQuest[], more: Partial<Around> = {}): Wish => {
  const around: Around = { ...NOWHERE, ...more }
  const { planned, notes } = around
  // gpt-oss reads with a tool called open, whatever this one is called.
  if (name === 'read_file' || name === 'open_file' || name === 'open' || name === 'show_to_person') {
    const path = pathOf(given.path)
    if (path === null) return wrong('Give the path of the file.')

    const from = Math.round(Number(given.from_line ?? given.line_start))

    return name === 'show_to_person' ? { kind: 'open', path } : { kind: 'look', look: { kind: 'file', path, from: Number.isFinite(from) && from > 1 ? from : 1 } }
  }
  if (name === 'list_files') return { kind: 'look', look: { kind: 'folder', path: pathOf(given.folder)?.replace(/^\.$/, '') ?? '' } }
  if (name === 'recent_commits') return { kind: 'look', look: { kind: 'commits' } }
  if (name === 'find') {
    const words = said(given.text ?? given.query, LONGEST.search)
    if (words === null) return wrong('Give a few words to look for.')
    const place = PLACES[nameIn(given.in) as keyof typeof PLACES] as PartKind | undefined

    return { kind: 'look', look: { kind: 'find', text: words.replace(/\s+/g, ' '), in: place === undefined ? null : [place] } }
  }
  if (name === 'read_note') {
    if (said(given.note ?? given.title, LONGEST.title) === null) return { kind: 'look', look: { kind: 'note', noteId: null } }
    const note = noteOf(given.note ?? given.title, notes)

    return typeof note === 'string' ? wrong(note) : { kind: 'look', look: { kind: 'note', noteId: note.id } }
  }
  if (name === 'write_note') {
    const body = said(given.text ?? given.body ?? given.content, LONGEST.note)
    if (body === null) return wrong('Give the text of the note.')
    const title = noteTitle(given.title, body)
    if (title === '') return wrong('Give the note a title.')
    const same = notes.find(note => note.title.toLowerCase() === title.toLowerCase())
    if (same !== undefined) return wrong(`There is a note called "${same.title}" already. Call add_to_note to add to it, or use another title.`)
    const folder = said(given.folder, 60)

    return { kind: 'act', action: { kind: 'note', title, body, folder: folder === null || NOTE_FOLDER_BAD.test(folder) || folder.includes('\n') ? INBOX : folder } }
  }
  if (name === 'add_to_note') {
    const note = noteOf(given.note ?? given.title, notes)
    const more = said(given.text ?? given.content, LONGEST.more)
    if (typeof note === 'string') return wrong(note)

    return more === null ? wrong('Give the text to add.') : { kind: 'act', action: { kind: 'noteAdd', noteId: note.id, title: note.title, text: more } }
  }
  if (name === 'make_plan') return planOf(given, known, around)
  if (name === 'add_event') return eventOf(given, around)
  if (name === 'ask_person') {
    const question = said(given.question, LONGEST.order)
    const choices = [...new Set((Array.isArray(given.choices) ? (given.choices as unknown[]) : []).flatMap(one => said(one, LONGEST.choice)?.replace(/\s+/g, ' ') ?? []))]

    return question === null || choices.length < 2 || choices.length > 4 ? wrong(`Give one question and two to four answers of up to ${LONGEST.choice} characters.`) : { kind: 'choices', question, choices }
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
    if (isStart && !mayStart(around.asked)) return wrong('They did not ask to start anything, so there is no button either. For a priority, a due day or what waits for what, call edit_quest. Otherwise answer in words: which quest and why. They can say "start it" next.')
    const found = allOf(given.quests, known)
    if (typeof found === 'string') return wrong(found)
    const off = found.filter(quest => quest.state !== (isStart ? 'queued' : 'current'))
    if (!isStart && off.length > 0 && off.every(quest => quest.state === 'queued')) return wrong(`${off.map(quest => quest.title).join('; ')}: in the backlog already, and not running. If it has to wait until another quest is done, call edit_quest with waits_for. If not, say how it stands.`)
    if (off.length > 0) return wrong(`${off.map(quest => quest.title).join('; ')} ${isStart ? "can't be started: not in the backlog" : "can't be put back: not running"}. Leave it out, and tell the person.`)

    return { kind: 'act', action: { kind: isStart ? 'start' : 'putBack', questIds: found.map(quest => quest.id) } }
  }
  if (name === 'add_quests' || name === 'add_quest') {
    if (wantsHelper(around.asked) && !/\bquests?\b/i.test(around.asked)) return wrong('They want a helper to do it, not a quest about it. Call send_helper with a complete order.')
    const all: unknown[] = Array.isArray(given.quests) ? given.quests : [given]
    if (all.length === 0 || all.length > LONGEST.quests) return wrong(`Give between 1 and ${LONGEST.quests} quests.`)
    const made = all.map(one => newLine(one, known))
    const bad = made.find(one => typeof one === 'string')
    if (typeof bad === 'string') return wrong(bad)
    const quests = made as NewQuestLine[]
    if (around.plan != null && speaksOfPlan(around.asked)) return intoPlan(around.plan, quests, around.asked)
    if (new Set(quests.map(quest => quest.title.toLowerCase())).size < quests.length) return wrong('Two of these have the same title.')
    const near = quests.map(quest => [quest, nearlyOne(quest.title, known)] as const).find(([, one]) => one !== undefined)
    if (near?.[1] !== undefined) return wrong(`"${near[1].title}" is on the board already. To change it, such as its priority, call edit_quest with that title. If it is another quest, give it a title that says how it differs.`)

    return { kind: 'act', action: quests.length === 1 && quests[0] !== undefined ? { kind: 'add', ...quests[0] } : { kind: 'addMany', quests } }
  }
  if (name === 'edit_quest') {
    const onCard = questNamed(said(given.quest, LONGEST.title) ?? '', planned.map(({ title }) => ({ id: title, title })))
    const quest: KnownQuest | string = onCard.kind === 'one' ? { ...onCard.quest, state: 'queued' } : oneOf(given.quest, known)
    if (typeof quest === 'string') return wrong(quest)
    const wish = changeOf(given, quest, known, around)
    if (onCard.kind !== 'one' || wish.kind !== 'act') return wish
    // It is only on a card yet, so the whole card comes again.
    const change = wish.action.kind === 'priority' ? { priority: wish.action.to } : wish.action.kind === 'edit' ? wish.action : {}
    const { title, description, criteria, priority: to } = change as Partial<NewQuestLine>
    const made = { ...(title === undefined ? {} : { title }), ...(description === undefined ? {} : { description }), ...(criteria === undefined ? {} : { criteria }), ...(to === undefined ? {} : { priority: to }) }

    return Object.keys(made).length === 0 ? wrong('It is only on a card yet. Once it is on the board it can have a day and wait for others.') : { kind: 'act', action: { kind: 'addMany', quests: planned.map(one => (one.title === quest.id ? { ...one, ...made } : one)) } }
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
    if (isTheirs(order)) return wrong('No helper merges, commits, pushes or deletes here. Tell the person it is theirs to do, and that Branches has the button.')

    return { kind: 'act', action: { kind: 'send', helper, order } }
  }

  return wrong(`There is no tool called ${name}.`)
}
