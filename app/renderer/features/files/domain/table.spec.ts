import { describe, expect, it } from 'vitest'

import { separatorOf, tableOf, withCell } from './table'
import type { Table } from './table'

const textsOf = (text: string, separator: Table['separator'] = ',') => tableOf(text, separator).rows.map(r => r.map(c => c.text))
/** Each cell exactly as it is written in the file. */
const writtenIn = (text: string) => tableOf(text, ',').rows.map(r => r.map(c => text.slice(c.start, c.end)))
const changed = (text: string, row: number, column: number, value: string, separator: Table['separator'] = ',') => withCell(text, tableOf(text, separator), row, column, value)

describe('what separates the cells', () => {
  it('is a tab for a .tsv file in any case, whatever it holds', () => {
    expect(separatorOf('data/a.tsv', 'a,b;c;d')).toBe('\t')
    expect(separatorOf('A.TSV', '')).toBe('\t')
  })

  it('is ; when the first line has more of them than commas', () => {
    expect(separatorOf('a.csv', 'a;b;c,d\n1,2,3,4,5')).toBe(';')
  })

  it('is a comma otherwise', () => {
    expect(['a,b', 'a;b,c', 'a\tb', 'a', '', 'a,b\nc;d;e;f', 'a,b\rc;d;e;f'].map(t => [t, separatorOf('a.csv', t)])).toEqual(['a,b', 'a;b,c', 'a\tb', 'a', '', 'a,b\nc;d;e;f', 'a,b\rc;d;e;f'].map(t => [t, ',']))
  })

  it('does not count what stands in double quotes', () => {
    expect(separatorOf('a.csv', '"a;b;c",d')).toBe(',')
    expect(separatorOf('a.csv', '"a,b,c";d')).toBe(';')
  })
})

describe('reading a table', () => {
  it('has each cell with its place in the text', () => {
    expect(tableOf('a,bc\nd,"e"', ',')).toEqual({
      rows: [[{ text: 'a', start: 0, end: 1 }, { text: 'bc', start: 2, end: 4 }], [{ text: 'd', start: 5, end: 6 }, { text: 'e', start: 7, end: 10 }]],
      separator: ',',
      columns: 2,
    })
  })

  it('has no rows for empty text', () => {
    expect(tableOf('', ';')).toEqual({ rows: [], separator: ';', columns: 0 })
  })

  it('ends a line with any of the three line breaks', () => {
    expect(tableOf('a\r\nb\rc\nd', ',').rows).toEqual([[{ text: 'a', start: 0, end: 1 }], [{ text: 'b', start: 3, end: 4 }], [{ text: 'c', start: 5, end: 6 }], [{ text: 'd', start: 7, end: 8 }]])
  })

  it('starts no row after a line break at the very end', () => {
    expect([textsOf('a,b\n'), textsOf('a,b\r\n'), textsOf('a,b\r')]).toEqual([[['a', 'b']], [['a', 'b']], [['a', 'b']]])
  })

  it('has one empty cell for an empty line in the middle', () => {
    expect(tableOf('a\n\nb', ',').rows).toEqual([[{ text: 'a', start: 0, end: 1 }], [{ text: '', start: 2, end: 2 }], [{ text: 'b', start: 3, end: 4 }]])
  })

  it('keeps empty cells beside a separator, and the spaces of a cell', () => {
    expect(textsOf(' a , b ')).toEqual([[' a ', ' b ']])
    expect(textsOf(',a,,\n')).toEqual([['', 'a', '', '']])
  })

  it('has as many columns as its longest row', () => {
    expect(tableOf('a\nb,c,d\ne,f', ',').columns).toBe(3)
  })

  it('separates only at the separator it was given', () => {
    expect(textsOf('a,b;c\td', ';')).toEqual([['a,b', 'c\td']])
    expect(textsOf('a,b;c\td', '\t')).toEqual([['a,b;c', 'd']])
  })
})

describe('reading a cell in double quotes', () => {
  it('may hold the separator, line breaks and doubled quotes', () => {
    const text = '"a,b","c\r\nd\ne","say ""hi""",""""\nf'

    expect(textsOf(text)).toEqual([['a,b', 'c\r\nd\ne', 'say "hi"', '"'], ['f']])
    expect(writtenIn(text)).toEqual([['"a,b"', '"c\r\nd\ne"', '"say ""hi"""', '""""'], ['f']])
  })

  it('may be empty', () => {
    expect(tableOf('"",a', ',').rows).toEqual([[{ text: '', start: 0, end: 2 }, { text: 'a', start: 3, end: 4 }]])
  })

  it('takes a quote that is not at the start for a character', () => {
    expect(textsOf('a"b,c "d" ,5"\n')).toEqual([['a"b', 'c "d" ', '5"']])
  })

  it('adds what follows the closing quote as it is', () => {
    expect(tableOf('"a"xy,b', ',').rows).toEqual([[{ text: 'axy', start: 0, end: 5 }, { text: 'b', start: 6, end: 7 }]])
    expect(textsOf('"a" "b",c')).toEqual([['a "b"', 'c']])
  })

  it('runs to the end of the text when its quote is never closed', () => {
    expect(tableOf('x,"a,b\nc', ',').rows).toEqual([[{ text: 'x', start: 0, end: 1 }, { text: 'a,b\nc', start: 2, end: 8 }]])
  })
})

describe('a byte order mark', () => {
  it('is not part of the first cell', () => {
    expect(tableOf('\uFEFFa,b', ',').rows).toEqual([[{ text: 'a', start: 1, end: 2 }, { text: 'b', start: 3, end: 4 }]])
    expect(tableOf('\uFEFF"a"', ',').rows).toEqual([[{ text: 'a', start: 1, end: 4 }]])
  })

  it('stays when the first cell changes', () => {
    expect(changed('\uFEFFa,b', 0, 0, 'x')).toBe('\uFEFFx,b')
  })
})

describe('changing a cell', () => {
  it('leaves every other character as it was', () => {
    expect(changed('a, "b" ,c\r\n"d",e\rf,"g"\n', 1, 0, 'x')).toBe('a, "b" ,c\r\nx,e\rf,"g"\n')
    expect(changed('a,b\nc,d', 1, 1, '')).toBe('a,b\nc,')
  })

  it.each([
    ['the separator', 'x,y', '"x,y"'],
    ['a quote', 'say "hi"', '"say ""hi"""'],
    ['a line break', 'x\ny', '"x\ny"'],
    ['a carriage return', 'x\ry', '"x\ry"'],
    ['a space at the start', ' x', '" x"'],
    ['a space at the end', 'x ', '"x "'],
  ])('puts a value with %s in double quotes', (_, value, cell) => {
    expect(changed('a,b,c', 0, 1, value)).toBe(`a,${cell},c`)
  })

  it('writes any other value plainly', () => {
    expect(changed('a,"b",c', 0, 1, 'x; y\tz')).toBe('a,x; y\tz,c')
    expect(changed('a;b', 0, 1, 'x,y', ';')).toBe('a;x,y')
  })

  it('changes nothing when the cell already says it, quotes or not', () => {
    expect(changed('a,"b" ', 0, 0, 'a')).toBe('a,"b" ')
    expect(changed('a,"b"', 0, 1, 'b')).toBe('a,"b"')
  })

  it('adds the separators a short row is missing', () => {
    expect(changed('a\nb,c,d', 0, 2, 'x')).toBe('a,,x\nb,c,d')
    expect(changed('a,b,c\r\n"d"\r\n', 1, 1, 'x')).toBe('a,b,c\r\n"d",x\r\n')
    expect(changed('a\n\nb', 1, 1, 'x y ')).toBe('a\n,"x y "\nb')
  })

  it('keeps the last line when its only cell is emptied', () => {
    const text = changed('town\nLondon', 1, 0, '')
    expect(text).toBe('town\n""')
    expect(tableOf(text, ',').rows).toHaveLength(2)
  })

  it('changes nothing for a row that does not exist', () => {
    expect([changed('a,b\n', 1, 0, 'x'), changed('a,b\n', -1, 0, 'x'), changed('', 0, 0, 'x')]).toEqual(['a,b\n', 'a,b\n', ''])
  })
})
