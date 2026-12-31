import { describe, expect, it, vi } from 'vitest'

import { fakeEngine } from '../../../../test_support'
import { MOST_USES, neighboursOf, usesOf } from './neighbours'

const PLACE = { realm: 'demo', questId: null }
const engineWith = (files: Record<string, string>) => fakeEngine({
  firstThere: vi.fn(async (_place, choices: string[][]) => ({ ok: true as const, data: choices.map(paths => paths.find(path => files[path] !== undefined) ?? null) })),
  readFile: vi.fn(async (_place, path: string) => (files[path] === undefined ? { ok: false as const, error: { message: 'gone' } } : { ok: true as const, data: { kind: 'text' as const, text: files[path], stamp: 's', isReadOnly: false } })) as never,
}).engine
const paths = async (engine: ReturnType<typeof engineWith>, path: string, text: string) => (await neighboursOf(engine, PLACE, path, text)).map(one => one.path).sort()

describe('the files that use a name', () => {
  const searched = (files: Record<string, string>, hits: string[]) => {
    const engine = engineWith(files)
    engine.searchFiles = vi.fn(async () => ({ ok: true as const, data: { hits: hits.map((path, i) => ({ path, line: i + 1, column: 1, text: '' })), isCut: false } }))

    return engine
  }

  it('are looked for as a whole word in its own case, and read once each', async () => {
    const engine = searched({ 'src/a.ts': 'use(it)', 'src/b.tsx': 'use(it)' }, ['src/a.ts', 'src/a.ts', 'src/b.tsx', 'readme.md', 'src/open.ts'])
    expect(await usesOf(engine, PLACE, 'src/open.ts', 'use')).toEqual({ files: [{ path: 'src/a.ts', text: 'use(it)' }, { path: 'src/b.tsx', text: 'use(it)' }], isAll: true })
    expect(engine.searchFiles).toHaveBeenCalledWith(PLACE, { text: 'use', isRegex: false, isCaseSensitive: true, isWholeWord: true })
  })

  it('bring the files between them along, which hand the name on without saying it', async () => {
    const engine = searched({ 'user.ts': "import { use } from './lib'\nuse()", 'lib/index.ts': "export * from './real'" }, ['user.ts', 'lib/real.ts'])
    expect((await usesOf(engine, PLACE, 'lib/real.ts', 'use')).files.map(one => one.path)).toEqual(['user.ts', 'lib/index.ts'])
  })

  it('are none when the search fails, never more than the editor can hold, and it says when some are missing', async () => {
    const engine = searched({ 'b.ts': 'use()' }, ['b.ts'])
    vi.mocked(engine.searchFiles).mockResolvedValueOnce({ ok: false, error: { message: 'no' } })
    expect(await usesOf(engine, PLACE, 'a.ts', 'use')).toEqual({ files: [], isAll: false })
    vi.mocked(engine.searchFiles).mockResolvedValueOnce({ ok: true, data: { hits: [{ path: 'b.ts', line: 1, column: 1, text: '' }], isCut: true } })
    expect(await usesOf(engine, PLACE, 'a.ts', 'use')).toEqual({ files: [{ path: 'b.ts', text: 'use()' }], isAll: false })
    vi.mocked(engine.readFile).mockResolvedValueOnce({ ok: false, error: { message: 'no' } })
    expect(await usesOf(engine, PLACE, 'a.ts', 'use')).toEqual({ files: [], isAll: false })
    const many = Array.from({ length: MOST_USES + 50 }, (_, i) => `f${i}.ts`)
    const found = await usesOf(searched(Object.fromEntries(many.map(path => [path, 'use()'])), many), PLACE, 'a.ts', 'use')
    expect(found.files).toHaveLength(MOST_USES)
    expect(found.isAll).toBe(false)
  })
})

describe('the files the open one refers to', () => {
  it('reads what is there, and asks nothing for a file that brings nothing in', async () => {
    const engine = engineWith({ 'src/word.ts': 'export type Word = string', 'lib/index.ts': '' })
    expect(await neighboursOf(engine, PLACE, 'src/a.ts', "import { Word } from './word'\nimport l from '../lib'\nimport n from './nowhere'")).toEqual([{ path: 'src/word.ts', text: 'export type Word = string' }, { path: 'lib/index.ts', text: '' }])
    vi.mocked(engine.firstThere).mockClear()
    expect(await neighboursOf(engine, PLACE, 'src/a.ts', 'const a = 1')).toEqual([])
    expect(engine.firstThere).not.toHaveBeenCalled()
  })

  it('follows a file that only hands on, not what that file uses itself', async () => {
    const engine = engineWith({ 'index.ts': "import './used'\nexport * from './real'", 'real.ts': "import './used'", 'used.ts': '' })
    expect(await paths(engine, 'a.ts', "import { r } from './index'")).toEqual(['index.ts', 'real.ts'])
  })

  it('reads each file once, even when two hand on to each other', async () => {
    const engine = engineWith({ 'b.ts': "export * from './c'", 'c.ts': "export * from './b'\nexport * from './a'" })
    expect(await paths(engine, 'a.ts', "import './b'\nimport './b.ts'\nimport './c'")).toEqual(['b.ts', 'c.ts'])
    expect(engine.readFile).toHaveBeenCalledTimes(2)
  })

  it('leaves out what can’t be read', async () => {
    const engine = engineWith({ 'b.ts': '' })
    engine.readFile = vi.fn(async () => ({ ok: false as const, error: { message: 'no' } })) as never
    expect(await neighboursOf(engine, PLACE, 'a.ts', "import './b'")).toEqual([])
    engine.firstThere = vi.fn(async () => { throw new Error('gone') })
    expect(await neighboursOf(engine, PLACE, 'a.ts', "import './b'")).toEqual([])
  })
})
