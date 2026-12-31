import { describe, expect, it } from 'vitest'

import { FOUND_SHOWN, foundFor } from './open_by_name'

const only = (typed: string, path: string, recent: string[] = []) => foundFor(typed, [path], recent)[0]
const pathsFor = (typed: string, paths: string[], recent: string[] = []) => foundFor(typed, paths, recent).map(f => f.path)

describe('with nothing typed', () => {
  it('gives the recent files that are still there, in their order', () => {
    expect(foundFor('', ['a.ts', 'b.ts', 'c.ts'], ['c.ts', 'gone.ts', 'a.ts'])).toEqual([{ path: 'c.ts', score: 0, at: [] }, { path: 'a.ts', score: 0, at: [] }])
  })

  it('counts only spaces as nothing', () => {
    expect(pathsFor('   ', ['a.ts', 'b.ts'], ['b.ts'])).toEqual(['b.ts'])
  })
})

describe('where a path matches', () => {
  it.each<[string, string, string, number[]]>([
    ["as one piece in the file's name", 'app', 'src/app.ts', [4, 5, 6]],
    ['at its first place in the name, not in a folder', 'an', 'banana/banana.ts', [8, 9]],
    ['as one piece anywhere in the path, at its last place', 'src/', 'src/src/x.ts', [4, 5, 6, 7]],
    ['across a folder and the name', 'src/ap', 'lib/src/app.ts', [4, 5, 6, 7, 8, 9]],
    ['as one piece in the path before scattered in the name', 'ab', 'ab/a_b.ts', [0, 1]],
    ['scattered in the name before scattered in the path', 'fkd', 'f_k_d/file_kind.ts', [6, 11, 14]],
    ['scattered in the name, each at the first place it can be', 'aa', 'src/a_a_a.ts', [4, 6]],
    ['scattered in the whole path', 'dfk', 'domain/file_kind.ts', [0, 7, 12]],
  ])('%s', (_, typed, path, at) => {
    expect(only(typed, path)?.at).toEqual(at)
  })

  it('compares letters without regard to case, and gives the path as it is', () => {
    expect(only('APP', 'src/App.ts')).toMatchObject({ path: 'src/App.ts', at: [4, 5, 6] })
    expect(only('app', 'SRC/APP.TS')?.at).toEqual([4, 5, 6])
  })

  it('leaves out the spaces that were typed', () => {
    expect(only('  file kind ', 'file_kind.ts')?.at).toEqual([0, 1, 2, 3, 5, 6, 7, 8])
  })

  it('takes a backslash for a slash', () => {
    expect(only('src\\app', 'src/app.ts')?.at).toEqual([0, 1, 2, 3, 4, 5, 6])
  })

  it('leaves out a path that lacks a character or has them in another order', () => {
    expect(pathsFor('abc', ['a/b.ts', 'c/b/a.ts', 'a/b/c.ts'])).toEqual(['a/b/c.ts'])
  })
})

describe('the score', () => {
  it.each<[string, string, string, string[], number]>([
    // 400 + 50 for the start of the name + 100 for the whole name, less 10 characters.
    ['is highest for the name without its ending', 'app', 'src/app.ts', [], 549.9],
    ['is as high for a file at the top', 'app', 'app.ts', [], 549.94],
    ['is as high for the whole name', 'app.ts', 'src/app.ts', [], 549.9],
    ['compares the name without regard to case', 'APP', 'src/App.ts', [], 549.9],
    ['takes only the last ending off the name', 'app.spec', 'src/app.spec.ts', [], 549.85],
    ['has no more than the start of the name for a part of it', 'app', 'src/app.spec.ts', [], 449.85],
    ['is 400 for one piece inside the name', 'app', 'src/my_app.ts', [], 399.87],
    ['is 300 for one piece in the path', 'src/', 'src/src/x.ts', [], 299.88],
    ['is 200 for characters in the name', 'kd', 'file_kind.ts', [], 199.88],
    ['has 50 more when those start the name', 'fkd', 'domain/file_kind.ts', [], 249.81],
    ['is 100 for characters in the path', 'dfk', 'domain/file_kind.ts', [], 99.81],
    ['has 20 more for a recent file', 'app', 'src/my_app.ts', ['src/my_app.ts'], 419.87],
  ])('%s', (_, typed, path, recent, score) => {
    expect(only(typed, path, recent)?.score).toBeCloseTo(score, 6)
  })
})

describe('the order', () => {
  it('has the best score first', () => {
    // 99.92, 399.88, 549.90 and 449.85
    expect(pathsFor('app', ['a/p/p.ts', 'src/happy.ts', 'lib/app.ts', 'src/app_view.ts'])).toEqual(['lib/app.ts', 'src/app_view.ts', 'src/happy.ts', 'a/p/p.ts'])
  })

  it('sorts equal scores by < on the path', () => {
    expect(pathsFor('ts', ['b.ts', 'a.ts', 'C.ts'])).toEqual(['C.ts', 'a.ts', 'b.ts'])
  })

  it('puts a recent file before another one like it', () => {
    expect(pathsFor('app', ['a/app.ts', 'b/app.ts'], ['b/app.ts'])).toEqual(['b/app.ts', 'a/app.ts'])
  })

  it('gives the best 50 at most', () => {
    const paths = Array.from({ length: 60 }, (_, i) => `f${String(59 - i).padStart(2, '0')}.ts`)
    const found = pathsFor('f', paths)

    expect(FOUND_SHOWN).toBe(50)
    expect(found).toHaveLength(50)
    expect([found[0], found.at(-1)]).toEqual(['f00.ts', 'f49.ts'])
  })
})
