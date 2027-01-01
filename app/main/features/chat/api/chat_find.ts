import type { Note } from '../../../../shared/notes'
import type { NoteLine, QuestLine } from '../../../../shared/chat'
import type { CalendarEvent, CalendarWhen } from '../../../../shared/calendar'
import { dayKey } from '../../../../../hooks/shared/time/domain/services/time'
import type { Logger } from '../../../core/logger'
import type { CalendarApi } from '../../calendar/api/calendar_api'
import { finderApi } from '../../finder/api/finder_api'
import type { FinderRealm } from '../../finder/api/finder_api'
import type { Found, PartKind } from '../../finder/domain/search_index'
import type { NotesApi } from '../../notes/api/notes_api'
import type { Scope, TasksDeps } from '../../tasks/api/scope'
import type { ChatStore } from '../data/chat_store'
import { PERSONAS } from '../domain/chat_helpers'
import { dayLine } from '../domain/day_words'

export type FindDeps = TasksDeps & { log: Logger; store: ChatStore; notes: Pick<NotesApi, 'readNotes' | 'createNote' | 'saveNote'>; calendar: Pick<CalendarApi, 'readCalendar' | 'saveCalendarEvent'> }

export const FIND_LIMITS = {
  // For a mind that asks: how many, how much of the likeliest, and of the rest.
  most: 12, whole: 3, wholeChars: 1_800, restChars: 420,
  // Put under the person's words before a mind is asked: only what holds a fair
  // share of them.
  first: 6, firstHeld: 0.35, firstChars: 7_000,
  noteChars: 2_500, near: 5, nearHeld: 0.08, chips: 5, soonDays: 7, soon: 12,
} as const
const STATE = { queued: 'in the backlog', current: 'running', done: 'finished', removed: 'removed' } as const
const DAY = 86_400_000

const firstDayOf = (when: CalendarWhen): string => (when.kind === 'timed' ? when.start.slice(0, 10) : when.startDay)
const whenLine = (when: CalendarWhen, today: string): string => {
  const day = dayLine(firstDayOf(when), today)
  if (when.kind === 'timed') return `${day}, ${when.start.slice(11)} to ${when.end.slice(11)}`

  return when.endDay === when.startDay ? `${day}, all day` : `${day} to ${dayLine(when.endDay, today)}`
}

export type First = { text: string; files: string[]; notes: NoteLine[]; near: string[] }

// Everything in a realm, found by what it is about.
export const chatFind = (d: FindDeps) => {
  const todayIs = (): string => dayKey(d.now(), d.offsetMinutes())
  const notesOf = async (key: string): Promise<Note[]> => {
    const read = await d.notes.readNotes(key)
    if (!read.ok) throw new Error(read.error.message)

    return read.data.notes.filter(note => !note.isArchived)
  }
  const eventsOf = async (key: string): Promise<CalendarEvent[]> => {
    const read = await d.calendar.readCalendar(key)
    if (!read.ok) throw new Error(read.error.message)

    return read.data.events
  }
  const finder = finderApi({
    host: d.host, log: d.log, notes: notesOf,
    events: async key => (await eventsOf(key)).map(({ id, title, when, place, notes }) => ({ id, title, day: whenLine(when, todayIs()), place, notes })),
    talk: async key => (await d.store.read(key)).messages.filter(({ text }) => text !== '').map(({ id, from, at, text }) => ({ id, who: from === 'you' ? 'The person' : PERSONAS[from].name, day: dayKey(at, d.offsetMinutes()), text })),
  })
  const realmOf = (scope: Scope): FinderRealm => ({ key: scope.key, folder: scope.ctx.projectPath, tasks: scope.record.tasks })

  const headOf = (scope: Scope, { kind, ref, title, line, hint }: Found): string => {
    switch (kind) {
      case 'file': return `[file] ${ref}, from line ${line}`
      case 'note': return `[note] ${title}`
      case 'event': return `[calendar] ${title}`
      case 'commit': return `[commit] ${ref} ${title}`
      case 'talk': return `[said before] ${hint ?? ''}`
      case 'quest': return `[quest] ${title} (${STATE[scope.record.tasks.find(task => task.id === ref)?.state ?? 'removed']})`
    }
  }
  const cut = (text: string, most: number): string => (text.length > most ? `${text.slice(0, most).trimEnd()} …` : text.trimEnd())
  const told = (scope: Scope, found: readonly Found[], notes: readonly Note[] = []): string[] =>
    found.map((one, i) => {
      // A short note is given whole: the rest of it is often the answer.
      const whole = one.kind === 'note' && i < FIND_LIMITS.whole ? notes.find(note => note.id === one.ref && note.body.length <= FIND_LIMITS.noteChars)?.body : undefined

      return `${headOf(scope, one)}\n${cut(whole ?? one.text, i < FIND_LIMITS.whole ? FIND_LIMITS.noteChars : FIND_LIMITS.restChars)}`
    })

  const findFor = async (scope: Scope, text: string, kinds: PartKind[] | null): Promise<string> => {
    const found = await finder.find(realmOf(scope), text, { most: FIND_LIMITS.most, ...(kinds === null ? {} : { kinds }) })
    if (found.length === 0) return 'Nothing found. Try other words for it, such as the ones the code would use.'

    return told(scope, found, await notesOf(scope.key).catch(() => [])).join('\n\n')
  }

  // What stands under the person's words before a mind is asked. seen: the
  // messages it is shown anyway.
  const findFirst = async (scope: Scope, words: string, before: string, seen: ReadonlySet<string>, notes: readonly Note[], hasCode: boolean): Promise<First> => {
    const realm = realmOf(scope)
    const [all, named] = await Promise.all([
      finder.find(realm, words, { before, most: FIND_LIMITS.first, not: seen, ...(hasCode ? {} : { kinds: ['quest', 'note', 'event', 'talk'] as PartKind[] }) }),
      finder.find(realm, words, { before, most: FIND_LIMITS.near, kinds: ['quest', 'note'] }),
    ])
    const found = all.filter(one => one.held >= FIND_LIMITS.firstHeld)
    const kept: string[] = []
    let room: number = FIND_LIMITS.firstChars
    for (const one of told(scope, found, notes)) {
      if (one.length > room) break
      kept.push(one)
      room -= one.length
    }

    return { near: named.filter(one => one.held >= FIND_LIMITS.nearHeld).map(({ kind, title }) => `the ${kind} "${title}"`), text: kept.join('\n\n'), files: found.filter(one => one.kind === 'file').map(one => one.ref), notes: found.filter(one => one.kind === 'note').map(({ ref, title }) => ({ id: ref, title })) }
  }

  // The same for a person, as things to press, where no mind is there to talk.
  const findPlainly = async (scope: Scope, words: string): Promise<{ quests: QuestLine[]; files: string[]; notes: NoteLine[] }> => {
    const found = (await finder.find(realmOf(scope), words, { most: 30, kinds: ['quest', 'note', 'file'] })).filter(one => one.held >= FIND_LIMITS.firstHeld)
    const of = (kind: PartKind) => found.filter(one => one.kind === kind).slice(0, FIND_LIMITS.chips)

    return {
      quests: of('quest').flatMap(({ ref, title }): QuestLine[] => {
        const state = scope.record.tasks.find(task => task.id === ref)?.state

        return state === undefined || state === 'removed' ? [] : [{ id: ref, title, state: state === 'current' ? 'running' : state === 'done' ? 'done' : 'ready', note: null }]
      }),
      files: of('file').map(one => one.ref),
      notes: of('note').map(({ ref, title }) => ({ id: ref, title })),
    }
  }

  // What the next days hold: events, and quests with a day.
  const soonOf = async (scope: Scope): Promise<string[]> => {
    const today = todayIs()
    const last = new Date(Date.parse(`${today}T00:00:00Z`) + FIND_LIMITS.soonDays * DAY).toISOString().slice(0, 10)
    const events = await eventsOf(scope.key).catch(() => [])
    const all = [
      ...events.filter(({ when }) => firstDayOf(when) <= last && (when.kind === 'timed' ? when.end.slice(0, 10) : when.endDay) >= today).map(({ title, when }) => ({ day: firstDayOf(when), line: `${whenLine(when, today)}: ${title}` })),
      ...scope.record.tasks.flatMap(task => (task.due === undefined || task.due > last || (task.state !== 'queued' && task.state !== 'current') ? [] : [{ day: task.due, line: `${dayLine(task.due, today)}: the quest "${task.title}" ${task.due < today ? 'was due' : 'is due'}` }])),
    ]

    return all.sort((a, b) => a.day.localeCompare(b.day)).slice(0, FIND_LIMITS.soon).map(({ line }) => line)
  }

  return { findFor, findFirst, findPlainly, soonOf, notesOf, whenLine, warm: (scope: Scope) => finder.warm(realmOf(scope)) }
}

export type ChatFind = ReturnType<typeof chatFind>
