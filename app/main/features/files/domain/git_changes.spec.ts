import { describe, expect, it } from 'vitest'

import { changesOf, totalsOf } from './git_changes'
import type { FileChange } from './git_changes'

/** Git's -z output: every part ends with a null character. */
const z = (...parts: string[]) => parts.map(p => `${p}\0`).join('')
const change = (path: string, over: Partial<FileChange> = {}): FileChange => ({ path, from: null, kind: 'changed', added: null, removed: null, ...over })

describe('the files a quest changed', () => {
  it('has the lines added and removed of each file', () => {
    expect(changesOf(z('3\t1\ta.ts', '0\t12\tb.ts'), z('M', 'a.ts', 'M', 'b.ts'), '')).toEqual([change('a.ts', { added: 3, removed: 1 }), change('b.ts', { added: 0, removed: 12 })])
  })

  it.each([
    ['A', 'added'],
    ['D', 'removed'],
    ['M', 'changed'],
    ['T', 'changed'],
    ['U', 'changed'],
    ['X', 'changed'],
  ] as const)('reads the status %s as %s', (status, kind) => {
    expect(changesOf('', z(status, 'a.ts'), '')).toEqual([change('a.ts', { kind })])
  })

  it('reads a moved file, with where it came from and its numbers by the new path', () => {
    expect(changesOf(z('5\t2\t', 'old.ts', 'new.ts'), z('R087', 'old.ts', 'new.ts'), '')).toEqual([change('new.ts', { kind: 'moved', from: 'old.ts', added: 5, removed: 2 })])
  })

  it('keeps 0 as a number for a file that only moved', () => {
    expect(changesOf(z('0\t0\t', 'old.ts', 'new.ts'), z('R100', 'old.ts', 'new.ts'), '')).toEqual([change('new.ts', { kind: 'moved', from: 'old.ts', added: 0, removed: 0 })])
  })

  it('reads a copied file as added, from nowhere', () => {
    expect(changesOf(z('4\t0\t', 'a.ts', 'b.ts'), z('C075', 'a.ts', 'b.ts'), '')).toEqual([change('b.ts', { kind: 'added', added: 4, removed: 0 })])
  })

  it('reads on correctly after a moved file', () => {
    const changes = changesOf(z('1\t1\t', 'm.ts', 'n.ts', '7\t8\tz.ts'), z('R090', 'm.ts', 'n.ts', 'M', 'z.ts'), '')

    expect(changes).toEqual([change('n.ts', { kind: 'moved', from: 'm.ts', added: 1, removed: 1 }), change('z.ts', { added: 7, removed: 8 })])
  })

  it('has no numbers for a binary file', () => {
    expect(changesOf(z('-\t-\tlogo.png'), z('A', 'logo.png'), '')).toEqual([change('logo.png', { kind: 'added' })])
  })

  it('has no numbers for a file git gave none for', () => {
    expect(changesOf(z('3\t1\ta.ts'), z('M', 'a.ts', 'M', 'b.ts'), '')).toEqual([change('a.ts', { added: 3, removed: 1 }), change('b.ts')])
  })

  it('has no numbers for a file named like something every object has', () => {
    expect(changesOf('', z('M', '__proto__', 'M', 'constructor'), '')).toEqual([change('__proto__'), change('constructor')])
  })

  it('matches the numbers by path, not by place', () => {
    expect(changesOf(z('2\t2\tb.ts', '1\t1\ta.ts'), z('M', 'a.ts', 'M', 'b.ts'), '')).toEqual([change('a.ts', { added: 1, removed: 1 }), change('b.ts', { added: 2, removed: 2 })])
  })

  it('takes a path as it is, with spaces, tabs, line breaks and quotes', () => {
    const paths = ['a b.ts', 'a"b.ts', 'c\td.ts', 'e\nf.ts']

    expect(changesOf(z(...paths.map(p => `1\t2\t${p}`)), z(...paths.flatMap(p => ['M', p])), '')).toEqual(paths.map(p => change(p, { added: 1, removed: 2 })))
  })
})

describe('files git does not track yet', () => {
  it('are added, with no numbers', () => {
    expect(changesOf('', '', z('new.ts', 'notes/a b.md'))).toEqual([change('new.ts', { kind: 'added' }), change('notes/a b.md', { kind: 'added' })])
  })

  it('are not given twice when git already named them', () => {
    expect(changesOf(z('0\t9\ta.ts'), z('D', 'a.ts'), z('a.ts', 'b.ts'))).toEqual([change('a.ts', { kind: 'removed', added: 0, removed: 9 }), change('b.ts', { kind: 'added' })])
  })
})

describe('the list as a whole', () => {
  it('is sorted by path with <, tracked and untracked together', () => {
    const changes = changesOf('', z('M', 'b.ts', 'M', 'Z.ts', 'M', 'a10.ts'), z('a2.ts', 'B.ts', '\u00e9.ts'))

    expect(changes.map(c => c.path)).toEqual(['B.ts', 'Z.ts', 'a10.ts', 'a2.ts', 'b.ts', '\u00e9.ts'])
  })

  it('is empty when git said nothing', () => {
    expect(changesOf('', '', '')).toEqual([])
  })

  it('leaves out a file whose entry has no path yet', () => {
    expect(changesOf('', z('M', 'a.ts', 'D'), '')).toEqual([change('a.ts')])
  })

  it('leaves out a moved file whose new path is missing', () => {
    expect(changesOf('', z('M', 'a.ts', 'R100', 'old.ts'), '')).toEqual([change('a.ts')])
    expect(changesOf('', z('M', 'a.ts', 'R100'), '')).toEqual([change('a.ts')])
  })

  it('leaves out a file whose name is cut off', () => {
    expect(changesOf('', `${z('M', 'a.ts', 'M')}b.t`, '')).toEqual([change('a.ts')])
    expect(changesOf('', '', `${z('c.ts')}d.t`).map(one => one.path)).toEqual(['c.ts'])
  })

  it('leaves out numbers whose entry is cut off', () => {
    expect(changesOf(`${z('3\t1\ta.ts')}5`, z('M', 'a.ts', 'M', 'b.ts'), '')).toEqual([change('a.ts', { added: 3, removed: 1 }), change('b.ts')])
    expect(changesOf(z('3\t1\ta.ts', '5\t2\t', 'old.ts'), z('M', 'a.ts', 'R090', 'old.ts', 'new.ts'), '')).toEqual([change('a.ts', { added: 3, removed: 1 }), change('new.ts', { kind: 'moved', from: 'old.ts' })])
  })
})

describe('the totals', () => {
  it('count the files and add up the lines, with none for a file without numbers', () => {
    expect(totalsOf([change('a.ts', { added: 3, removed: 1 }), change('logo.png'), change('b.ts', { added: 10, removed: 0 })])).toEqual({ files: 3, added: 13, removed: 1 })
  })

  it('are 0 for no files', () => {
    expect(totalsOf([])).toEqual({ files: 0, added: 0, removed: 0 })
  })
})
