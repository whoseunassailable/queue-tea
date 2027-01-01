export type Memory = { id: string; text: string; at: number }
export const MEMORY_CHARS = 300
export const MEMORY_COUNT = 50
export type Remembered = { ok: true; memories: Memory[] } | { ok: false; why: 'empty' | 'long' | 'known' | 'full' | 'secret' }

const KEYS: readonly RegExp[] = [/(?<![A-Za-z])sk-[\w-]{16}/, /gh[posur]_[A-Za-z0-9]{20}/, /github_pat_\w{20}/, /\b[spr]k_(?:live|test)_\w{8}/, /\bxox[abeprs]-[\w-]{8}/, /\w:\/\/[^\s/:@]+:[^\s/@]+@/, /AKIA[A-Z0-9]{16}(?![A-Za-z0-9])/]
// A word such as password with its value behind it. The word alone is no secret.
const NAMED = /(?<![a-z])(?:password|passwd|passphrase|pass|api[ _-]?key|access key|secret key|secret|token)(?:"? *[:=] *|"? is +)[^\s]/i
// With words between them the value has to look like one: letters and a digit.
const APART = /(?<![a-z])(?:password|passphrase|api[ _-]?key|access key|secret|token)\b[^.\n]{0,40}? is +(?=\S*\d)(?=\S*[a-z])\S{5,}/i

const hasPrivateKey = (text: string): boolean => {
  const start = text.indexOf('-----BEGIN ')

  return start !== -1 && text.includes('PRIVATE KEY-----', start)
}

export const looksSecret = (text: string): boolean => hasPrivateKey(text) || NAMED.test(text) || APART.test(text) || KEYS.some(key => key.test(text))

export const remembered = (from: readonly Memory[], text: string, id: string, at: number): Remembered => {
  const said = text.trim().replace(/\s+/g, ' ')
  if (said === '') return { ok: false, why: 'empty' }
  if (said.length > MEMORY_CHARS) return { ok: false, why: 'long' }
  if (looksSecret(said)) return { ok: false, why: 'secret' }
  if (from.some(memory => memory.text.toLowerCase() === said.toLowerCase())) return { ok: false, why: 'known' }
  if (from.length >= MEMORY_COUNT) return { ok: false, why: 'full' }

  return { ok: true, memories: [...from, { id, text: said, at }] }
}

export const matching = (from: readonly Memory[], words: string): Memory[] => {
  const wanted = words.toLowerCase().split(/\s+/).filter(word => word !== '')

  return wanted.length === 0 ? [] : from.filter(({ text }) => wanted.every(word => text.toLowerCase().includes(word)))
}

export const without = (from: readonly Memory[], ids: readonly string[]): Memory[] => from.filter(({ id }) => !ids.includes(id))

const memoryOf = (value: unknown): Memory | null => {
  if (typeof value !== 'object' || value === null) return null
  const { id, text, at } = value as Record<string, unknown>
  if (typeof id !== 'string' || id === '' || typeof text !== 'string' || text === '') return null

  return typeof at === 'number' && Number.isFinite(at) ? { id, text, at } : null
}

export const readMemories = (value: unknown): Memory[] => {
  const kept = new Map<string, Memory>()
  for (const entry of Array.isArray(value) ? (value as unknown[]) : []) {
    const memory = memoryOf(entry)
    if (memory !== null && !kept.has(memory.id)) kept.set(memory.id, memory)
  }

  return [...kept.values()].slice(-MEMORY_COUNT)
}
