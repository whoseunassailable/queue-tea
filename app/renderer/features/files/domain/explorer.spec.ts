import { describe, expect, it } from 'vitest'

import { opensFor, parentOf, rowsOf, stepFrom } from './explorer'
import type { Entry, FolderState, Row } from './explorer'

const file = (name: string, isIgnored = false): Entry => ({ name, kind: 'file', isIgnored })
const folder = (name: string, isIgnored = false): Entry => ({ name, kind: 'folder', isIgnored })
const ready = (...entries: Entry[]): FolderState => ({ status: 'ready', entries })
const rows = (folders: Record<string, FolderState>, ...open: string[]) => rowsOf(new Map(Object.entries(folders)), new Set(open))
const pathsOf = (all: Row[]) => all.map(r => r.path)

describe('the rows of the explorer', () => {
  it('shows the top folder without a row of its own, though nothing is marked open', () => {
    expect(rows({ '': ready(file('a.ts'), folder('src')) })).toEqual([
      { kind: 'folder', path: 'src', name: 'src', depth: 0, isOpen: false, isIgnored: false },
      { kind: 'file', path: 'a.ts', name: 'a.ts', depth: 0, isIgnored: false },
    ])
  })

  it("puts an open folder's entries under it, one deeper, with their whole path", () => {
    expect(rows({ '': ready(folder('src'), file('z.ts')), 'src': ready(folder('lib')), 'src/lib': ready(file('b.ts')) }, 'src', 'src/lib')).toEqual([
      { kind: 'folder', path: 'src', name: 'src', depth: 0, isOpen: true, isIgnored: false },
      { kind: 'folder', path: 'src/lib', name: 'lib', depth: 1, isOpen: true, isIgnored: false },
      { kind: 'file', path: 'src/lib/b.ts', name: 'b.ts', depth: 2, isIgnored: false },
      { kind: 'file', path: 'z.ts', name: 'z.ts', depth: 0, isIgnored: false },
    ])
  })

  it('hides what a closed folder holds, open folders in it included', () => {
    expect(pathsOf(rows({ '': ready(folder('src')), 'src': ready(folder('lib')), 'src/lib': ready(file('b.ts')) }, 'src/lib'))).toEqual(['src'])
  })

  it('puts folders before files, each sorted by name with numbers in order and case left aside', () => {
    const top = ready(file('file10.ts'), file('b.ts'), folder('zoo'), file('File2.ts'), folder('Attic'), file('A.ts'), folder('bin'))

    expect(pathsOf(rows({ '': top }))).toEqual(['Attic', 'bin', 'zoo', 'A.ts', 'b.ts', 'File2.ts', 'file10.ts'])
  })

  it('sorts names that compare equal by <', () => {
    expect(pathsOf(rows({ '': ready(file('readme'), file('README'), file('Readme')) }))).toEqual(['README', 'Readme', 'readme'])
  })

  it('does not change the entries it was given', () => {
    const entries = [file('b'), folder('c'), file('a')]

    rows({ '': { status: 'ready', entries } })

    expect(entries).toEqual([file('b'), folder('c'), file('a')])
  })

  it('shows an ignored folder and everything under it as ignored, and nothing beside it', () => {
    const all = rows({ '': ready(folder('out', true), file('a.ts'), file('b.log', true)), 'out': ready(folder('js'), file('x.ts')), 'out/js': ready(file('y.ts')) }, 'out', 'out/js')

    expect(all.map(r => [r.path, 'isIgnored' in r && r.isIgnored])).toEqual([['out', true], ['out/js', true], ['out/js/y.ts', true], ['out/x.ts', true], ['a.ts', false], ['b.log', true]])
  })

  it.each<[string, FolderState | null, Row]>([
    ['a loading row while it loads', { status: 'loading' }, { kind: 'loading', path: 'src', depth: 1 }],
    ['a loading row when the map does not have it', null, { kind: 'loading', path: 'src', depth: 1 }],
    ['a failed row with the message', { status: 'failed', message: 'No access' }, { kind: 'failed', path: 'src', depth: 1, message: 'No access' }],
    ['an empty row when it holds nothing', ready(), { kind: 'empty', path: 'src', depth: 1 }],
  ])("shows %s, with the folder's own path and its entries' depth", (_, state, row) => {
    const all = rows({ '': ready(folder('src'), file('a.ts')), ...(state ? { src: state } : {}) }, 'src')

    expect(all).toEqual([
      { kind: 'folder', path: 'src', name: 'src', depth: 0, isOpen: true, isIgnored: false },
      row,
      { kind: 'file', path: 'a.ts', name: 'a.ts', depth: 0, isIgnored: false },
    ])
  })

  it('follows the same rule at the top', () => {
    expect(rows({})).toEqual([{ kind: 'loading', path: '', depth: 0 }])
    expect(rows({ '': { status: 'loading' } })).toEqual([{ kind: 'loading', path: '', depth: 0 }])
    expect(rows({ '': { status: 'failed', message: 'Gone' } })).toEqual([{ kind: 'failed', path: '', depth: 0, message: 'Gone' }])
    expect(rows({ '': ready() })).toEqual([{ kind: 'empty', path: '', depth: 0 }])
  })
})

describe('the folders above a path', () => {
  it('has the path before the last slash as its parent, and the top for a name alone', () => {
    expect(parentOf('a/b/c.ts')).toBe('a/b')
    expect(parentOf('a/b')).toBe('a')
    expect(parentOf('c.ts')).toBe('')
  })

  it('opens every folder above it, the outermost first', () => {
    expect(opensFor('a/b/c.ts')).toEqual(['a', 'a/b'])
    expect(opensFor('a/c.ts')).toEqual(['a'])
    expect(opensFor('c.ts')).toEqual([])
  })
})

describe('moving with the keys', () => {
  const src: Row = { kind: 'folder', path: 'src', name: 'src', depth: 0, isOpen: true, isIgnored: false }
  const a: Row = { kind: 'file', path: 'a.ts', name: 'a.ts', depth: 0, isIgnored: false }
  const b: Row = { kind: 'file', path: 'b.ts', name: 'b.ts', depth: 0, isIgnored: false }
  const waiting: Row = { kind: 'loading', path: 'src', depth: 1 }

  it('goes to the next and the previous row', () => {
    expect(stepFrom([src, a, b], 'a.ts', 'ArrowDown')).toBe('b.ts')
    expect(stepFrom([src, a, b], 'a.ts', 'ArrowUp')).toBe('src')
  })

  it('stays on the last and the first', () => {
    expect(stepFrom([src, a, b], 'b.ts', 'ArrowDown')).toBe('b.ts')
    expect(stepFrom([src, a, b], 'src', 'ArrowUp')).toBe('src')
  })

  it('goes to the first and the last with Home and End', () => {
    expect(stepFrom([src, a, b], 'a.ts', 'Home')).toBe('src')
    expect(stepFrom([src, a, b], 'a.ts', 'End')).toBe('b.ts')
  })

  it('passes over rows that are neither a folder nor a file', () => {
    expect(stepFrom([src, waiting, a], 'src', 'ArrowDown')).toBe('a.ts')
    expect(stepFrom([src, waiting, a], 'a.ts', 'ArrowUp')).toBe('src')
    expect(stepFrom([a, src, waiting], 'a.ts', 'End')).toBe('src')
    expect(stepFrom([a, src, waiting], 'src', 'ArrowDown')).toBe('src')
  })

  it.each([null, 'gone.ts'])('starts at the first or the last from %s', path => {
    expect({
      ArrowDown: stepFrom([src, a, b], path, 'ArrowDown'),
      Home: stepFrom([src, a, b], path, 'Home'),
      ArrowUp: stepFrom([src, a, b], path, 'ArrowUp'),
      End: stepFrom([src, a, b], path, 'End'),
    }).toEqual({ ArrowDown: 'src', Home: 'src', ArrowUp: 'b.ts', End: 'b.ts' })
  })

  it('goes nowhere when there is no folder or file row', () => {
    expect(stepFrom([], null, 'ArrowDown')).toBeNull()
    expect(stepFrom([{ kind: 'empty', path: '', depth: 0 }], '', 'End')).toBeNull()
  })
})
