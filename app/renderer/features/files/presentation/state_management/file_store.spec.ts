import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { fakeEngine } from '../../../../test_support'
import { AUTO_SAVE_MS, createFileStore, fileStores, isDirty } from './file_store'

const PLACE = { realm: 'demo', questId: null }
// A disk of one file, stamped by its own text.
const disk = (first: string | null) => {
  let text = first
  const { engine } = fakeEngine({
    readFile: vi.fn(async () => (text === null ? { ok: false as const, error: { message: 'gone' } } : { ok: true as const, data: { kind: 'text' as const, text, stamp: `s:${text}`, isReadOnly: false } })) as never,
    readStamps: vi.fn(async (_place, paths) => ({ ok: true as const, data: paths.map(() => (text === null ? null : `s:${text}`)) })),
    saveFile: vi.fn(async (_place, _path, next, stamp) => {
      if (stamp !== (text === null ? null : `s:${text}`)) return { ok: true as const, data: { kind: 'changed' as const, text, stamp: text === null ? null : `s:${text}`, isGone: text === null } }
      text = next

      return { ok: true as const, data: { kind: 'saved' as const, stamp: `s:${next}` } }
    }),
  })

  return { engine, now: () => text, put: (next: string | null) => { text = next } }
}
const settle = () => vi.advanceTimersByTimeAsync(0)
const opened = async (first = 'one') => {
  const files = disk(first)
  const store = createFileStore(files.engine, PLACE)
  store.open('a.ts')
  await settle()

  return { ...files, store, doc: () => store.getState().get('a.ts')! }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('what is open in one place', () => {
  it('says what isn’t saved there and saves it, and knows nothing of a place never opened', async () => {
    const { engine, now } = disk('one')
    const stores = fileStores(engine)
    const files = stores.openIn(PLACE)
    expect(files.unsaved()).toEqual([])
    expect(stores.all()).toEqual([])
    stores.of(PLACE).open('a.ts')
    await settle()
    stores.of(PLACE).edit('a.ts', 'two')
    expect(files.unsaved()).toEqual(['a.ts'])
    await files.save()
    expect(files.unsaved()).toEqual([])
    expect(now()).toBe('two')
  })
})

describe('an open file', () => {
  it('reads once, and saves what was typed', async () => {
    const { store, doc, now, engine } = await opened()
    store.open('a.ts')
    expect(engine.readFile).toHaveBeenCalledTimes(1)
    expect(doc()).toMatchObject({ status: 'ready', text: 'one' })
    store.edit('a.ts', 'two')
    expect(isDirty(doc())).toBe(true)
    expect(await store.save('a.ts')).toBe(true)
    expect(now()).toBe('two')
    expect(isDirty(doc())).toBe(false)
  })

  // The disk answers only when let go.
  const held = async () => {
    const all = await opened()
    const letGo: (() => void)[] = []
    for (const name of ['readFile', 'saveFile'] as const) {
      const real = vi.mocked(all.engine[name]).getMockImplementation() as (...args: unknown[]) => Promise<unknown>
      vi.mocked(all.engine[name]).mockImplementation((async (...args: unknown[]) => {
        const answer = await real(...args)
        await new Promise<void>(resolve => letGo.push(resolve))

        return answer
      }) as never)
    }

    return { ...all, letGo: async () => { letGo.splice(0).forEach(go => go()); await settle() } }
  }

  it('keeps saving a file that was renamed while it was being saved', async () => {
    const { store, now, letGo } = await held()
    store.edit('a.ts', 'two')
    void store.save('a.ts')
    await settle()
    store.renamed('a.ts', 'b.ts')
    store.edit('b.ts', 'three')
    await letGo()
    expect(store.getState().get('b.ts')).toMatchObject({ isSaving: false, stamp: 's:two', theirs: null })
    const saving = store.save('b.ts')
    await settle()
    await letGo()
    expect(await saving).toBe(true)
    expect(now()).toBe('three')
  })

  it('saving again while it is being saved writes the newer words too', async () => {
    const { store, now, letGo } = await held()
    store.edit('a.ts', 'two')
    void store.save('a.ts')
    await settle()
    store.edit('a.ts', 'three')
    const again = store.save('a.ts')
    await settle()
    await letGo()
    await letGo()
    expect(await again).toBe(true)
    expect(now()).toBe('three')
  })

  it('reads a file under its new name when it was renamed while it was being read', async () => {
    const { store, engine, letGo } = await held()
    store.open('c.ts')
    store.renamed('c.ts', 'd.ts')
    await settle()
    await letGo()
    await letGo()
    expect(engine.readFile).toHaveBeenLastCalledWith(PLACE, 'd.ts')
    expect(store.getState().get('d.ts')).toMatchObject({ status: 'ready', text: 'one' })
  })

  it('a save that ends after its file was closed leaves the file opened since alone', async () => {
    const { store, doc, now, engine, letGo } = await held()
    store.setAutoSave(true)
    store.edit('a.ts', 'two')
    void store.save('a.ts')
    await settle()
    store.forget('a.ts')
    // Read just before the save reached the disk.
    vi.mocked(engine.readFile).mockResolvedValueOnce({ ok: true, data: { kind: 'text', text: 'one', stamp: 's:one', isReadOnly: false } } as never)
    store.open('a.ts')
    await settle()
    await letGo()
    expect(isDirty(doc())).toBe(false)
    await vi.advanceTimersByTimeAsync(AUTO_SAVE_MS * 2)
    expect(now()).toBe('two')
  })

  it('never writes over a newer file: both stay until one is picked', async () => {
    const { store, doc, now, put, engine } = await opened()
    store.edit('a.ts', 'mine')
    put('theirs')
    expect(await store.save('a.ts')).toBe(false)
    expect(now()).toBe('theirs')
    expect(doc()).toMatchObject({ text: 'mine', theirs: { text: 'theirs' } })
    // While it waits for that choice, saving again asks the disk nothing.
    vi.mocked(engine.saveFile).mockClear()
    expect(await store.save('a.ts')).toBe(false)
    expect(engine.saveFile).not.toHaveBeenCalled()
    // Nothing is saved behind the question.
    store.setAutoSave(true)
    store.edit('a.ts', 'mine 2')
    await vi.advanceTimersByTimeAsync(AUTO_SAVE_MS * 2)
    expect(now()).toBe('theirs')
    store.keepMine('a.ts')
    await settle()
    expect(now()).toBe('mine 2')
    expect(doc().theirs).toBeNull()
  })

  it('takes the newer file when asked to', async () => {
    const { store, doc, put } = await opened()
    store.edit('a.ts', 'mine')
    put('theirs')
    await store.save('a.ts')
    const { rev } = doc()
    store.takeTheirs('a.ts')
    expect(doc()).toMatchObject({ text: 'theirs', saved: 'theirs', theirs: null, rev: rev + 1 })
  })

  it('follows the disk while nothing is typed, and asks once something is', async () => {
    const { store, doc, put } = await opened()
    put('from Claude')
    await store.check(['a.ts'])
    await settle()
    expect(doc()).toMatchObject({ text: 'from Claude', theirs: null })
    store.edit('a.ts', 'mine')
    put('again')
    await store.check(['a.ts'])
    await settle()
    expect(doc()).toMatchObject({ text: 'mine', theirs: { text: 'again' } })
  })

  it('says when the file is gone, and brings it back or lets it go', async () => {
    const { store, doc, now, put } = await opened()
    put(null)
    await store.check(['a.ts'])
    expect(doc().theirs).toEqual({ text: null, stamp: null, isGone: true })
    store.keepMine('a.ts')
    await settle()
    expect(now()).toBe('one')
    put(null)
    await store.check(['a.ts'])
    store.takeTheirs('a.ts')
    expect(store.getState().size).toBe(0)
  })

  // What git, or a session, may put where a text was.
  it.each([
    ['is no text any more', { kind: 'bytes', data: 'AAE=', bytes: 2, stamp: 's:other' }],
    ['is too big to show', { kind: 'tooBig', bytes: 41_000_000, stamp: 's:other' }],
  ] as const)('keeps what was typed when the file on the disk %s', async (_what, read) => {
    const { store, doc, engine } = await opened()
    store.edit('a.ts', 'mine')
    vi.mocked(engine.readFile).mockResolvedValue({ ok: true, data: read } as never)
    vi.mocked(engine.readStamps).mockResolvedValue({ ok: true, data: ['s:other'] })
    await store.check(['a.ts'])
    await settle()
    expect(doc()).toMatchObject({ text: 'mine', theirs: { text: null, stamp: 's:other', isGone: false } })
    expect(store.unsaved()).toEqual(['a.ts'])
    store.keepMine('a.ts')
    await settle()
    expect(engine.saveFile).toHaveBeenLastCalledWith(PLACE, 'a.ts', 'mine', 's:other')
  })

  it('a file that is there but no text isn’t taken for one that is gone, and is shown when it is picked', async () => {
    const { store, doc, engine } = await opened()
    store.edit('a.ts', 'mine')
    vi.mocked(engine.saveFile).mockResolvedValueOnce({ ok: true, data: { kind: 'changed', text: null, stamp: 's:other', isGone: false } } as never)
    vi.mocked(engine.readFile).mockResolvedValue({ ok: true, data: { kind: 'bytes', data: 'AAE=', bytes: 2, stamp: 's:other' } })
    expect(await store.save('a.ts')).toBe(false)
    expect(doc().theirs).toEqual({ text: null, stamp: 's:other', isGone: false })
    store.takeTheirs('a.ts')
    await settle()
    expect(store.getState().get('a.ts')).toMatchObject({ read: { kind: 'bytes' }, stamp: 's:other', theirs: null })
  })

  // Git puts a file away and back when it changes branches.
  it('says no more that a file is gone once the same one is back, and keeps what was typed', async () => {
    const { store, doc, put } = await opened()
    store.edit('a.ts', 'mine')
    put(null)
    await store.check(['a.ts'])
    expect(doc().theirs).not.toBeNull()
    put('one')
    await store.check(['a.ts'])
    await settle()
    expect(doc()).toMatchObject({ text: 'mine', saved: 'one', theirs: null })
  })

  it('takes a text put in from outside the editor to the editor, and still has it to save', async () => {
    const { store, doc } = await opened()
    const { rev } = doc()
    store.change('a.ts', 'one, with outputs')
    expect(doc()).toMatchObject({ text: 'one, with outputs', saved: 'one', rev: rev + 1 })
    expect(store.unsaved()).toEqual(['a.ts'])
  })

  it('saves by itself a moment after the last key, and again for what was typed meanwhile', async () => {
    const { store, now, engine } = await opened()
    store.setAutoSave(true)
    store.edit('a.ts', 'a')
    await vi.advanceTimersByTimeAsync(AUTO_SAVE_MS - 100)
    store.edit('a.ts', 'ab')
    await vi.advanceTimersByTimeAsync(AUTO_SAVE_MS - 100)
    expect(engine.saveFile).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(200)
    expect(now()).toBe('ab')
    store.setAutoSave(false)
    store.edit('a.ts', 'abc')
    await vi.advanceTimersByTimeAsync(AUTO_SAVE_MS * 3)
    expect(now()).toBe('ab')
    expect(store.unsaved()).toEqual(['a.ts'])
  })

  it('keeps what was typed when a save fails, and when its file is renamed', async () => {
    const { store, doc, engine } = await opened()
    store.edit('a.ts', 'mine')
    vi.mocked(engine.saveFile).mockResolvedValueOnce({ ok: false, error: { message: 'disk full' } } as never)
    expect(await store.save('a.ts')).toBe(false)
    expect(doc()).toMatchObject({ text: 'mine', problem: 'disk full', isSaving: false })
    store.renamed('a.ts', 'src/b.ts')
    expect(store.getState().get('src/b.ts')).toMatchObject({ path: 'src/b.ts', text: 'mine' })
  })
})

describe('a window that is about to close', () => {
  const watched = async () => {
    const files = disk('one')
    let saveAll: (isEvery: boolean) => void = () => {}
    const stop = vi.fn()
    files.engine.onSaveAll = listener => {
      saveAll = listener

      return stop
    }
    const stores = fileStores(files.engine)
    const unwatch = stores.watch()
    const store = stores.of(PLACE)
    store.open('a.ts')
    await settle()
    const told = vi.mocked(files.engine.tellUnsaved)

    return { ...files, store, stores, told, stop, unwatch, close: async (isEvery: boolean) => {
      told.mockClear()
      saveAll(isEvery)
      await settle()
    } }
  }

  it('says which files hold unsaved words when that changes, not at every key', async () => {
    const { store, stores, told } = await watched()
    expect(told.mock.calls).toEqual([[[], false]])
    store.edit('a.ts', 'two')
    store.edit('a.ts', 'two!')
    await store.save('a.ts')
    expect(told.mock.calls.slice(1)).toEqual([[['a.ts'], false], [[], false]])
    expect(stores.of(PLACE)).toBe(store)
  })

  it('saves at once what saves by itself, and answers', async () => {
    const { store, told, now, close } = await watched()
    store.setAutoSave(true)
    store.edit('a.ts', 'two')
    await close(false)
    expect(now()).toBe('two')
    expect(told).toHaveBeenLastCalledWith([], true)
  })

  it('leaves a file that you save yourself until every file is asked for', async () => {
    const { store, told, now, close } = await watched()
    store.edit('a.ts', 'two')
    await close(false)
    expect(now()).toBe('one')
    expect(told).toHaveBeenLastCalledWith(['a.ts'], true)
    await close(true)
    expect(now()).toBe('two')
    expect(told).toHaveBeenLastCalledWith([], true)
  })

  it('waits for a save on its way, then saves what was typed meanwhile', async () => {
    const { store, told, now, close } = await watched()
    store.edit('a.ts', 'two')
    void store.save('a.ts')
    store.edit('a.ts', 'three')
    await close(true)
    expect(now()).toBe('three')
    expect(told).toHaveBeenLastCalledWith([], true)
  })

  it('names a file with a newer version on the disk, and writes nothing over it', async () => {
    const { store, told, now, put, close } = await watched()
    store.edit('a.ts', 'mine')
    put('theirs')
    await close(true)
    expect(now()).toBe('theirs')
    expect(told).toHaveBeenLastCalledWith(['a.ts'], true)
  })

  it('stops listening when the window’s page goes', async () => {
    const { stop, unwatch } = await watched()
    unwatch()
    expect(stop).toHaveBeenCalled()
  })
})
