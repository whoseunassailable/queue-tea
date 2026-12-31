import { describe, expect, it } from 'vitest'

import { grepArgs, HIT_TEXT, hitsOf, SEARCH_LIMIT } from './search_hits'
import type { SearchAsk } from './search_hits'

const ask = (over: Partial<SearchAsk> = {}): SearchAsk => ({ text: 'needle', isRegex: false, isCaseSensitive: true, isWholeWord: false, ...over })
/** One line of git grep's -z output. */
const hit = (text: string, column: number | string = 1, line: number | string = 1, path = 'a.ts') => `${path}\0${line}\0${column}\0${text}\n`
const textOf = (output: string) => hitsOf(output).hits[0]?.text
/** Text in which every place can be told from the ones near it. */
const long = (length: number) => Array.from({ length }, (_, i) => String.fromCharCode(97 + i % 26)).join('')

describe('what git is asked', () => {
  const START = ['grep', '-z', '-n', '--column', '-I', '--untracked', '--no-color']

  it.each<[string, Partial<SearchAsk>, string[]]>([
    ['plain text in its own case', {}, ['-F', '-e', 'needle']],
    ['text in any case', { isCaseSensitive: false }, ['-i', '-F', '-e', 'needle']],
    ['a whole word', { isWholeWord: true }, ['-w', '-F', '-e', 'needle']],
    ['a regex', { isRegex: true }, ['-E', '-e', 'needle']],
    ['all three together', { isCaseSensitive: false, isWholeWord: true, isRegex: true }, ['-i', '-w', '-E', '-e', 'needle']],
    ['text that looks like an option', { text: '--help me' }, ['-F', '-e', '--help me']],
  ])('looks for %s', (_, over, rest) => {
    expect(grepArgs(ask(over))).toEqual([...START, ...rest])
  })
})

describe('the hits', () => {
  it("are read in git's order", () => {
    expect(hitsOf(hit('let b = 1', 5, 12, 'src/b.ts') + hit('const a = 1', 7, 3, 'src/a b.ts'))).toEqual({
      hits: [{ path: 'src/b.ts', line: 12, column: 5, text: 'let b = 1' }, { path: 'src/a b.ts', line: 3, column: 7, text: 'const a = 1' }],
      isCut: false,
    })
  })

  it('are none for no output', () => {
    expect(hitsOf('')).toEqual({ hits: [], isCut: false })
  })

  it('may hold a null character or a colon in their text', () => {
    expect(textOf(hit('a\0b:c\0d'))).toBe('a\0b:c\0d')
  })

  it('lose the \\r at the end of a line, before their length is looked at', () => {
    expect(textOf(hit('const a\r'))).toBe('const a')
    expect(textOf(hit(`${long(240)}\r`))).toBe(long(240))
  })

  it.each([
    ['too few parts', 'a.ts\x001\x00text\n'],
    ['no parts at all', 'fatal: not a git repository\n'],
    ['a line that is no number', hit('text', 1, 'x')],
    ['a line of 0', hit('text', 1, 0)],
    ['a line below 0', hit('text', 1, -2)],
    ['a column that is no number', hit('text', 'x')],
    ['a column of 0', hit('text', 0)],
    ['a column that is not whole', hit('text', '1.5')],
    ['an empty column', hit('text', '')],
  ])('leave out a line with %s', (_, line) => {
    expect(hitsOf(line + hit('good', 2, 3))).toEqual({ hits: [{ path: 'a.ts', line: 3, column: 2, text: 'good' }], isCut: false })
  })
})

describe('the text of a long line', () => {
  it('is whole up to 240 characters', () => {
    expect(HIT_TEXT).toBe(240)
    expect(textOf(hit(long(240)))).toBe(long(240))
  })

  it('is cut to 240 with … as the last one', () => {
    expect(textOf(hit(long(241)))).toBe(`${long(241).slice(0, 239)}…`)
  })

  it('starts at the start of the line up to column 200', () => {
    expect(hitsOf(hit(long(600), 200)).hits).toEqual([{ path: 'a.ts', line: 1, column: 200, text: `${long(600).slice(0, 239)}…` }])
  })

  it('starts 40 characters before the hit from column 201 on, and keeps the real column', () => {
    // The start is index 201 - 1 - 40 = 160, whose character gives its place to the ….
    expect(hitsOf(hit(long(300), 201)).hits).toEqual([{ path: 'a.ts', line: 1, column: 201, text: `…${long(300).slice(161)}` }])
  })

  it('is cut at the end too when it is still too long', () => {
    // From index 260: the …, then 238 characters, then the … at the end.
    const text = textOf(hit(long(600), 301))

    expect(text).toBe(`…${long(600).slice(261, 499)}…`)
    expect(text).toHaveLength(240)
  })

  it('is not cut at the end when what is left is exactly 240', () => {
    expect(textOf(hit(long(400), 201))).toBe(`…${long(400).slice(161)}`)
    expect(textOf(hit(long(401), 201))).toBe(`…${long(401).slice(161, 399)}…`)
  })
})

describe('how many hits are given', () => {
  const three = hit('a', 1, 1) + hit('b', 1, 2) + hit('c', 1, 3)

  it('is at most the limit, and says when there was one more', () => {
    const { hits, isCut } = hitsOf(three, 2)

    expect(hits.map(h => h.text)).toEqual(['a', 'b'])
    expect(isCut).toBe(true)
  })

  it('is not cut when they just fit', () => {
    expect(hitsOf(three, 3).isCut).toBe(false)
    expect(hitsOf(three, 3).hits).toHaveLength(3)
  })

  it('is not cut when only lines that are no hit follow', () => {
    expect(hitsOf(`${three}not a hit\n${hit('d', 0)}`, 3).isCut).toBe(false)
  })

  it('is 500 when no limit is given', () => {
    const found = hitsOf(hit('a').repeat(501))

    expect(SEARCH_LIMIT).toBe(500)
    expect([found.hits.length, found.isCut]).toEqual([500, true])
    expect(hitsOf(hit('a').repeat(500)).isCut).toBe(false)
  })
})
