// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact'
import { useEffect, useMemo, useState } from 'preact/hooks'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { FileEntry, FileRead, Place } from '../../../../../shared/files'
import type { KernelInfo, KernelNews, RunAsk } from '../../../../../shared/kernel'
import { fakeEngine } from '../../../../test_support'
import type { EditorEvents, Picked, Shown } from '../../data/monaco'
import { benches as makeBenches } from '../state_management/bench'
import { AUTO_SAVE_MS, fileStores } from '../state_management/file_store'
import { LOOK_MS } from '../state_management/use_place'
import { Workbench } from './workbench'
import type { OpenAsk } from './workbench'

// The editor itself runs only in the real window, where living.e2e.ts tries it.
const learned: string[] = []
const forgotten: string[] = []
const editors: { on: EditorEvents; shown: Shown | null; at: [number, number] | null; formats: number }[] = []
let canPlace = true
vi.mock('../../data/monaco', () => ({
  makeEditor: (_box: HTMLElement, _place: Place, on: EditorEvents) => {
    const mine: (typeof editors)[number] = { on, shown: null, at: null, formats: 0 }
    editors.push(mine)

    return { show: (doc: Shown) => { mine.shown = doc }, reveal: (line: number, column: number) => { mine.at = [line, column] }, format: async () => { mine.formats += 1 }, focus: () => {}, dispose: () => {}, picked: () => (mine.shown === null ? null : { path: mine.shown.path, from: 2, to: 3, before: 'one\n', text: 'two\n', after: '' }), replace: ({ path }: Picked, words: string) => { if (canPlace) on.onEdit(path, `one\n${words}`); return canPlace } }
  },
  makeDiff: () => ({ dispose: () => {} }),
  forgetFile: (_place: Place, path: string) => void forgotten.push(path),
  learnFile: (_place: Place, path: string, _text: string, language: string) => void learned.push(`${path} ${language}`),
}))

const DEMO: Place = { realm: 'demo', questId: null }
const problems: string[] = []
let ask: (path: string, line: number) => void = () => {}
// Another page of the app, with the open files still held.
let leave: () => void = () => {}
const Host = ({ engine, isAutoSaving = false }: { engine: EngineApi; isAutoSaving?: boolean }) => {
  const [place, setPlace] = useState(DEMO)
  const [wanted, setWanted] = useState<OpenAsk | null>(null)
  const [isHere, setHere] = useState(true)
  const stores = useMemo(() => fileStores(engine), [engine])
  useEffect(() => stores.watch(), [stores])
  const kept = useMemo(makeBenches, [])
  ask = (path, line) => setWanted({ path, line, column: 1, key: Math.random() })
  leave = () => setHere(false)
  if (!isHere) return null

  return <Workbench engine={engine} place={place} places={[{ questId: null, name: 'Demo' }, { questId: 'q-1', name: 'Parser' }]} stores={stores} kept={kept} wanted={wanted} onWanted={() => setWanted(null)} isAutoSaving={isAutoSaving} changes={<p>Changes here</p>} onPlace={questId => setPlace({ realm: 'demo', questId })} onAutoSave={() => {}} onProblem={message => problems.push(message)} />
}
const settle = (ms = 5) => act(async () => { await new Promise(resolve => setTimeout(resolve, ms)) })
const press = async (work: () => unknown) => {
  work()
  await settle()
}
const file = (name: string): FileEntry => ({ name, kind: 'file', isIgnored: false })
const folder = (name: string): FileEntry => ({ name, kind: 'folder', isIgnored: false })
const TREE: Record<string, FileEntry[]> = { '': [folder('src'), file('people.csv'), file('readme.md')], src: [file('a.ts'), file('b.ts')] }
const text = (words: string): FileRead => ({ kind: 'text', text: words, stamp: `s:${words}`, isReadOnly: false })
const show = async (over: Partial<EngineApi> = {}, isAutoSaving = false) => {
  const fake = fakeEngine({
    readFolder: vi.fn(async (_place, path) => (TREE[path] === undefined ? { ok: false as const, error: { message: 'This folder can’t be read.' } } : { ok: true as const, data: { entries: TREE[path], isCut: false } })),
    readFile: vi.fn(async (_place, path) => ({ ok: true as const, data: text(path === 'people.csv' ? 'name,town\nAda,London\n' : `in ${path}`) })),
    ...over,
  })
  render(<Host engine={fake.engine} isAutoSaving={isAutoSaving} />)
  await settle()

  return fake
}
// A file that isn't saved has a mark behind its name.
const item = (name: string) => screen.getByRole('treeitem', { name: new RegExp(`^${name}`) })
const tabs = () => screen.queryAllByRole('tab').map(tab => tab.textContent)
// The editor is loaded when a file is first shown.
const editorOf = async (path: string) => {
  await vi.waitFor(() => expect(editors.at(-1)?.shown?.path).toBe(path))
  await settle()

  return editors.at(-1)!
}
const write = async (words: string, path = 'src/a.ts') => {
  const { on } = await editorOf(path)
  await press(() => on.onEdit(path, words))
}
const openA = async () => {
  await press(() => fireEvent.click(item('src')))
  await press(() => fireEvent.dblClick(item('a.ts')))
}

beforeEach(() => {
  editors.length = 0
  problems.length = 0
  learned.length = 0
  forgotten.length = 0
  canPlace = true
})
afterEach(cleanup)

describe('the folder as a tree', () => {
  it('opens a folder, looks at a file in one tab that the next one takes, and keeps one opened twice', async () => {
    await show()
    await press(() => fireEvent.click(item('src')))
    await press(() => fireEvent.click(item('a.ts')))
    await press(() => fireEvent.click(item('b.ts')))
    expect(tabs()).toEqual(['b.ts'])
    await press(() => fireEvent.dblClick(item('b.ts')))
    await press(() => fireEvent.click(item('a.ts')))
    expect(tabs()).toEqual(['b.ts', 'a.ts'])
  })

  it('is moved in with the arrows, and has one stop for Tab', async () => {
    await show()
    expect(screen.getAllByRole('treeitem').filter(one => one.tabIndex === 0)).toHaveLength(1)
    item('src').focus()
    await press(() => fireEvent.keyDown(item('src'), { key: 'ArrowRight' }))
    await press(() => fireEvent.keyDown(item('src'), { key: 'ArrowRight' }))
    expect(document.activeElement).toBe(item('a.ts'))
    await press(() => fireEvent.keyDown(item('a.ts'), { key: 'ArrowLeft' }))
    expect(document.activeElement).toBe(item('src'))
    await press(() => fireEvent.keyDown(item('src'), { key: 'ArrowLeft' }))
    expect(screen.queryByRole('treeitem', { name: 'a.ts' })).toBeNull()
  })

  it('says which folder can’t be read, and the rest stays', async () => {
    await show({ readFolder: async (_place, path) => (path === '' ? { ok: true, data: { entries: TREE['']!, isCut: false } } : { ok: false, error: { message: 'This folder can’t be read.' } }) })
    await press(() => fireEvent.click(item('src')))
    expect(screen.getByRole('alert').textContent).toBe('This folder can’t be read.')
    expect(item('readme.md')).toBeTruthy()
  })

  it('makes a file in the picked folder, and won’t send a name that can’t be used', async () => {
    const { engine } = await show()
    await press(() => fireEvent.click(item('src')))
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'New file' })))
    const dialog = within(screen.getByRole('dialog'))
    const name = dialog.getByRole('textbox')
    await press(() => fireEvent.input(name, { target: { value: 'what?.ts' } }))
    await press(() => fireEvent.click(dialog.getByRole('button', { name: 'Make it' })))
    expect(dialog.getByText(/can’t be used/)).toBeTruthy()
    expect(engine.makeFile).not.toHaveBeenCalled()
    await press(() => fireEvent.input(name, { target: { value: 'c.ts' } }))
    await press(() => fireEvent.click(dialog.getByRole('button', { name: 'Make it' })))
    expect(engine.makeFile).toHaveBeenCalledWith(DEMO, 'src/c.ts', 'file')
    expect(tabs()).toEqual(['c.ts'])
  })

  it('renames with F2, and an open tab follows with its unsaved words', async () => {
    const { engine } = await show()
    await openA()
    await write('mine')
    await press(() => fireEvent.keyDown(item('a.ts'), { key: 'F2' }))
    const dialog = within(screen.getByRole('dialog'))
    expect((dialog.getByRole('textbox') as HTMLInputElement).value).toBe('a.ts')
    await press(() => fireEvent.input(dialog.getByRole('textbox'), { target: { value: 'z.ts' } }))
    await press(() => fireEvent.click(dialog.getByRole('button', { name: 'Rename' })))
    expect(engine.moveFile).toHaveBeenCalledWith(DEMO, 'src/a.ts', 'src/z.ts')
    expect(tabs()).toEqual(['z.ts'])
    expect((await editorOf('src/z.ts')).shown).toMatchObject({ text: 'mine' })
  })

  it('leaves nothing of a renamed file under its old name', async () => {
    await show()
    await openA()
    await editorOf('src/a.ts')
    forgotten.length = 0
    await press(() => fireEvent.keyDown(item('src'), { key: 'F2' }))
    const dialog = within(screen.getByRole('dialog'))
    await press(() => fireEvent.input(dialog.getByRole('textbox'), { target: { value: 'lib' } }))
    await press(() => fireEvent.submit(dialog.getByRole('textbox')))
    await vi.waitFor(() => expect(forgotten).toEqual(['src/a.ts']))
  })

  it('asks before it moves anything to the trash, and closes what was in it', async () => {
    const { engine } = await show()
    await openA()
    await press(() => fireEvent.keyDown(item('src'), { key: 'Delete' }))
    expect(engine.trashFile).not.toHaveBeenCalled()
    expect(screen.getByText(/Everything in the folder goes with it/)).toBeTruthy()
    await press(() => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Move to trash' })))
    expect(engine.trashFile).toHaveBeenCalledWith(DEMO, 'src')
    // A new file of that name later starts from its own text.
    await vi.waitFor(() => expect(forgotten).toContain('src/a.ts'))
    expect(tabs()).toEqual([])
  })
})

describe('closing files with the keys', () => {
  it('goes on to the next tab, so they can be closed one after the other', async () => {
    await show()
    await openA()
    await press(() => fireEvent.dblClick(item('b.ts')))
    await press(() => fireEvent.dblClick(item('readme.md')))
    const tab = (name: string) => screen.getByRole('tab', { name })
    tab('readme.md').focus()
    await press(() => fireEvent.keyDown(tab('readme.md'), { key: 'Delete' }))
    await settle(30)
    expect(document.activeElement).toBe(tab('b.ts'))
    const close = screen.getByRole('button', { name: 'Close b.ts' })
    close.focus()
    await press(() => fireEvent.click(close))
    await settle(30)
    expect(document.activeElement).toBe(tab('a.ts'))
  })
})

describe('the folder’s branch', () => {
  it('isn’t said to be none while it is read', async () => {
    let answer: () => void = () => {}
    await show({ readPlace: () => new Promise(done => { answer = () => done({ ok: true, data: { folder: '/code/demo', branch: null, isRepo: false, working: null } }) }) })
    expect(screen.queryByText('No branch')).toBeNull()
    await press(() => answer())
    expect(screen.getByText('No branch')).toBeTruthy()
  })
})

describe('the open folders', () => {
  const asked = (engine: EngineApi) => vi.mocked(engine.readFolder).mock.calls.map(([, path]) => path)
  // The next look at the disk, and what it asked for.
  const nextLook = async (engine: EngineApi) => {
    vi.mocked(engine.readFolder).mockClear()
    await act(async () => { await vi.advanceTimersByTimeAsync(LOOK_MS) })

    return [...new Set(asked(engine))].sort()
  }
  const folders = (tree: Record<string, FileEntry[]>): Partial<EngineApi> => ({ readFolder: vi.fn<EngineApi['readFolder']>(async (_place, path) => (tree[path] === undefined ? { ok: false, error: { message: 'Gone.' } } : { ok: true, data: { entries: tree[path], isCut: false } })) })
  beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }))
  afterEach(() => void vi.useRealTimers())

  it('shows what is in one now when it is opened again', async () => {
    const tree = { '': [folder('src')], src: [file('a.ts')] }
    await show(folders(tree))
    await press(() => fireEvent.click(item('src')))
    await press(() => fireEvent.click(item('src')))
    tree.src = [file('new.ts')]
    await press(() => fireEvent.click(item('src')))
    expect(item('new.ts')).toBeTruthy()
  })

  it('stays open with a new name, and the old one is not read again', async () => {
    const tree: Record<string, FileEntry[]> = { '': [folder('src')], src: [folder('deep')], 'src/deep': [file('a.ts')] }
    const { engine } = await show({ ...folders(tree), moveFile: vi.fn<EngineApi['moveFile']>(async () => {
      tree[''] = [folder('lib')]
      tree.lib = tree.src!
      tree['lib/deep'] = tree['src/deep']!
      delete tree.src

      return { ok: true, data: null }
    }) })
    await press(() => fireEvent.click(item('src')))
    await press(() => fireEvent.click(item('deep')))
    await press(() => fireEvent.keyDown(item('src'), { key: 'F2' }))
    await press(() => fireEvent.input(within(screen.getByRole('dialog')).getByRole('textbox'), { target: { value: 'lib' } }))
    await press(() => fireEvent.submit(screen.getByRole('dialog').querySelector('input')!))
    await settle()
    expect(item('a.ts')).toBeTruthy()
    expect(await nextLook(engine)).toEqual(['', 'lib', 'lib/deep'])
  })

  it('says that one is too long to show only while it shows', async () => {
    await show({ readFolder: async (_place, path) => ({ ok: true, data: { entries: path === '' ? [folder('src')] : [file('a.ts')], isCut: path === 'src' } }) })
    await press(() => fireEvent.click(item('src')))
    expect(screen.getByText(/This folder holds more than can be shown/)).toBeTruthy()
    await press(() => fireEvent.click(item('src')))
    await act(async () => { await vi.advanceTimersByTimeAsync(LOOK_MS) })
    expect(screen.queryByText(/This folder holds more than can be shown/)).toBeNull()
  })

  it('in the trash, is not read again', async () => {
    const tree: Record<string, FileEntry[]> = { '': [folder('src')], src: [] }
    const { engine } = await show({ ...folders(tree), trashFile: async () => { tree[''] = []; delete tree.src; return { ok: true, data: null } } })
    await press(() => fireEvent.click(item('src')))
    await press(() => fireEvent.keyDown(item('src'), { key: 'Delete' }))
    await press(() => fireEvent.submit(within(screen.getByRole('dialog')).getByRole('button', { name: 'Move to trash' })))
    expect(await nextLook(engine)).toEqual([''])
  })

  it('reads only the ones on screen', async () => {
    const { engine } = await show(folders({ '': [folder('src')], src: [folder('deep')], 'src/deep': [file('a.ts')] }))
    await press(() => fireEvent.click(item('src')))
    await press(() => fireEvent.click(item('deep')))
    await press(() => fireEvent.click(item('src')))
    expect(await nextLook(engine)).toEqual([''])
    await press(() => fireEvent.click(item('src')))
    expect(item('a.ts')).toBeTruthy()
  })
})

describe('a notebook that runs', () => {
  const BOOK = '{"cells":[],"metadata":{},"nbformat":4,"nbformat_minor":5}'
  it('keeps its tab, also when it was only looked at', async () => {
    let tell: (kernels: KernelInfo[]) => void = () => {}
    await show({
      readFolder: async () => ({ ok: true, data: { entries: [file('a.ipynb'), file('b.ts')], isCut: false } }),
      readFile: async (_place, path) => ({ ok: true, data: text(path === 'a.ipynb' ? BOOK : 'b') }),
      onKernels: listener => { tell = listener; return () => {} },
    })
    await press(() => fireEvent.click(item('a.ipynb')))
    await press(() => tell([{ place: DEMO, path: 'a.ipynb', state: 'starting', python: null, waiting: ['1'] }]))
    await press(() => fireEvent.click(item('b.ts')))
    expect(tabs()).toEqual(['a.ipynb', 'b.ts'])
  })

  const openBook = async (state: KernelInfo['state']) => {
    let tell: (kernels: KernelInfo[]) => void = () => {}
    const { engine } = await show({
      readFolder: async () => ({ ok: true, data: { entries: [file('a.ipynb')], isCut: false } }),
      readFile: async () => ({ ok: true, data: text(BOOK) }),
      onKernels: listener => { tell = listener; return () => {} },
    })
    await press(() => fireEvent.dblClick(item('a.ipynb')))
    await press(() => tell([{ place: DEMO, path: 'a.ipynb', state, python: '3.12.1', waiting: state === 'busy' ? ['1'] : [] }]))
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Close a.ipynb' })))

    return engine
  }

  it('isn’t closed before you say so, and then its Python ends with it', async () => {
    const engine = await openBook('busy')
    expect(tabs()).toEqual(['a.ipynb'])
    expect(engine.stopKernel).not.toHaveBeenCalled()
    await press(() => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close and stop them' })))
    expect(tabs()).toEqual([])
    expect(engine.stopKernel).toHaveBeenCalledWith(DEMO, 'a.ipynb')
  })

  it('isn’t closed either while its Python starts', async () => {
    const engine = await openBook('starting')
    expect(tabs()).toEqual(['a.ipynb'])
    expect(screen.getByRole('dialog', { name: 'Cells of a.ipynb are still running' })).toBeTruthy()
    expect(engine.stopKernel).not.toHaveBeenCalled()
  })

  // A notebook with one cell, whose runs the test answers for.
  const CELL = JSON.stringify({ cells: [{ cell_type: 'code', id: 'a', metadata: {}, execution_count: null, outputs: [], source: 'x = 1' }], metadata: {}, nbformat: 4, nbformat_minor: 5 })
  const openCell = async (over: Partial<EngineApi> = {}) => {
    let tell: (kernels: KernelInfo[]) => void = () => {}
    let print: (news: KernelNews) => void = () => {}
    const { engine } = await show({
      readFolder: async () => ({ ok: true, data: { entries: [file('a.ipynb')], isCut: false } }),
      readFile: async () => ({ ok: true, data: text(CELL) }),
      onKernels: listener => { tell = listener; return () => {} },
      onKernelNews: listener => { print = listener; return () => {} },
      ...over,
    })
    await press(() => fireEvent.dblClick(item('a.ipynb')))

    return { engine, tell: (kernels: KernelInfo[]) => press(() => tell(kernels)), print: (news: KernelNews) => press(() => print(news)) }
  }

  it('isn’t closed before you say so while Python is still looked for, and then none starts', async () => {
    const { engine } = await openCell({ runCells: vi.fn(() => new Promise(() => {})) as never })
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Run all' })))
    await press(() => fireEvent.click(screen.getByRole('button', { name: /^Close a\.ipynb/ })))
    expect(tabs()).toEqual(['a.ipynb'])
    await press(() => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close and stop them' })))
    expect(tabs()).toEqual([])
    expect(engine.stopKernel).toHaveBeenCalledWith(DEMO, 'a.ipynb')
  })

  it('that was deleted takes its Python along when it is closed', async () => {
    const { engine, tell } = await openCell({ readStamps: async (_place, paths) => ({ ok: true, data: paths.map(() => null) }) })
    await tell([{ place: DEMO, path: 'a.ipynb', state: 'idle', python: '3.12.1', waiting: [] }])
    await press(() => fireEvent.focus(window))
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Close it' })))
    expect(tabs()).toEqual([])
    expect(engine.stopKernel).toHaveBeenCalledWith(DEMO, 'a.ipynb')
    await vi.waitFor(() => expect(forgotten).toContain('a.ipynb'))
  })

  it('shows what a cell printed in its text too, so writing there keeps it', async () => {
    const asked: RunAsk[] = []
    const { print } = await openCell({ runCells: vi.fn(async (_place, _path, runs) => { asked.push(...runs); return { ok: true as const, data: null } }) })
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Run all' })))
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Text' })))
    const editor = await editorOf('a.ipynb')
    await print({ place: DEMO, path: 'a.ipynb', run: asked[0]!.run, pieces: [{ kind: 'stream', name: 'stdout', text: 'printed' }], end: { how: 'ok', count: 1 } })
    expect(editor.shown?.text).toContain('printed')
  })

  it('takes its idle Python along when it is closed', async () => {
    const engine = await openBook('idle')
    expect(tabs()).toEqual([])
    expect(engine.stopKernel).toHaveBeenCalledWith(DEMO, 'a.ipynb')
  })
})

describe('open files', () => {
  it('closing one that isn’t saved asks first: Save writes it, Don’t save lets it go', async () => {
    const { engine } = await show()
    await openA()
    await write('mine')
    const close = () => press(() => fireEvent.click(screen.getByRole('button', { name: 'Close a.ts, which isn’t saved' })))
    await close()
    expect(tabs()).toEqual(['a.ts'])
    await press(() => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' })))
    expect(engine.saveFile).toHaveBeenCalledWith(DEMO, 'src/a.ts', 'mine', 's:in src/a.ts')
    expect(tabs()).toEqual([])
    await press(() => fireEvent.click(item('a.ts')))
    await write('again')
    await close()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Don’t save' })))
    expect(engine.saveFile).toHaveBeenCalledTimes(1)
    expect(tabs()).toEqual([])
  })

  it('one looked at before shows what the disk holds now, at once', async () => {
    let words = 'old'
    await show({
      readFile: async (_place, path) => ({ ok: true, data: text(path === 'src/a.ts' ? words : 'b') }),
      readStamps: async (_place, paths) => ({ ok: true, data: paths.map(path => (path === 'src/a.ts' ? `s:${words}` : 's:b')) }),
    })
    await press(() => fireEvent.click(item('src')))
    await press(() => fireEvent.click(item('a.ts')))
    await editorOf('src/a.ts')
    await press(() => fireEvent.click(item('b.ts')))
    words = 'new'
    await press(() => fireEvent.click(item('a.ts')))
    expect((await editorOf('src/a.ts')).shown?.text).toBe('new')
  })

  it('writing in a file only looked at keeps its tab', async () => {
    await show()
    await press(() => fireEvent.click(item('src')))
    await press(() => fireEvent.click(item('a.ts')))
    await write('mine')
    await press(() => fireEvent.click(item('b.ts')))
    expect(tabs()).toEqual(['a.ts', 'b.ts'])
  })

  it('splits into two panes, and Ctrl+W closes the file in front', async () => {
    await show()
    await openA()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Split the editor' })))
    expect(tabs()).toEqual(['a.ts', 'a.ts'])
    await press(() => fireEvent.keyDown(window, { key: 'w', ctrlKey: true }))
    expect(tabs()).toEqual(['a.ts'])
  })

  it('with no file open, Ctrl+W stops here instead of closing the window', async () => {
    await show()
    const pressed = new KeyboardEvent('keydown', { key: 'w', ctrlKey: true, cancelable: true })
    await press(() => window.dispatchEvent(pressed))
    expect(pressed.defaultPrevented).toBe(true)
  })

  it('doesn’t save by itself while a session works in the folder, and says so', async () => {
    const readPlace: EngineApi['readPlace'] = async () => ({ ok: true, data: { folder: '/code/demo', branch: 'main', isRepo: true, working: 'Claude Code' } })
    const { engine } = await show({ readPlace }, true)
    expect(screen.getByText(/^Claude Code is working in this folder/)).toBeTruthy()
    await openA()
    await write('half a li')
    await settle(1_200)
    expect(engine.saveFile).not.toHaveBeenCalled()
  })

  it('doesn’t save by itself before it knows whether a session works in the folder', async () => {
    const { engine } = await show({ readPlace: () => new Promise(() => {}) }, true)
    await openA()
    await write('half a li')
    await settle(2_000)
    expect(engine.saveFile).not.toHaveBeenCalled()
  })

  it('asks that anew for another folder', async () => {
    const readPlace: EngineApi['readPlace'] = async place => (place.questId === null ? { ok: true, data: { folder: '/code/demo', branch: 'main', isRepo: true, working: null } } : new Promise(() => {}))
    const { engine } = await show({ readPlace }, true)
    await press(() => fireEvent.change(screen.getByRole('combobox', { name: 'Which folder' }), { target: { value: 'q-1' } }))
    await openA()
    await write('half a li')
    await settle(1_500)
    expect(engine.saveFile).not.toHaveBeenCalled()
  })

  it('says nothing of the folder before when the next one can’t be read', async () => {
    const readPlace: EngineApi['readPlace'] = async place => (place.questId === null ? { ok: true, data: { folder: '/code/demo', branch: 'main', isRepo: true, working: 'Claude Code' } } : { ok: false, error: { message: 'No.' } })
    await show({ readPlace })
    expect(screen.getByText('main')).toBeTruthy()
    await press(() => fireEvent.change(screen.getByRole('combobox', { name: 'Which folder' }), { target: { value: 'q-1' } }))
    expect(screen.queryByText('main')).toBeNull()
    expect(screen.queryByText(/is working in this folder/)).toBeNull()
  })

  it('says in short where the cursor is, in the pane in front', async () => {
    await show()
    await openA()
    await editorOf('src/a.ts')
    await press(() => editors[0]!.on.onCursor(10, 3))
    expect(screen.getByTitle('Line 10, column 3').textContent).toContain('10:3')
    expect(screen.getByText('TypeScript')).toBeTruthy()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Split the editor' })))
    await settle()
    await press(() => editors[1]!.on.onCursor(1, 1))
    expect(screen.getByTitle('Line 1, column 1')).toBeTruthy()
    await press(() => fireEvent.pointerDown(document.querySelector('.fl-pane:not(.on)')!))
    expect(screen.getByTitle('Line 10, column 3')).toBeTruthy()
  })

  it('saves what waited for a session once its turn ends, also after you went to another page', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      let working: string | null = 'Claude Code'
      const { engine, fire } = await show({ readPlace: async () => ({ ok: true, data: { folder: '/code/q-1', branch: 'task/q-1', isRepo: true, working } }) }, true)
      await press(() => fireEvent.change(screen.getByRole('combobox', { name: 'Which folder' }), { target: { value: 'q-1' } }))
      await openA()
      await write('mine')
      await press(leave)
      await act(async () => { await vi.advanceTimersByTimeAsync(2 * LOOK_MS + AUTO_SAVE_MS * 2) })
      expect(engine.saveFile).not.toHaveBeenCalled()
      working = null
      fire()
      await act(async () => { await vi.advanceTimersByTimeAsync(2 * LOOK_MS + AUTO_SAVE_MS * 2) })
      expect(engine.saveFile).toHaveBeenCalledWith({ realm: 'demo', questId: 'q-1' }, 'src/a.ts', 'mine', 's:in src/a.ts')
    } finally {
      vi.useRealTimers()
    }
  })

  it('lets go of a file only looked at once another takes its tab', async () => {
    const { engine } = await show()
    await press(() => fireEvent.click(item('src')))
    await press(() => fireEvent.click(item('a.ts')))
    await editorOf('src/a.ts')
    await press(() => fireEvent.click(item('b.ts')))
    await vi.waitFor(() => expect(forgotten).toEqual(['src/a.ts']))
    vi.mocked(engine.readFile).mockClear()
    await press(() => fireEvent.click(item('a.ts')))
    expect(engine.readFile).toHaveBeenCalledWith(DEMO, 'src/a.ts')
  })

  it('a picture that is gone can only be closed: there is no text to put back', async () => {
    await show({
      readFolder: async () => ({ ok: true, data: { entries: [file('tea.png')], isCut: false } }),
      readFile: async () => ({ ok: true, data: { kind: 'bytes', data: 'AAE=', bytes: 2, stamp: 's:tea' } }),
      readStamps: async () => ({ ok: true, data: [null] }),
    })
    await press(() => fireEvent.dblClick(item('tea.png')))
    await press(() => fireEvent.focus(window))
    expect(screen.getByRole('button', { name: 'Close it' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Put it back' })).toBeNull()
  })

  it('doesn’t call a file gone that is there and no text any more, and offers both', async () => {
    const { engine } = await show()
    await openA()
    await write('mine')
    vi.mocked(engine.readFile).mockResolvedValue({ ok: true, data: { kind: 'bytes', data: 'AAE=', bytes: 2, stamp: 's:other' } })
    vi.mocked(engine.readStamps).mockResolvedValue({ ok: true, data: ['s:other'] })
    await press(() => fireEvent.focus(window))
    expect(screen.queryByText('This file is gone from the disk.')).toBeNull()
    expect(screen.getByRole('button', { name: 'Keep mine' })).toBeTruthy()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Take the newer one' })))
    expect(tabs()).toEqual(['a.ts'])
    expect(screen.getByText(/^This file isn’t text/)).toBeTruthy()
  })

  it('saves by itself a moment after the last key', async () => {
    const { engine } = await show({}, true)
    await openA()
    await write('m')
    await write('mine')
    await settle(1_200)
    expect(engine.saveFile).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Saved')).toBeTruthy()
  })

  it('keeps each folder’s own tabs', async () => {
    await show()
    await openA()
    const which = screen.getByRole('combobox', { name: 'Which folder' })
    await press(() => fireEvent.change(which, { target: { value: 'q-1' } }))
    expect(tabs()).toEqual([])
    await press(() => fireEvent.change(which, { target: { value: '' } }))
    expect(tabs()).toEqual(['a.ts'])
  })

  it('edits a cell of a table and leaves the rest of the file as it was', async () => {
    const { engine } = await show()
    await press(() => fireEvent.dblClick(item('people.csv')))
    const cell = screen.getByRole('textbox', { name: 'Row 2, column 2' })
    await press(() => { fireEvent.input(cell, { target: { value: 'Paris, France' } }) })
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Save' })))
    expect(engine.saveFile).toHaveBeenCalledWith(DEMO, 'people.csv', 'name,town\nAda,"Paris, France"\n', expect.any(String))
  })
})

describe('a file that is changed in its own look', () => {
  const saveKey = (at: EventTarget) => press(() => fireEvent.keyDown(at as HTMLElement, { key: 's', ctrlKey: true }))

  it('Ctrl+S saves a table, with the cell that is still being typed', async () => {
    const { engine } = await show()
    await press(() => fireEvent.dblClick(item('people.csv')))
    const cell = screen.getByRole('textbox', { name: 'Row 2, column 2' })
    cell.focus()
    await press(() => fireEvent.input(cell, { target: { value: 'Paris' } }))
    await saveKey(cell)
    expect(engine.saveFile).toHaveBeenCalledWith(DEMO, 'people.csv', 'name,town\nAda,Paris\n', expect.any(String))
  })

  it('Ctrl+S saves a notebook', async () => {
    const { engine } = await show({
      readFolder: async () => ({ ok: true, data: { entries: [file('a.ipynb')], isCut: false } }),
      readFile: async () => ({ ok: true, data: text(JSON.stringify({ cells: [{ cell_type: 'code', id: 'a', metadata: {}, execution_count: null, outputs: [], source: 'x = 1' }], metadata: {}, nbformat: 4, nbformat_minor: 5 })) }),
    })
    await press(() => fireEvent.dblClick(item('a.ipynb')))
    const cell = screen.getByRole('textbox', { name: 'Cell 1, code' })
    await press(() => fireEvent.input(cell, { target: { value: 'x = 2' } }))
    await saveKey(cell)
    expect(engine.saveFile).toHaveBeenCalledWith(DEMO, 'a.ipynb', expect.stringContaining('x = 2'), expect.any(String))
  })

  it('Ctrl+W asks first while a cell of a table is being typed', async () => {
    await show()
    await press(() => fireEvent.dblClick(item('people.csv')))
    const cell = screen.getByRole('textbox', { name: 'Row 2, column 2' })
    cell.focus()
    await press(() => fireEvent.input(cell, { target: { value: 'Paris' } }))
    expect(screen.getByText('Not saved')).toBeTruthy()
    await press(() => fireEvent.keyDown(cell, { key: 'w', ctrlKey: true }))
    expect(tabs()).toEqual(['people.csv'])
    expect(screen.getByRole('dialog', { name: 'Save people.csv before closing it?' })).toBeTruthy()
  })
})

describe('a table or a page only looked at', () => {
  it('keeps its tab once a cell was changed', async () => {
    await show()
    await press(() => fireEvent.click(item('people.csv')))
    await press(() => { fireEvent.input(screen.getByRole('textbox', { name: 'Row 2, column 2' }), { target: { value: 'Paris' } }) })
    await press(() => fireEvent.click(item('readme.md')))
    expect(tabs()).toEqual(['people.csv', 'readme.md'])
  })

  it.each([
    ['my%20plan.md', 'docs/my plan.md'],
    ['<my plan.md#part>', 'docs/my plan.md'],
    ['../100%.md', '100%.md'],
    ['/src/a.ts', 'src/a.ts'],
  ])('a link to %s opens the file it means', async (href, path) => {
    const { engine } = await show({ readFile: vi.fn(async (_place: Place, one: string) => ({ ok: true as const, data: text(one === 'docs/start.md' ? `[Go on](${href})` : 'there') })) })
    await act(async () => ask('docs/start.md', 1))
    await settle()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Preview' })))
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Go on' })))
    expect(engine.readFile).toHaveBeenLastCalledWith(DEMO, path)
  })
})

describe('a link to a part of the page it is on', () => {
  it('opens no tab', async () => {
    const { engine } = await show({ readFile: vi.fn(async () => ({ ok: true as const, data: text('[Go on](#next)') })) })
    await act(async () => ask('docs/start.md', 1))
    await settle()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Preview' })))
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Go on' })))
    expect(tabs()).toEqual(['start.md'])
    expect(engine.readFile).not.toHaveBeenCalledWith(DEMO, 'docs')
  })
})

describe('finding', () => {
  it('Ctrl+P opens a file by part of its name', async () => {
    await show({ listFiles: async () => ({ ok: true, data: { paths: ['src/a.ts', 'src/b.ts'], isCut: false } }) })
    await press(() => fireEvent.keyDown(window, { key: 'p', ctrlKey: true }))
    const box = screen.getByRole('combobox', { name: 'Part of a file’s name' })
    await press(() => fireEvent.input(box, { target: { value: 'b' } }))
    await press(() => fireEvent.click(screen.getByRole('option', { name: 'src/b.ts' })))
    expect(tabs()).toEqual(['b.ts'])
  })

  it('Ctrl+P offers to read the names again when that failed', async () => {
    await show({ listFiles: vi.fn<EngineApi['listFiles']>().mockResolvedValueOnce({ ok: false, error: { message: 'Git is busy.' } }).mockResolvedValue({ ok: true, data: { paths: ['src/b.ts'], isCut: false } }) })
    await press(() => fireEvent.keyDown(window, { key: 'p', ctrlKey: true }))
    await press(() => fireEvent.input(screen.getByRole('combobox', { name: 'Part of a file’s name' }), { target: { value: 'b' } }))
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Try again' })))
    expect(screen.getByRole('option', { name: 'src/b.ts' })).toBeTruthy()
  })

  it('looks once after the last key, shows only the newest search, and opens a hit at its line', async () => {
    const answers: ((text: string) => void)[] = []
    const searchFiles = vi.fn<EngineApi['searchFiles']>((_place, { text: words }) => new Promise(done => answers.push(line => done({ ok: true, data: { hits: [{ path: 'src/a.ts', line: 7, column: 3, text: `${line} ${words}` }], isCut: false } }))))
    await show({ searchFiles })
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Search' })))
    const box = screen.getByRole('searchbox', { name: 'Find in files' })
    fireEvent.input(box, { target: { value: 'pa' } })
    fireEvent.input(box, { target: { value: 'parse' } })
    await settle(350)
    expect(searchFiles).toHaveBeenCalledTimes(1)
    fireEvent.input(box, { target: { value: 'parser' } })
    await settle(350)
    await press(() => { answers[1]!('new'); answers[0]!('old') })
    expect(screen.queryByText('old parse')).toBeNull()
    await press(() => fireEvent.click(screen.getByRole('button', { name: /new parser/ })))
    const editor = await editorOf('src/a.ts')
    await vi.waitFor(() => expect(editor.at).toEqual([7, 3]))
  })

  it('takes the keyboard to the search when asked, and keeps its words while you look elsewhere', async () => {
    const searchFiles = vi.fn<EngineApi['searchFiles']>(async () => ({ ok: true, data: { hits: [], isCut: false } }))
    await show({ searchFiles })
    const box = () => screen.getByRole('searchbox', { name: 'Find in files' }) as HTMLInputElement
    await press(() => fireEvent.keyDown(window, { key: 'F', ctrlKey: true, shiftKey: true }))
    expect(document.activeElement).toBe(box())
    await press(() => fireEvent.input(box(), { target: { value: 'parse' } }))
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Files' })))
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Search' })))
    expect(box().value).toBe('parse')
    expect(document.activeElement).toBe(box())
    expect([box().selectionStart, box().selectionEnd]).toEqual([0, 5])
    // Asked for again while it is there already.
    box().blur()
    await press(() => fireEvent.keyDown(window, { key: 'f', ctrlKey: true, shiftKey: true }))
    expect(document.activeElement).toBe(box())
  })

  it('searches again on Enter, since the files may have changed', async () => {
    const searchFiles = vi.fn<EngineApi['searchFiles']>(async () => ({ ok: true, data: { hits: [], isCut: false } }))
    await show({ searchFiles })
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Search' })))
    const box = screen.getByRole('searchbox', { name: 'Find in files' })
    fireEvent.input(box, { target: { value: 'parse' } })
    await settle(350)
    expect(searchFiles).toHaveBeenCalledTimes(1)
    await press(() => fireEvent.keyDown(box, { key: 'Enter' }))
    expect(searchFiles).toHaveBeenCalledTimes(2)
  })

  it('offers to search again after a search that failed', async () => {
    const searchFiles = vi.fn<EngineApi['searchFiles']>().mockResolvedValueOnce({ ok: false, error: { message: 'Git is busy.' } }).mockResolvedValue({ ok: true, data: { hits: [{ path: 'src/a.ts', line: 7, column: 3, text: 'parse it' }], isCut: false } })
    await show({ searchFiles })
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Search' })))
    fireEvent.input(screen.getByRole('searchbox', { name: 'Find in files' }), { target: { value: 'parse' } })
    await settle(350)
    expect(screen.getByRole('alert').textContent).toContain('Git is busy.')
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Try again' })))
    expect(screen.getByRole('button', { name: /parse it/ })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('tidies up only where it was asked to, not in the pane picked next', async () => {
    await show()
    await openA()
    await editorOf('src/a.ts')
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Split the editor' })))
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Tidy up' })))
    await settle()
    const panes = document.querySelectorAll('.fl-pane')
    await press(() => fireEvent.pointerDown([...panes].find(pane => !pane.classList.contains('on'))!))
    await settle()
    const formats = () => editors.map(one => one.formats).reduce((all, one) => all + one)
    expect(formats()).toBe(1)
    // And again when it is asked for again.
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Tidy up' })))
    expect(formats()).toBe(2)
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Tidy up' })))
    expect(formats()).toBe(3)
  })

  it('gives the editor the files the open one brings in, so go to definition leads there', async () => {
    const { engine } = await show()
    vi.mocked(engine.readFile).mockImplementation(async (_place, path) => ({ ok: true, data: { kind: 'text', text: path === 'src/a.ts' ? "import { w } from './w'" : 'export const w = 1', stamp: 's1', isReadOnly: false } }))
    vi.mocked(engine.firstThere).mockResolvedValue({ ok: true, data: ['src/w.ts'] })
    await press(() => ask('src/a.ts', 1))
    const editor = await editorOf('src/a.ts')
    await vi.waitFor(() => expect(learned).toEqual(['src/w.ts typescript']))
    await press(() => editor.on.onGoTo('src/w.ts', 1, 14))
    const other = await editorOf('src/w.ts')
    await vi.waitFor(() => expect(other.at).toEqual([1, 14]))
  })

  it('a file asked for from the chat opens at its line', async () => {
    await show()
    await press(() => ask('src/a.ts', 12))
    const editor = await editorOf('src/a.ts')
    await vi.waitFor(() => expect(editor.at).toEqual([12, 1]))
    // Coming back to its tab later doesn't jump there again.
    editor.at = null
    await press(() => fireEvent.dblClick(item('readme.md')))
    await press(() => fireEvent.click(screen.getByRole('tab', { name: 'a.ts' })))
    await settle(60)
    expect(editors.at(-1)!.at).toBeNull()
  })
})

describe('changing lines by words', () => {
  const openBox = async (over: Partial<EngineApi> = {}) => {
    const fake = await show(over)
    await openA()
    await editorOf('src/a.ts')
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Change with words' })))
    const box = screen.getByRole('textbox', { name: 'What should change in lines 2 to 3?' })
    const send = async (wish: string) => {
      fireEvent.input(box, { target: { value: wish } })
      await press(() => fireEvent.keyDown(box, { key: 'Enter' }))
      await settle()
    }

    return { ...fake, box, send }
  }

  it('shows what was written, and changes nothing until it is taken', async () => {
    const { engine, box, send } = await openBox()
    expect(document.activeElement).toBe(box)
    await send('make it loud')
    expect(engine.rewrite).toHaveBeenCalledWith('demo', { path: 'src/a.ts', before: 'one\n', picked: 'two\n', after: '', wish: 'make it loud' })
    expect(screen.getByText('Written by gpt-oss:20b. Nothing has changed yet.')).toBeTruthy()
    expect(screen.queryByText('Not saved')).toBeNull()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Use it' })))
    expect(screen.getByText('Not saved')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Use it' })).toBeNull()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Save' })))
    expect(engine.saveFile).toHaveBeenCalledWith(DEMO, 'src/a.ts', 'one\nTWO\n', 's:in src/a.ts')
  })

  it('leaves it with Escape, and keeps the words to ask again', async () => {
    const { box, send } = await openBox()
    await send('make it loud')
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Ask again' })))
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: /What should change/ }).value).toBe('make it loud')
    await press(() => fireEvent.keyDown(screen.getByRole('textbox', { name: /What should change/ }), { key: 'Escape' }))
    expect(screen.queryByRole('textbox', { name: /What should change/ })).toBeNull()
    expect(screen.queryByText('Not saved')).toBeNull()
    expect(box.isConnected).toBe(false)
  })

  it('says why nothing was written, beside the words', async () => {
    const { send, engine } = await openBox({ rewrite: vi.fn(async () => ({ ok: false as const, error: { message: 'No new lines came back.' } })) })
    await send('  ')
    expect(screen.getByRole('alert').textContent).toBe('Say what should change.')
    expect(engine.rewrite).not.toHaveBeenCalled()
    await send('make it loud')
    expect(screen.getByRole('alert').textContent).toBe('No new lines came back.')
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: /What should change/ }).value).toBe('make it loud')
  })

  it('stops a model that is writing, also when the file is closed', async () => {
    const { send, engine } = await openBox({ rewrite: vi.fn(() => new Promise(() => {})) as never })
    await send('make it loud')
    expect(screen.getByText(/^Writing\. /)).toBeTruthy()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Stop' })))
    expect(engine.stopRewrite).toHaveBeenCalledTimes(1)
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Close a.ts' })))
    expect(engine.stopRewrite).toHaveBeenCalledTimes(2)
  })

  it('says when the lines are gone, and keeps what was written on screen', async () => {
    const { send } = await openBox()
    await send('make it loud')
    canPlace = false
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Use it' })))
    expect(screen.getByRole('alert').textContent).toMatch(/changed meanwhile/)
    expect(screen.getByText('Written by gpt-oss:20b. Nothing has changed yet.')).toBeTruthy()
  })
})
