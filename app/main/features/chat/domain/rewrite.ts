import type { RewriteAsk } from '../../../../shared/files'

// Changing picked lines of a file by words. The model sees what is around them
// and gives back only the lines themselves.
export const REWRITE = { pickedChars: 24_000, aroundChars: 16_000, wishChars: 4_000 } as const

export const REWRITE_SYSTEM = `You change code or text inside a person's editor. You are given a file with some lines marked, and what they want.
Reply with the new text for the marked lines only, in one code block, and nothing before or after it. Don't repeat the lines around them, and don't write the marks.
Change what was asked for and leave the rest of the marked lines as they are. Keep the file's own style and indentation. When nothing is marked, reply with what goes in at the marked place.`

const [START, END] = ['<<<MARKED', 'MARKED>>>'] as const
const plain = (text: string): string => text.replace(/\r\n?/g, '\n')

export const rewritePrompt = ({ path, before, picked, after, wish }: RewriteAsk): string => {
  const above = plain(before).slice(-REWRITE.aroundChars)
  const below = plain(after).slice(0, REWRITE.aroundChars)

  return `The file is ${path}.\n\n${above}${START}\n${plain(picked)}${picked === '' || picked.endsWith('\n') ? '' : '\n'}${END}\n${below}\n\nWhat to change: ${wish.trim()}`
}

const indentOf = (text: string): string => {
  const indents = text.split('\n').filter(line => line.trim() !== '').map(line => /^[ \t]*/.exec(line)?.[0] ?? '')

  return indents.reduce((least, one) => (one.length < least.length ? one : least), indents[0] ?? '')
}

// The new lines out of a model's reply, or null when it wrote none. They end
// and stand as the picked ones did, which a model often forgets.
export const linesIn = (reply: string, picked: string): string | null => {
  const blocks = [...plain(reply).matchAll(/^[ \t]*(`{3,}|~{3,})[^\n]*\n([\s\S]*?)^[ \t]*\1[ \t]*$/gm)].map(found => found[2] ?? '')
  // A fence that never closes: everything behind it.
  const open = /^[ \t]*(?:`{3,}|~{3,})[^\n]*\n([\s\S]*)$/m.exec(plain(reply))?.[1]
  const found = blocks.length > 0 ? blocks.reduce((longest, one) => (one.length > longest.length ? one : longest)) : open ?? plain(reply)
  const lines = found.split('\n').filter(line => ![START, END].includes(line.trim() as never)).join('\n')
  const kept = plain(picked)
  // An empty block is an answer too: take these lines out.
  if (lines.trim() === '') return blocks.length > 0 && kept !== '' ? '' : null
  const body = lines.replace(/^(?:[ \t]*\n)+/, '').replace(/\s+$/, '')
  const indent = indentOf(kept)
  const isFlat = indent !== '' && indentOf(body) === ''
  const stood = isFlat ? body.split('\n').map(line => (line === '' ? line : indent + line)).join('\n') : body

  return kept.endsWith('\n') || kept === '' ? `${stood}\n` : stood
}
