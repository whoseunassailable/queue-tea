import { describe, expect, it } from 'vitest'

import { linesIn, REWRITE, rewritePrompt } from './rewrite'

const ask = { path: 'src/a.ts', before: 'one\r\n', picked: '  two\r\n', after: 'three\r\n', wish: ' make it four ' }

describe('asking for a change to picked lines', () => {
  it('shows them marked, between what is around them', () => {
    expect(rewritePrompt(ask)).toBe('The file is src/a.ts.\n\none\n<<<MARKED\n  two\nMARKED>>>\nthree\n\n\nWhat to change: make it four')
    expect(rewritePrompt({ ...ask, picked: '' })).toContain('one\n<<<MARKED\nMARKED>>>\nthree')
    expect(rewritePrompt({ ...ask, picked: 'half' })).toContain('<<<MARKED\nhalf\nMARKED>>>')
  })

  it('shows only the nearest part of a long file', () => {
    const long = rewritePrompt({ ...ask, before: `far${'x'.repeat(REWRITE.aroundChars)}`, after: `${'y'.repeat(REWRITE.aroundChars)}far` })
    expect(long).not.toContain('far')
    expect(long.length).toBeLessThan(2 * REWRITE.aroundChars + 200)
  })
})

describe('the new lines in a reply', () => {
  it('takes the code block, whatever is said around it', () => {
    expect(linesIn('Sure!\n```ts\nfour\n```\nI changed two to four.', 'two\n')).toBe('four\n')
    expect(linesIn('```\na\n```\nor\n```\na\nb\nc\n```', 'x')).toBe('a\nb\nc')
    expect(linesIn('four', 'two\n')).toBe('four\n')
  })

  it('keeps code that holds a fence of its own', () => {
    expect(linesIn('````md\n# Hi\n```ts\nx\n```\n````', 'old\n')).toBe('# Hi\n```ts\nx\n```\n')
  })

  it('reads a block that was never closed', () => {
    expect(linesIn('```ts\nfour\nfive', 'two\n')).toBe('four\nfive\n')
  })

  it('ends as the picked lines did', () => {
    expect(linesIn('```\nfour\n\n\n```', 'two')).toBe('four')
    expect(linesIn('```\n\nfour\n```', 'two\r\n')).toBe('four\n')
    expect(linesIn('```\nnew\n```', '')).toBe('new\n')
  })

  it('puts back the indentation a model left out, and only then', () => {
    expect(linesIn('```\nif (a) {\n  b()\n}\n\nc()\n```', '    old()\n      more()\n')).toBe('    if (a) {\n      b()\n    }\n\n    c()\n')
    expect(linesIn('```\n  four\n```', '    two\n')).toBe('  four\n')
    expect(linesIn('```\n\tfour\n```', '\ttwo\n')).toBe('\tfour\n')
  })

  it('leaves out marks a model copied', () => {
    expect(linesIn('```\n<<<MARKED\nfour\nMARKED>>>\n```', 'two\n')).toBe('four\n')
  })

  it('takes an empty block as taking the lines out, and no words as no answer', () => {
    expect(linesIn('```ts\n```', 'two\n')).toBe('')
    expect(linesIn('```ts\n```', '')).toBeNull()
    expect(linesIn('  \n', 'two\n')).toBeNull()
  })
})
