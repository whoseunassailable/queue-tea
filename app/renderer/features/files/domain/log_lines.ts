import { shownText } from './terminal_text'

export type LogLevel = 'error' | 'warn' | 'info' | 'debug' | 'none'
export type LogLine = { number: number; text: string; level: LogLevel }

const LEVEL_OF: ReadonlyMap<string, LogLevel> = new Map([
  ...['error', 'err', 'fatal', 'critical', 'panic'].map(word => [word, 'error'] as const),
  ...['warn', 'warning'].map(word => [word, 'warn'] as const),
  ...['info', 'notice'].map(word => [word, 'info'] as const),
  ...['debug', 'trace', 'verbose'].map(word => [word, 'debug'] as const),
])
// These only say something with a count: 3 errors.
const PLURALS: ReadonlyMap<string, LogLevel> = new Map([['errors', 'error'], ['warnings', 'warn']])
const LOOKED_AT = 200

const levelIn = (line: string): LogLevel => {
  const start = line.slice(0, LOOKED_AT)
  for (const { 0: found, index } of start.matchAll(/[\p{L}\d_]+/gu)) {
    const word = found.toLowerCase()
    const before = start.slice(0, index)
    const plural = PLURALS.get(word)
    if (plural !== undefined && Number(/(\d+) $/.exec(before)?.[1] ?? 0) !== 0) return plural
    const level = LEVEL_OF.get(word)
    // The 00 of a time isn't a count of none.
    if (level !== undefined && !/(^|[^\w.:])0 $/.test(before)) return level
  }

  return 'none'
}

export const logLinesOf = (text: string): LogLine[] => {
  const lines = text.replaceAll('\r\n', '\n').split('\n')
  if (lines.at(-1) === '') lines.pop()
  let previous: LogLevel = 'none'

  return lines.map((raw, i) => {
    const line = shownText(raw)
    const level = levelIn(line)
    // A stack trace stays with its error.
    previous = level === 'none' && /^[ \t]/.test(line) ? previous : level

    return { number: i + 1, text: line, level: previous }
  })
}

export const logShown = (lines: readonly LogLine[], { levels, words }: { levels: readonly LogLevel[]; words: string }): LogLine[] => {
  const wanted = words.toLowerCase().split(' ').filter(word => word !== '')

  return lines.filter(({ level, text }) => (levels.length === 0 || levels.includes(level)) && wanted.every(word => text.toLowerCase().includes(word)))
}

export const logCounts = (lines: readonly LogLine[]): Record<LogLevel, number> => {
  const counts: Record<LogLevel, number> = { error: 0, warn: 0, info: 0, debug: 0, none: 0 }
  for (const { level } of lines) counts[level] += 1

  return counts
}
