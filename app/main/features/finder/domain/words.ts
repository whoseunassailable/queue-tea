// The words of a text or a question, in the one form they are looked up by.

// Words every sentence has: they say nothing about what it is about.
const COMMON = new Set(
  ('a an and are as at be been but by can could did do does for from had has have he her him his how i if in into is it its just may me my no not of on or our out she should so some than that the their them then there these they this those to too up us was we were what when where which who whose why will with would you your' +
    ' about again all also am any because before being both each get got im ive lets let like more most much ok okay one only other over own please pls same something such thing things very want wanna well yes yeah').split(' '),
)

const stemmed = (word: string): string => {
  if (word.length < 4) return word
  let stem = word
  if (/ies$/.test(stem) && stem.length > 4) stem = `${stem.slice(0, -3)}y`
  else if (/(?:x|ch|sh|ss|z)es$/.test(stem)) stem = stem.slice(0, -2)
  else if (/[^siu]s$/.test(stem)) stem = stem.slice(0, -1)
  const bare = stem.replace(/(?:ing|(?<!e)ed)$/, '')
  if (bare !== stem && bare.length > 2 && /[aeiouy]/.test(bare)) stem = bare.replace(/([bdfgkmnprt])\1$/, '$1')

  return stem.length > 4 ? stem.replace(/e$/, '') : stem
}
// The same few thousand words come again and again.
const known = new Map<string, string>()
const KNOWN_MOST = 60_000
export const stemOf = (word: string): string => {
  const before = known.get(word)
  if (before !== undefined) return before
  const stem = stemmed(word)
  if (known.size < KNOWN_MOST) known.set(word, stem)

  return stem
}

const RUN = /[\p{L}\p{N}_]+/gu
const PIECE = /\p{Lu}+(?!\p{Ll})|\p{Lu}?[\p{Ll}\p{Lo}\p{Lm}]+|\p{N}+/gu
const isPlain = (run: string): boolean => /^(?:[a-z]+|[A-Z][a-z]+|[A-Z]+|\d+)$/.test(run)

// readFile gives read, file and readfile, so each way of writing it finds it.
export const wordsIn = (text: string): string[] => {
  const found: string[] = []
  const take = (word: string) => {
    if (word.length > 1 && word.length < 60 && !COMMON.has(word)) found.push(stemOf(word))
  }
  const spelled = /[^\x00-\x7f]/.test(text) ? text.normalize('NFKD').replace(/\p{M}+/gu, '').normalize('NFC') : text
  for (const [run] of spelled.matchAll(RUN)) {
    if (isPlain(run)) {
      take(run.toLowerCase())
      continue
    }
    const whole = run.replaceAll('_', '')
    if (/^\d+$/.test(whole)) {
      take(whole)
      continue
    }
    const pieces = whole === '' ? [] : [...run.matchAll(PIECE)].map(([piece]) => piece.toLowerCase())
    if (pieces.length !== 1) take(whole.toLowerCase())
    pieces.forEach(take)
  }

  return found
}

// One letter wrong, left out, put in or swapped with its neighbor; two in a
// long word. The first letter is nearly always right.
export const isNear = (typed: string, meant: string): boolean => {
  const most = typed.length >= 9 ? 2 : 1
  if (typed.length < 4 || typed[0] !== meant[0] || Math.abs(typed.length - meant.length) > most) return false
  let [older, old]: [number[], number[]] = [[], Array.from({ length: meant.length + 1 }, (_, i) => i)]
  for (let i = 1; i <= typed.length; i += 1) {
    const row = [i]
    for (let j = 1; j <= meant.length; j += 1) {
      const isSame = typed[i - 1] === meant[j - 1]
      let least = Math.min((old[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, (old[j - 1] ?? 0) + (isSame ? 0 : 1))
      if (i > 1 && j > 1 && typed[i - 1] === meant[j - 2] && typed[i - 2] === meant[j - 1]) least = Math.min(least, (older[j - 2] ?? 0) + 1)
      row.push(least)
    }
    if (Math.min(...row) > most) return false
    ;[older, old] = [old, row]
  }

  return (old[meant.length] ?? most + 1) <= most
}

// People ask for a thing in other words than it was written in: "faster" for a
// note about opening slowly.
const ALIKE = [
  'fast faster quick quicker speed slow slower slowly performance lag', 'delete remove drop dropped discard throw clear trash prune trim', 'keep kept retain store save',
  'limit maximum cap most', 'error fail failure crash bug problem broken', 'start open launch boot begin', 'stop end quit close cancel', 'picture image drawing diagram icon',
  'money price cost pay free charge sell', 'show display draw render', 'change edit update modify', 'search find look', 'password secret credential token', 'login signin account',
  'day date due deadline', 'chat message conversation talk', 'meeting call appointment event', 'send share export', 'hide fold collapse', 'big large huge size', 'small smaller shrink compact',
  'dark night theme color', 'undo revert back', 'sound audio voice', 'remind reminder notify notification', 'person people user', 'rename title name',
].map(group => group.split(' ').map(stemOf))
const alike = new Map<string, ReadonlySet<string>>()
for (const group of ALIKE) for (const word of group) alike.set(word, new Set([...(alike.get(word) ?? []), ...group.filter(one => one !== word)]))
const NONE: ReadonlySet<string> = new Set()
export const alikeOf = (word: string): ReadonlySet<string> => alike.get(word) ?? NONE
