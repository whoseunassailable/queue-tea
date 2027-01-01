import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { KernelInfo, KernelNews, RunAsk } from '../../../../../shared/kernel'
import { fakeEngine } from '../../../../test_support'
import { fileStores } from './file_store'
import type { FileStores } from './file_store'

const PLACE = { realm: 'demo', questId: null }
const PATH = 'lab/a.ipynb'
type Cell = { cell_type: string; id: string; metadata: object; source: string | string[]; outputs?: unknown[]; execution_count?: number | null }
const code = (id: string, source: string, outputs: unknown[] = []): Cell => ({ cell_type: 'code', id, metadata: {}, execution_count: null, source, outputs })
const BOOK = [code('a', 'x = 1'), { cell_type: 'markdown', id: 'm', metadata: {}, source: '# Tea' }, code('blank', ' \n'), code('b', 'x', [{ output_type: 'stream', name: 'stdout', text: ['old\n'] }])]
const textOf = (cells: Cell[]) => JSON.stringify({ cells, metadata: {}, nbformat: 4, nbformat_minor: 5 }, null, 1)

let engine: EngineApi
let stores: FileStores
let asked: RunAsk[]
let tell: (kernels: KernelInfo[]) => void
let print: (news: KernelNews) => void
let answer: Awaited<ReturnType<EngineApi['runCells']>>

const store = () => stores.of(PLACE)
const doc = () => store().getState().get(PATH)!
const cells = () => (JSON.parse(doc().text) as { cells: Cell[] }).cells
const news = (run: number, pieces: KernelNews['pieces'], end: KernelNews['end'] = null, path = PATH) => print({ place: PLACE, path, run: asked[run]!.run, pieces, end })
const out = (text: string): KernelNews['pieces'][number] => ({ kind: 'stream', name: 'stdout', text })
const kernel = (over: Partial<KernelInfo> = {}): KernelInfo => ({ place: PLACE, path: PATH, state: 'busy', python: '3.12.1', waiting: asked.map(ask => ask.run), ...over })
const states = () => Object.fromEntries(stores.runs.statesOf(PLACE, PATH, doc().text))

beforeEach(async () => {
  asked = []
  answer = { ok: true, data: null }
  engine = fakeEngine({
    readFile: vi.fn(async () => ({ ok: true as const, data: { kind: 'text' as const, text: textOf(BOOK), stamp: 's', isReadOnly: false } })),
    runCells: vi.fn(async (_place, _path, runs) => {
      if (answer.ok) asked.push(...runs)

      return answer
    }),
    onKernels: listener => { tell = listener; return () => {} },
    onKernelNews: listener => { print = listener; return () => {} },
  }).engine
  stores = fileStores(engine)
  stores.watch()
  store().open(PATH)
  await vi.waitFor(() => expect(doc().status).toBe('ready'))
})

describe('running a notebook’s cells', () => {
  it('asks for the code there is, in order, and takes the old outputs away', async () => {
    const running = stores.runs.run(PLACE, PATH, 'all')
    expect(states()).toEqual({ 0: 'waiting', 3: 'waiting' })
    await running
    expect(engine.runCells).toHaveBeenCalledWith(PLACE, PATH, [{ run: expect.any(String) as string, code: 'x = 1' }, { run: expect.any(String) as string, code: 'x' }])
    expect(new Set(asked.map(ask => ask.run)).size).toBe(2)
    expect(cells()[3]!.outputs).toEqual([])
    tell([kernel({ state: 'starting' })])
    expect(states()).toEqual({ 0: 'waiting', 3: 'waiting' })
    tell([kernel()])
    expect(states()).toEqual({ 0: 'running', 3: 'waiting' })
  })

  it('puts what a cell prints under it, as it comes, and its number at the end', async () => {
    await stores.runs.run(PLACE, PATH, [3])
    news(0, [out('1')])
    news(0, [out('2\n')])
    expect(cells()[3]).toMatchObject({ outputs: [{ output_type: 'stream', name: 'stdout', text: ['12\n'] }], execution_count: null })
    news(0, [{ kind: 'result', data: { 'text/plain': '1' }, metadata: {}, count: 7 }], { how: 'ok', count: 7 })
    expect(cells()[3]).toMatchObject({ outputs: [{}, { output_type: 'execute_result' }], execution_count: 7 })
    expect(states()).toEqual({})
    news(0, [out('late')])
    expect(cells()[3]!.outputs).toHaveLength(2)
  })

  it('has the editor take what a cell printed, so writing in the text keeps it', async () => {
    await stores.runs.run(PLACE, PATH, [3])
    const { rev } = doc()
    news(0, [out('1')])
    expect(doc().rev).toBeGreaterThan(rev)
    expect(store().unsaved()).toEqual([PATH])
  })

  it('runs one that starts with a byte order mark', async () => {
    store().edit(PATH, `\uFEFF${textOf(BOOK)}`)
    await stores.runs.run(PLACE, PATH, [0])
    expect(asked).toMatchObject([{ code: 'x = 1' }])
    news(0, [out('1')])
    expect(doc().text.startsWith('\uFEFF{')).toBe(true)
    expect(doc().text).toContain('"1"')
  })

  it('keeps what a quick cell printed before the answer came', async () => {
    vi.mocked(engine.runCells).mockImplementationOnce(async (_place, _path, runs) => {
      asked.push(...runs)
      news(0, [out('quick')], { how: 'ok', count: 1 })

      return answer
    })
    await stores.runs.run(PLACE, PATH, [0])
    expect(cells()[0]).toMatchObject({ outputs: [{ text: ['quick'] }], execution_count: 1 })
  })

  it('follows a cell that moved while it ran, and lets one go that is gone', async () => {
    await stores.runs.run(PLACE, PATH, 'all')
    store().edit(PATH, textOf([BOOK[3]!, BOOK[1]!]))
    news(1, [out('here')], { how: 'ok', count: 2 })
    news(0, [out('nowhere')], { how: 'ok', count: 1 })
    expect(cells().map(cell => cell.outputs)).toEqual([[{ output_type: 'stream', name: 'stdout', text: ['here'] }], undefined])
  })

  it('does nothing with nothing to run', async () => {
    await stores.runs.run(PLACE, PATH, [1, 2])
    expect(engine.runCells).not.toHaveBeenCalled()
  })

  it('says why it couldn’t, keeps the old outputs, and forgets the reason at the next try', async () => {
    answer = { ok: false, error: { message: 'Install ipykernel.' } }
    await stores.runs.run(PLACE, PATH, 'all')
    expect(stores.runs.problemOf(PLACE, PATH)).toBe('Install ipykernel.')
    expect(states()).toEqual({})
    expect(cells()[3]!.outputs).toHaveLength(1)
    answer = { ok: true, data: null }
    await stores.runs.run(PLACE, PATH, 'all')
    expect(stores.runs.problemOf(PLACE, PATH)).toBeNull()
  })

  it('knows a notebook’s Python by its place and name, and only its own', async () => {
    expect(stores.runs.kernelOf(PLACE, PATH)).toBeNull()
    tell([kernel({ path: 'other.ipynb' }), kernel({ place: { realm: 'demo', questId: 'q-1' } })])
    expect(stores.runs.kernelOf(PLACE, PATH)).toBeNull()
    tell([kernel()])
    expect(stores.runs.kernelOf(PLACE, PATH)?.python).toBe('3.12.1')
  })

  it('tells who listens, and learns at the start which are running', async () => {
    const heard = vi.fn()
    const stop = stores.runs.subscribe(heard)
    tell([])
    expect(heard).toHaveBeenCalledTimes(1)
    stop()
    tell([])
    expect(heard).toHaveBeenCalledTimes(1)
    const again = fileStores({ ...engine, readKernels: async () => ({ ok: true, data: [kernel({ waiting: [] })] }) })
    again.watch()
    await vi.waitFor(() => expect(again.runs.kernelOf(PLACE, PATH)).not.toBeNull())
  })

  it('stops what runs, and ends its Python, each where it was asked', async () => {
    tell([kernel()])
    await stores.runs.interrupt(PLACE, PATH)
    expect(engine.interruptKernel).toHaveBeenCalledWith(PLACE, PATH)
    await stores.runs.end(PLACE, PATH)
    expect(engine.stopKernel).toHaveBeenCalledWith(PLACE, PATH)
  })

  it('asks nothing to end where no Python is', async () => {
    await stores.runs.end(PLACE, PATH)
    expect(engine.stopKernel).not.toHaveBeenCalled()
  })
})
