import { describe, expect, it } from 'vitest'

import { searchAnswer, SEARCH_SHOWN } from './search_answer'

const hit = (path: string, line: number, text = 'session') => ({ path, line, text })

describe('what a helper reads of a search', () => {
  it('puts files named after the words first, then code before tests and texts', () => {
    const found = searchAnswer(['session'], [hit('docs/a.md', 1), hit('src/rules.spec.ts', 2), hit('src/other.ts', 3), hit('src/session_rules.ts', 4)], ['src/session_rules.ts', 'src/session_empty.ts']) ?? ''
    expect(found.split('\n').filter(line => !line.startsWith(' '))).toEqual(['src/session_rules.ts', 'src/other.ts', 'src/rules.spec.ts', 'docs/a.md', 'Files whose name holds it: src/session_empty.ts'])
  })

  it('shows a few lines of each file, and how many more there are', () => {
    const found = searchAnswer(['x'], Array.from({ length: 9 }, (_, i) => hit('a.ts', i + 1, `  x ${i}`)), []) ?? ''
    expect(found).toBe('a.ts\n  1: x 0\n  2: x 1\n  3: x 2\n  4: x 3\n  (and 5 more lines here)')
  })

  it('says how many files it left out', () => {
    const found = searchAnswer(['x'], Array.from({ length: SEARCH_SHOWN.files + 7 }, (_, i) => hit(`f${i}.ts`, 1)), []) ?? ''
    expect(found).toContain('(and 7 more files: look for something more exact)')
  })

  it('puts the files that hold most of several words first', () => {
    const found = searchAnswer(['old', 'session'], [hit('a.ts', 1, 'old'), hit('b.ts', 1, 'an Old one'), hit('b.ts', 2, 'session')], []) ?? ''
    expect(found.split('\n')[0]).toBe('b.ts')
  })

  it('is null when nothing was found', () => {
    expect(searchAnswer(['x'], [], [])).toBeNull()
  })
})
