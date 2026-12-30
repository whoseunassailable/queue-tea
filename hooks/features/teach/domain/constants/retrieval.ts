import type { Profile } from '../entities/records'

// How a profile gives a task its lessons. 'none' gives every task all of them;
// 'cues-1' gives it those whose cue it shares. A result holds for the mode it
// was measured with, so changing how cues-1 picks needs a new name.
export const RETRIEVAL_MODES: readonly Profile['retrieval'][] = ['none', 'cues-1']

export const RETRIEVAL = {
  // At most this much lesson text a task, in lessons and in UTF-8 bytes. 4 KiB is about 1,000 tokens.
  maxLessons: 3,
  maxBytes: 4_096,
  // How much of a lesson's cue the task must share: this many words, and this share of them.
  minWords: 2,
  minShare: 0.5,
  // Two cues this alike are for the same moment, so the newer lesson replaces the older.
  sameMoment: 0.8,
} as const

// Words that say nothing about what a task is.
export const SMALL_WORDS: ReadonlySet<string> = new Set(
  ('a an and any are as at be been but by can did do does for from had has have he her his how i if in into is it its me much my no nor not of on or our she so some such than that the their them then ' +
    'there these they this those to too up us was we were what when where which who why will with would you your').split(' '),
)
