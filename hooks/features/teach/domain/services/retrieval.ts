import { RETRIEVAL, SMALL_WORDS } from '../constants/retrieval'
import type { Hash, Lesson, Profile } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import { parseRecord } from './parse'
import { utf8 } from './sha256'

// A profile's lesson, and the task families it was proven on.
export type Shelved = { lesson: Lesson; tags: readonly string[] }
export type Cue = { realm: string; role: string; text: string; tags?: readonly string[] }
export type Picked = {
  id: string
  hash: Hash
  text: string
  // The evidence it was learned from.
  sources: string[]
  // Why it was picked: the words and tags it shares with the task. Both empty when nothing is picked by cue.
  words: string[]
  tags: string[]
}
export type Left = { id: string; hash: Hash; reason: 'other-role' | 'not-in-use' | 'no-match' | 'no-room' } | { id: string; hash: Hash; reason: 'replaced'; by: string }
export type LessonsFor = { picked: Picked[]; left: Left[] }

const stem = (word: string): string => word.replace(/ies$/, 'y').replace(/(ss|sh|ch|x)es$/, '$1').replace(/([^s])s$/, '$1')
const wordsOf = (text: string): Set<string> =>
  new Set((text.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []).filter(word => !SMALL_WORDS.has(word)).map(stem))
const shared = (a: ReadonlySet<string>, b: ReadonlySet<string>): string[] => [...a].filter(word => b.has(word)).sort()
const isSameMoment = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean => {
  const both = shared(a, b).length

  return both > 0 && both / (a.size + b.size - both) >= RETRIEVAL.sameMoment
}

// The lessons one task is given. It compares words and tags and asks no
// model, so the same task always gets the same lessons, with the reason. Only
// lessons in use for this realm and role are ever given, whatever the mode;
// shelf is in order of approval.
export const lessonsFor = (mode: Profile['retrieval'], cue: Cue, shelf: readonly Shelved[]): Result<LessonsFor> => {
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
  const pick = ({ id, hash, text, sources }: Lesson, words: string[], tags: string[]): Picked => ({ id, hash, text, sources: [...sources], words, tags })
  if (mode === 'none') return { ok: true, value: { picked: usable.map(s => pick(s.lesson, [], [])), left } }

  const asked = wordsOf(cue.text)
  const withCues = usable.map(({ lesson, tags }) => ({ lesson, tags, cues: wordsOf(lesson.trigger) }))
  // Before any matching, so a lesson that is out of date can't come back for a task only its old cue fits.
  const current = withCues.filter(({ lesson, cues }, at) => {
    const newer = withCues.slice(at + 1).findLast(later => isSameMoment(cues, later.cues))
    if (newer !== undefined) left.push({ id: lesson.id, hash: lesson.hash, reason: 'replaced', by: newer.lesson.id })

    return newer === undefined
  })
  const matches = current.flatMap(({ lesson, tags, cues }) => {
    const words = shared(cues, asked)
    const named = tags.filter(tag => cue.tags?.includes(tag) === true)
    const share = cues.size === 0 ? 0 : words.length / cues.size
    if (named.length > 0 || (words.length >= Math.min(RETRIEVAL.minWords, cues.size) && share >= RETRIEVAL.minShare)) return [{ lesson, words, named, share }]
    left.push({ id: lesson.id, hash: lesson.hash, reason: 'no-match' })

    return []
  })
  const picked: Picked[] = []
  let bytes = 0
  // sort is stable, so equal matches stay in order of approval.
  for (const { lesson, words, named } of matches.sort((a, b) => b.named.length - a.named.length || b.share - a.share)) {
    const size = utf8(lesson.text).length
    if (picked.length === RETRIEVAL.maxLessons || bytes + size > RETRIEVAL.maxBytes) {
      left.push({ id: lesson.id, hash: lesson.hash, reason: 'no-room' })
      continue
    }
    bytes += size
    picked.push(pick(lesson, words, named))
  }

  return { ok: true, value: { picked, left } }
}
