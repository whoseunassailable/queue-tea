import { LONE_SURROGATE, MAX_DEPTH, UNHASHED_KEYS } from '../constants/limits'
import type { Hash } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import { sha256, utf8 } from './sha256'

const isPlain = (v: object): boolean => [Object.prototype, null].includes(Object.getPrototypeOf(v))

// One spelling per JSON value: keys sorted by UTF-16 code unit, no whitespace,
// strings and numbers as JSON.stringify writes them (RFC 8785 for these).
// Anything that isn't plain JSON fails with the path where it sits.
export const canonical = (value: unknown): Result<string> => {
  let bad: string | null = null
  const write = (v: unknown, path: string, depth: number): string => {
    if (bad !== null) return ''
    if (depth > MAX_DEPTH) bad = path
    else if (v === null || typeof v === 'boolean') return String(v)
    else if (typeof v === 'number' && Number.isFinite(v)) return JSON.stringify(v)
    else if (typeof v === 'string' && !LONE_SURROGATE.test(v)) return JSON.stringify(v)
    else if (Array.isArray(v)) return `[${Array.from(v, (x, i) => write(x, `${path}[${i}]`, depth + 1)).join(',')}]`
    else if (typeof v === 'object' && isPlain(v)) {
      const entries = Object.entries(v).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))
      const bodies = entries.map(([key, x]) => {
        if (LONE_SURROGATE.test(key)) bad ??= `${path}.${key}`

        return `${JSON.stringify(key)}:${write(x, `${path}.${key}`, depth + 1)}`
      })

      return `{${bodies.join(',')}}`
    } else bad = path

    return ''
  }
  const text = write(value, '$', 0)

  return bad === null ? { ok: true, value: text } : fail({ code: 'not_json', path: bad })
}

// A record's content hash: every field but its hash, id, created time and state.
export const recordHash = (record: object): Result<Hash> => {
  const content = Object.fromEntries(Object.entries(record).filter(([key]) => !UNHASHED_KEYS.includes(key)))
  const text = canonical(content)

  return text.ok ? { ok: true, value: `sha256:${sha256(utf8(text.value))}` } : text
}
