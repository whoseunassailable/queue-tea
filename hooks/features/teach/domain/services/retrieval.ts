import { PICK_ASK, PICK_REPLY, RETRIEVAL, SMALL_WORDS } from '../constants/retrieval'
import type { Hash, Lesson, Profile } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import { parseRecord } from './parse'
import { utf8 } from './sha256'
import { taughtText } from './workflow'

// A profile's lesson, and the task families it was proven on.
export type Shelved = { lesson: Lesson; tags: readonly string[] }
export type Cue = { realm: string; role: string; text: string; tags?: readonly string[] }
export type Picked = {
  id: string
  hash: Hash
  text: string
  // The evidence it was learned from.
  sources: string[]
  // 'every-task' when the profile doesn't pick, 'tag' for one the task names, 'fits' when the
  // model named it, 'unsure' when the model's answer couldn't be read.
  why: 'every-task' | 'tag' | 'fits' | 'unsure'
  tags: string[]
}
export type Left = { id: string; hash: Hash; reason: 'other-role' | 'not-in-use' | 'no-match' | 'no-room' } | { id: string; hash: Hash; reason: 'replaced'; by: string }
export type LessonsFor = { picked: Picked[]; left: Left[] }
// Puts one question to the profile's own model. null is an answer that was cut off or empty.
export type Asker = (question: string) => Promise<string | null>

const stem = (word: string): string => word.replace(/ies$/, 'y').replace(/(ss|sh|ch|x)es$/, '$1').replace(/([^s])s$/, '$1')
const wordsOf = (text: string): Set<string> =>
  new Set((text.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []).filter(word => !SMALL_WORDS.has(word)).map(stem))
const shared = (a: ReadonlySet<string>, b: ReadonlySet<string>): string[] => [...a].filter(word => b.has(word)).sort()
const isSameMoment = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean => {
  const both = shared(a, b).length

  return both > 0 && both / (a.size + b.size - both) >= RETRIEVAL.sameMoment
}

// What the model is shown: when each lesson is for, never what it says.
const pickQuestion = (task: string, lessons: readonly Lesson[]): string =>
  [
    PICK_ASK,
    '',
    'Lessons:',
    ...lessons.map(({ trigger, counterexample }, at) => `${at + 1}. For: ${trigger} Not for: ${counterexample}`),
    '',
    '<task>',
    task,
    '</task>',
    '',
    PICK_REPLY,
  ].join('\n')

// Which lessons an answer names, by place and in its own order. null when it
// isn't a plain list of their numbers.
const readPick = (answer: string | null, count: number): number[] | null => {
  const said = (answer ?? '').toLowerCase().replaceAll('*', '').trim().replace(/\.$/, '')
  if (said === 'none' || said === '0') return []
  if (!/^(lessons?\s+)?\d+((\s*,\s*|\s+and\s+|\s+)\d+)*$/.test(said)) return null
  const places = [...new Set(said.match(/\d+/g)!.map(n => Number(n) - 1))]

  return places.every(at => at >= 0 && at < count) ? places : null
}

// The lessons one task is given. A profile that picks puts one short question
// to its own model, so a task in other words than the lesson's still finds it.
// Only lessons in use for this realm and role are ever given or offered,
// whatever the mode or the answer; shelf is in order of approval.
export const lessonsFor = async (mode: Profile['retrieval'], cue: Cue, shelf: readonly Shelved[], ask: Asker): Promise<Result<LessonsFor>> => {
  const left: Left[] = []
  const usable: Shelved[] = []
  for (const { lesson, tags } of shelf) {
    const read = parseRecord(lesson, cue.realm, 'lesson')
    if (!read.ok) return fail(read.error)
    const { id, hash, role, state } = read.value
    if (role !== cue.role) left.push({ id, hash, reason: 'other-role' })
    else if (state !== 'eligible') left.push({ id, hash, reason: 'not-in-use' })
    else usable.push({ lesson: read.value, tags })
  }
  const pick = (lesson: Lesson, why: Picked['why'], tags: string[] = []): Picked => ({ id: lesson.id, hash: lesson.hash, text: taughtText(lesson), sources: [...lesson.sources], why, tags })
  if (mode === 'none') return { ok: true, value: { picked: usable.map(s => pick(s.lesson, 'every-task')), left } }

  const moments = usable.map(({ lesson, tags }) => ({ lesson, named: tags.filter(tag => cue.tags?.includes(tag) === true), words: wordsOf(lesson.trigger) }))
  // Before anything is asked, so a lesson that is out of date is never offered.
  const current = moments.filter(({ lesson, words }, at) => {
    const newer = moments.slice(at + 1).findLast(later => later.lesson.form === lesson.form && isSameMoment(words, later.words))
    if (newer !== undefined) left.push({ id: lesson.id, hash: lesson.hash, reason: 'replaced', by: newer.lesson.id })

    return newer === undefined
  })
  const tagged = current.filter(({ named }) => named.length > 0).sort((a, b) => b.named.length - a.named.length)
  const offered = current.filter(({ named }) => named.length === 0).map(({ lesson }) => lesson)
  const places = offered.length === 0 ? [] : readPick(await ask(pickQuestion(cue.text, offered)), offered.length)
  offered.forEach(({ id, hash }, at) => {
    if (places?.includes(at) === false) left.push({ id, hash, reason: 'no-match' })
  })
  const fitting = [
    ...tagged.map(({ lesson, named }) => pick(lesson, 'tag', named)),
    // An answer nobody can read gives them all: a lesson too many costs some words, a missing one the answer.
    ...(places === null ? offered.map(lesson => pick(lesson, 'unsure')) : places.map(at => pick(offered[at]!, 'fits'))),
  ]
  const picked: Picked[] = []
  let bytes = 0
  for (const one of fitting) {
    const size = utf8(one.text).length
    if (picked.length === RETRIEVAL.maxLessons || bytes + size > RETRIEVAL.maxBytes) {
      left.push({ id: one.id, hash: one.hash, reason: 'no-room' })
      continue
    }
    bytes += size
    picked.push(one)
  }

  return { ok: true, value: { picked, left } }
}
