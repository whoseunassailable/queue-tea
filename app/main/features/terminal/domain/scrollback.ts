export type Scrollback = {
  chunks: { seq: number; text: string }[]
  chars: number
  next: number
}
export type Caught = { text: string; next: number; isCut: boolean }
export const SCROLLBACK_CHARS = 1_000_000
export const EMPTY_SCROLLBACK: Scrollback = {
  chunks: [],
  chars: 0,
  next: 0
}
export const added: (
  from: Scrollback,
  text: string,
  limit?: number
) => Scrollback = (from, text, limit = SCROLLBACK_CHARS) => {
  if (text === '') return from

  const newChunk = { seq: from.next, text }
  const newChunks = [...from.chunks, newChunk]
  const newNext = from.next + 1

  let charsCount = from.chars + text.length

  while (charsCount > limit && newChunks.length > 1) {
    const firstChunk = newChunks[0]!
    newChunks.splice(0, 1)
    charsCount -= firstChunk.text.length
  }

  if (charsCount > limit && newChunks.length === 1) {
    const sole = newChunks[0]!
    let startIdx = Math.max(0, sole.text.length - limit)
    const code = sole.text.charCodeAt(startIdx)
    if (code >= 0xdc00 && code <= 0xdfff) startIdx++
    const truncated = sole.text.slice(startIdx)
    const truncatedChunk = { seq: sole.seq, text: truncated }
    newChunks[0] = truncatedChunk
    charsCount = truncated.length
  }

  return {
    chunks: newChunks,
    chars: charsCount,
    next: newNext
  }
}
export const since: (
  from: Scrollback,
  seq: number
) => Caught = (from, seq) => {
  if (seq >= from.next) return { text: '', next: from.next, isCut: false }

  const hasChunks = from.chunks.length > 0
  const firstSeq = hasChunks ? from.chunks[0]!.seq : Infinity
  const isCut = hasChunks && seq < firstSeq

  const text = from.chunks
    .filter(c => c.seq >= seq)
    .reduce((acc, c) => acc + c.text, '')

  return { text, next: from.next, isCut }
}
