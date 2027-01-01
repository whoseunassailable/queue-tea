// Changes one part of a JSON text and leaves every other letter as it was: the
// spaces, the line breaks, and numbers that JavaScript would write otherwise.
// The text is known to be JSON; a byte order mark may stand before it.

export type Place = { start: number; end: number }
type Member = { key: string; value: Place }

export const parsed = (text: string): unknown => {
  try {
    return JSON.parse(text.startsWith('\uFEFF') ? text.slice(1) : text)
  } catch {
    return undefined
  }
}

const isSpace = (letter: string | undefined): boolean => letter === ' ' || letter === '\t' || letter === '\n' || letter === '\r'
const skipped = (text: string, from: number): number => {
  let at = from
  while (isSpace(text[at])) at += 1

  return at
}
const stringEnd = (text: string, start: number): number => {
  let at = start + 1
  while (at < text.length && text[at] !== '"') at += text[at] === '\\' ? 2 : 1

  return at + 1
}
const valueEnd = (text: string, start: number): number => {
  const first = text[start]
  if (first === '"') return stringEnd(text, start)
  let at = start
  if (first !== '{' && first !== '[') {
    while (at < text.length && !isSpace(text[at]) && !',]}'.includes(text[at]!)) at += 1

    return at
  }
  let depth = 0
  while (at < text.length) {
    const letter = text[at]
    if (letter === '"') {
      at = stringEnd(text, at)
      continue
    }
    if (letter === '{' || letter === '[') depth += 1
    if (letter === '}' || letter === ']') depth -= 1
    at += 1
    if (depth === 0) return at
  }

  return at
}

export const rootOf = (text: string): Place => {
  const start = skipped(text, text.startsWith('\uFEFF') ? 1 : 0)

  return { start, end: valueEnd(text, start) }
}
export const itemsOf = (text: string, list: Place): Place[] => {
  const found: Place[] = []
  let at = skipped(text, list.start + 1)
  while (at < list.end - 1) {
    const end = valueEnd(text, at)
    found.push({ start: at, end })
    at = skipped(text, end)
    if (text[at] === ',') at = skipped(text, at + 1)
  }

  return found
}
const membersOf = (text: string, object: Place): Member[] => {
  const found: Member[] = []
  let at = skipped(text, object.start + 1)
  while (at < object.end - 1) {
    const keyEnd = stringEnd(text, at)
    const key = JSON.parse(text.slice(at, keyEnd)) as string
    const start = skipped(text, skipped(text, keyEnd) + 1)
    const end = valueEnd(text, start)
    found.push({ key, value: { start, end } })
    at = skipped(text, end)
    if (text[at] === ',') at = skipped(text, at + 1)
  }

  return found
}
// Of two members with one name the last counts, as it does for JSON.parse.
export const memberOf = (text: string, object: Place, key: string): Place | null => membersOf(text, object).findLast(one => one.key === key)?.value ?? null

// How this text is laid out: what one level is indented by, or null for a text
// on one line.
type Style = { unit: string | null; eol: string }
const styleOf = (text: string): Style => {
  const first = /^\uFEFF?\s*[{[][ \t]*\r?\n([ \t]*)/.exec(text)

  return { unit: first === null ? (text.trimEnd().includes('\n') ? ' ' : null) : first[1] || ' ', eol: text.includes('\r\n') ? '\r\n' : '\n' }
}
const indentAt = (text: string, at: number): string => /^[ \t]*/.exec(text.slice(text.lastIndexOf('\n', at - 1) + 1).replace(/^\uFEFF/, ''))?.[0] ?? ''
const laidOut = (value: unknown, { unit, eol }: Style, indent: string): string => (unit === null ? JSON.stringify(value) : JSON.stringify(value, null, unit).replaceAll('\n', `${eol}${indent}`))
const put = (text: string, { start, end }: Place, words: string): string => text.slice(0, start) + words + text.slice(end)

// An object's member with another value; a new one goes last.
export const withMember = (text: string, object: Place, key: string, value: unknown): string => {
  const style = styleOf(text)
  const members = membersOf(text, object)
  const old = members.findLast(one => one.key === key)
  if (old !== undefined) return put(text, old.value, laidOut(value, style, indentAt(text, old.value.start)))
  const last = members.at(-1)
  const indent = last === undefined ? `${indentAt(text, object.start)}${style.unit ?? ''}` : indentAt(text, last.value.start)
  const added = `${style.unit === null ? '' : `${style.eol}${indent}`}${JSON.stringify(key)}:${style.unit === null ? '' : ' '}${laidOut(value, style, indent)}`
  if (last !== undefined) return put(text, { start: last.value.end, end: last.value.end }, `,${added}`)

  return put(text, object, `{${added}${style.unit === null ? '' : `${style.eol}${indentAt(text, object.start)}`}}`)
}

// A list with one more item, at that place in it.
export const withItem = (text: string, list: Place, index: number, value: unknown): string => {
  const style = styleOf(text)
  const items = itemsOf(text, list)
  const before = items[index - 1]
  const next = items[index]
  const near = before ?? next
  const indent = near === undefined ? `${indentAt(text, list.start)}${style.unit ?? ''}` : indentAt(text, near.start)
  const gap = style.unit === null ? '' : `${style.eol}${indent}`
  const words = laidOut(value, style, indent)
  if (before !== undefined) return put(text, { start: before.end, end: before.end }, `,${gap}${words}`)
  if (next !== undefined) return put(text, { start: next.start, end: next.start }, `${words},${gap}`)

  return put(text, list, `[${gap}${words}${style.unit === null ? '' : `${style.eol}${indentAt(text, list.start)}`}]`)
}

export const withoutItem = (text: string, list: Place, index: number): string => {
  const items = itemsOf(text, list)
  const [before, gone, next] = [items[index - 1], items[index], items[index + 1]]
  if (gone === undefined) return text
  if (next !== undefined) return put(text, { start: gone.start, end: next.start }, '')
  if (before !== undefined) return put(text, { start: before.end, end: gone.end }, '')

  return put(text, list, '[]')
}
