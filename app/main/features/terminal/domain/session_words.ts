// Words sent to a session as if they were typed: pasted whole, so a line break
// in them doesn't send the first half.

const PASTE = { start: '\x1b[200~', end: '\x1b[201~' } as const
// Everything a terminal reads as an order rather than a letter, except the
// line break and the tab.
// eslint-disable-next-line no-control-regex
const ORDERS = /[\x00-\x08\x0b-\x1f\x7f-\x9f]/g
// Colours, moves and titles in what a program draws.
// eslint-disable-next-line no-control-regex
const DRAWING = /\x1b(?:\[[0-?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)|[@-Z\\-_])/g
const SEEN_CHARS = 12

export const INTERRUPT = '\x1b'
export const SEND = '\r'

export const wordsOf = (text: string): string => text.replaceAll('\r\n', '\n').replaceAll('\r', '\n').replace(ORDERS, '').trim()
export const pasted = (words: string): string => `${PASTE.start}${words}${PASTE.end}`

const bare = (text: string): string => text.replace(DRAWING, '').replace(ORDERS, '').replace(/\s+/g, '')

// A list with one answer picked: Enter would give that answer, even when the
// words are among those drawn. Words in the box may begin with a number too,
// but then nothing numbered comes after them. A version, as in gpt-5.2, is no
// number of an answer.
const isChoice = (seen: string, words: string): boolean =>
  [...seen.matchAll(/[❯›](?=\d+\.)/g)].some(({ index }) => {
    const rest = seen.slice(index + 1)

    return !(/^\d+\./.test(words) && rest.startsWith(words)) || /\d\.(?!\d)/.test(rest.slice(words.length))
  })

// Whether the program drew the words after they were pasted. A session that
// asks a question has no box to draw them in, and there Enter would answer the
// question instead of sending them. A long paste is drawn as a note of its size.
export const isTaken = (drawn: string, words: string): boolean => {
  const seen = bare(drawn)
  if (isChoice(seen, bare(words))) return false
  const start = bare(words).slice(0, SEEN_CHARS)

  return start !== '' && (seen.includes(start) || /\[Pasted(?:text|Content)/i.test(seen))
}
