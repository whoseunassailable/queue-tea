import { alikeOf, isNear, wordsIn } from './words'

// One index over everything a realm holds, kept in memory. For each word it
// has the parts that hold it, so a question costs as much as its words are
// common and not as much as the realm is big. Ranked with BM25: a rare word
// counts for more, and the tenth time a word comes for little.

export const PART_KINDS = ['quest', 'note', 'event', 'file', 'commit', 'talk'] as const
export type PartKind = (typeof PART_KINDS)[number]
// ref names the thing: a quest's id, a file's path. A long one comes in parts,
// each with the line it begins at. hint is words for finding it that aren't in
// it, and weight how likely it is what someone means.
export type Part = { kind: PartKind; ref: string; title: string; text: string; line: number; hint?: string; weight?: number }
// held is how much of the question it holds, from 0 to 1.
export type Found = Part & { score: number; held: number }
export type FindOptions = { kinds?: readonly PartKind[]; most?: number; before?: string; not?: ReadonlySet<string> }

const FIELD = { title: 3, text: 1, hint: 0.5 } as const
const BM25 = { k: 1.2, b: 0.4 } as const
// A word from the beginning of a longer one, one that was typed wrong, another
// word for the same, and one from what was said before.
const WORTH = { start: 0.4, near: 0.6, alike: 0.35, before: 0.35, leaning: 0.8 } as const
// A question of so few words is a follow-up: it is about what came before.
const FOLLOW_UP_WORDS = 2
const STARTS = 12
const QUESTION_WORDS = 24

type Places = { slots: number[]; counts: number[] }
type Source = { stamp: string; slots: number[] }

export const searchIndex = () => {
  let parts: (Part | null)[] = []
  let lengths: number[] = []
  let words = new Map<string, Places>()
  const sources = new Map<string, Source>()
  let live = 0
  let total = 0

  const add = (part: Part): number => {
    const slot = parts.length
    const counts = new Map<string, number>()
    let length = 0
    for (const field of ['title', 'text', 'hint'] as const) {
      const text = part[field]
      if (text !== undefined) for (const word of wordsIn(text)) counts.set(word, (counts.get(word) ?? 0) + FIELD[field])
    }
    for (const [word, count] of counts) {
      length += count
      const places = words.get(word)
      if (places === undefined) words.set(word, { slots: [slot], counts: [count] })
      else {
        places.slots.push(slot)
        places.counts.push(count)
      }
    }
    parts.push(part)
    lengths.push(length)
    live += 1
    total += length

    return slot
  }

  const drop = (source: Source): void => {
    for (const slot of source.slots) {
      parts[slot] = null
      live -= 1
      total -= lengths[slot] ?? 0
    }
  }

  // What was dropped leaves holes. Once most of it is holes, it is packed.
  const pack = (): void => {
    if (parts.length < live * 2 + 64) return
    const moved = new Map<number, number>()
    const [oldParts, oldLengths, oldWords] = [parts, lengths, words]
    ;[parts, lengths, words] = [[], [], new Map()]
    oldParts.forEach((part, slot) => {
      if (part === null) return
      moved.set(slot, parts.length)
      parts.push(part)
      lengths.push(oldLengths[slot] ?? 0)
    })
    for (const [word, old] of oldWords) {
      const places: Places = { slots: [], counts: [] }
      old.slots.forEach((slot, i) => {
        const to = moved.get(slot)
        if (to === undefined) return
        places.slots.push(to)
        places.counts.push(old.counts[i] ?? 0)
      })
      if (places.slots.length > 0) words.set(word, places)
    }
    for (const source of sources.values()) source.slots = source.slots.map(slot => moved.get(slot) ?? 0)
  }

  const has = (source: string, stamp: string): boolean => sources.get(source)?.stamp === stamp

  const put = (source: string, stamp: string, made: readonly Part[]): boolean => {
    const before = sources.get(source)
    if (before?.stamp === stamp) return false
    if (before !== undefined) drop(before)
    sources.set(source, { stamp, slots: made.map(add) })
    pack()

    return true
  }

  // Of the sources whose name begins so, only these are still there.
  const keepOnly = (prefix: string, kept: ReadonlySet<string>): void => {
    for (const [name, source] of sources) {
      if (!name.startsWith(prefix) || kept.has(name)) continue
      drop(source)
      sources.delete(name)
    }
    pack()
  }

  const rarity = (places: Places): number => Math.log(1 + (live - Math.min(live, places.slots.length) + 0.5) / (places.slots.length + 0.5))

  // The words in the index that a word of the question stands for.
  const meant = (word: string): { places: Places; worth: number }[] => {
    const own = words.get(word)
    const found = [...(own === undefined ? [] : [{ places: own, worth: 1 }]), ...[...alikeOf(word)].flatMap(other => { const places = words.get(other); return places === undefined ? [] : [{ places, worth: WORTH.alike }] })]
    if (own !== undefined && own.slots.length > 2) return found
    const [starts, near]: [[string, Places][], Places[]] = [[], []]
    for (const [other, places] of words) {
      if (other === word) continue
      if (word.length > 3 && other.startsWith(word)) starts.push([other, places])
      else if (word.length > 3 && !/\d/.test(word) && isNear(word, other)) near.push(places)
    }

    return [
      ...found,
      ...starts.sort(([a], [b]) => a.length - b.length).slice(0, STARTS).map(([, places]) => ({ places, worth: WORTH.start })),
      // Of several it could be, the one that is used the most.
      ...near.sort((a, b) => b.slots.length - a.slots.length).slice(0, 2).map(places => ({ places, worth: WORTH.near })),
    ]
  }

  const find = (question: string, { kinds, most = 20, before = '', not }: FindOptions = {}): Found[] => {
    const asked = new Map<string, number>()
    for (const word of wordsIn(question).slice(0, QUESTION_WORDS)) asked.set(word, 1)
    if (asked.size === 0) return []
    const isFollowUp = asked.size <= FOLLOW_UP_WORDS
    const counted = isFollowUp ? WORTH.leaning : 1
    for (const word of wordsIn(before).slice(0, QUESTION_WORDS)) if (!asked.has(word)) asked.set(word, isFollowUp ? WORTH.leaning : WORTH.before)
    const scores = new Map<number, { score: number; held: number }>()
    const middle = live === 0 ? 1 : total / live
    const unseen = Math.log(1 + live)
    let whole = 0
    for (const [word, share] of asked) {
      // A part counts once for each word of the question, by its best match.
      const best = new Map<number, { score: number; held: number }>()
      let rare = 0
      for (const { places, worth } of meant(word)) {
        const weight = rarity(places)
        // Another word for it says less of what the question is about.
        rare = Math.max(rare, worth === WORTH.alike ? weight * worth : weight)
        places.slots.forEach((slot, i) => {
          const part = parts[slot]
          if (part === null || part === undefined || (kinds !== undefined && !kinds.includes(part.kind)) || not?.has(part.ref) === true) return
          const count = places.counts[i] ?? 0
          const score = weight * worth * ((count * (BM25.k + 1)) / (count + BM25.k * (1 - BM25.b + (BM25.b * (lengths[slot] ?? 0)) / middle)))
          const had = best.get(slot)
          if (had === undefined || score > had.score) best.set(slot, { score, held: weight * worth })
        })
      }
      if (share >= counted) whole += rare === 0 ? unseen : rare
      for (const [slot, { score, held }] of best) {
        const had = scores.get(slot) ?? { score: 0, held: 0 }
        scores.set(slot, { score: had.score + score * share, held: had.held + (share >= counted ? held : 0) })
      }
    }
    const ranked = [...scores].map(([slot, { score, held }]) => {
      const part = parts[slot] as Part
      const share = Math.min(1, held / whole)

      return { ...part, score: score * (0.5 + 0.5 * share) * (part.weight ?? 1), held: share }
    }).sort((a, b) => b.score - a.score)
    // Of one thing only its best part.
    const seen = new Set<string>()

    return ranked.filter(({ kind, ref }) => !seen.has(`${kind} ${ref}`) && seen.add(`${kind} ${ref}`)).slice(0, most)
  }

  return { put, has, keepOnly, find, size: () => live, room: () => parts.length }
}

export type SearchIndex = ReturnType<typeof searchIndex>
