import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Reply } from '../../../../shared/engine_api'
import { KERNEL_LIMITS } from '../../../../shared/kernel'
import type { KernelInfo, KernelNews } from '../../../../shared/kernel'
import { createLogger } from '../../../core/logger'
import { MESSAGES } from '../../../core/messages'
import { Refusal } from '../../../core/reply'
import type { PythonFound } from '../data/python'
import { KERNEL_TIMES, kernelApi } from './kernel_api'

const PLACE = { realm: 'demo', questId: null }
type Started = { python: string; folder: string; sent: unknown[]; isKilled: boolean; line: (said: unknown) => void; end: (why?: string) => void }
let started: Started[]
let told: KernelInfo[][]
let news: KernelNews[]
let python: PythonFound
// Set to let the search for Python take its time.
let looking: Promise<void> | null
let api: ReturnType<typeof kernelApi>

const data = <T>(answer: Reply<T>): T => {
  if (!answer.ok) throw new Error(`should succeed: ${answer.error.message}`)

  return answer.data
}
const refused = <T>(answer: Reply<T>): string => (answer.ok ? 'was not refused' : answer.error.message)
const settle = () => new Promise(resolve => setTimeout(resolve, KERNEL_TIMES.batchMs + 15))
const run = (name: string, code = 'x') => ({ run: name, code })
const states = () => told.at(-1)?.map(kernel => kernel.state)

beforeEach(() => {
  started = []
  told = []
  news = []
  python = { kind: 'found', file: '/p/python' }
  looking = null
  api = kernelApi({
    log: createLogger('dev', () => {}),
    locate: async (_place, path) => {
      if (typeof path !== 'string' || path.startsWith('..')) throw new Refusal(MESSAGES.filePath)

      return { folder: '/repo', full: `/repo/${path}`, realmFolder: '/repo' }
    },
    python: async () => { await looking; return python },
    start: ({ python: file, folder }, on) => {
      const mine: Started = { python: file, folder, sent: [], isKilled: false, line: said => on.onLine(JSON.stringify(said)), end: (why = '') => on.onEnd(why) }
      started.push(mine)

      return { send: ask => mine.sent.push(ask), kill: () => { mine.isKilled = true } }
    },
    tell: list => told.push(list),
    say: one => news.push(one),
  })
})

describe('running cells', () => {
  it('starts a kernel in the notebook’s own folder, and runs once it is ready, in order', async () => {
    data(await api.runCells(PLACE, 'lab/a.ipynb', [run('1', 'a = 1'), run('2', 'a')]))
    expect(started).toMatchObject([{ python: '/p/python', folder: '/repo/lab', sent: [] }])
    expect(told.at(-1)).toEqual([{ place: PLACE, path: 'lab/a.ipynb', state: 'starting', python: null, waiting: ['1', '2'] }])
    started[0]?.line({ ready: '3.12.1' })
    expect(started[0]?.sent).toEqual([{ op: 'run', run: '1', code: 'a = 1' }, { op: 'run', run: '2', code: 'a' }])
    expect(told.at(-1)?.[0]).toMatchObject({ state: 'busy', python: '3.12.1' })
    data(await api.runCells(PLACE, 'lab/a.ipynb', [run('3')]))
    expect(started).toHaveLength(1)
    expect(started[0]?.sent).toHaveLength(3)
  })

  it('tells what a run prints a little at a time, and its end after it', async () => {
    data(await api.runCells(PLACE, 'a.ipynb', [run('1')]))
    started[0]?.line({ ready: '3' })
    const stream = (text: string) => ({ run: '1', piece: { kind: 'stream', name: 'stdout', text } })
    started[0]?.line(stream('a'))
    started[0]?.line(stream('b'))
    expect(news).toEqual([])
    await settle()
    expect(news).toEqual([{ place: PLACE, path: 'a.ipynb', run: '1', pieces: [{ kind: 'stream', name: 'stdout', text: 'ab' }], end: null }])
    started[0]?.line(stream('c'))
    started[0]?.line({ run: '1', end: { how: 'ok', count: 4 } })
    expect(news[1]).toEqual({ place: PLACE, path: 'a.ipynb', run: '1', pieces: [{ kind: 'stream', name: 'stdout', text: 'c' }], end: { how: 'ok', count: 4 } })
    expect(told.at(-1)?.[0]).toMatchObject({ state: 'idle', waiting: [] })
  })

  it('keeps printing without end from filling the notebook, and says where it stopped', async () => {
    data(await api.runCells(PLACE, 'a.ipynb', [run('1')]))
    started[0]?.line({ ready: '3' })
    const long = 'x'.repeat(KERNEL_LIMITS.streamChars - 1)
    for (const text of [long, 'yy', 'zz']) started[0]?.line({ run: '1', piece: { kind: 'stream', name: 'stdout', text } })
    started[0]?.line({ run: '1', piece: { kind: 'result', data: { 'text/plain': '1' }, metadata: {}, count: 1 } })
    await settle()
    const pieces = news.flatMap(one => one.pieces)
    expect(pieces.map(piece => (piece.kind === 'stream' ? piece.text.slice(-60) : piece.kind))).toEqual([long.slice(-59) + 'y', expect.stringContaining('1,000,000'), 'result'])
  })

  it('passes on only what it knows', async () => {
    data(await api.runCells(PLACE, 'a.ipynb', [run('1')]))
    started[0]?.line({ ready: '3' })
    for (const said of ['noise', { run: 'other', end: { how: 'ok', count: 1 } }, { run: '1', piece: { kind: 'new thing' } }]) started[0]?.line(said)
    await settle()
    expect(news).toEqual([])
    expect(states()).toEqual(['busy'])
  })

  it.each([
    ['a path outside', '../a.ipynb', [run('1')], MESSAGES.filePath],
    ['another kind of file', 'a.py', [run('1')], MESSAGES.notNotebook],
    ['no cells', 'a.ipynb', [], MESSAGES.badValue],
    ['a cell that isn’t text', 'a.ipynb', [{ run: '1', code: 7 }], MESSAGES.badValue],
  ])('refuses %s', async (_what, path, runs, message) => {
    expect(refused(await api.runCells(PLACE, path, runs))).toBe(message)
    expect(started).toEqual([])
  })

  it('says what to install, for which Python, and starts nothing', async () => {
    python = { kind: 'bare', file: 'C:/Py/python.exe' }
    expect(refused(await api.runCells(PLACE, 'a.ipynb', [run('1')]))).toBe(MESSAGES.noKernel('C:/Py/python.exe'))
    python = { kind: 'none' }
    expect(refused(await api.runCells(PLACE, 'a.ipynb', [run('1')]))).toBe(MESSAGES.noPython)
    expect(started).toEqual([])
    expect(told.at(-1) ?? []).toEqual([])
  })

  it('starts one kernel for two presses while Python is still looked for', async () => {
    await Promise.all([api.runCells(PLACE, 'a.ipynb', [run('1')]), api.runCells(PLACE, 'a.ipynb', [run('2')])])
    expect(started).toHaveLength(1)
    started[0]?.line({ ready: '3' })
    expect(started[0]?.sent).toHaveLength(2)
  })

  it('holds a few at once', async () => {
    for (let i = 0; i < KERNEL_LIMITS.open; i += 1) data(await api.runCells(PLACE, `${i}.ipynb`, [run('1')]))
    expect(refused(await api.runCells(PLACE, 'more.ipynb', [run('1')]))).toBe(MESSAGES.kernelsFull(KERNEL_LIMITS.open))
    data(await api.stopKernel(PLACE, '0.ipynb'))
    data(await api.runCells(PLACE, 'more.ipynb', [run('1')]))
  })
})

describe('stopping', () => {
  const busy = async () => {
    data(await api.runCells(PLACE, 'a.ipynb', [run('1'), run('2')]))
    started[0]?.line({ ready: '3' })
  }

  it('interrupts what runs and keeps the kernel', async () => {
    await busy()
    data(await api.interruptKernel(PLACE, 'a.ipynb'))
    expect(started[0]?.sent.at(-1)).toEqual({ op: 'interrupt' })
    expect(states()).toEqual(['busy'])
  })

  it('ends the kernel, tells every run that waited, and starts a new one next time', async () => {
    await busy()
    data(await api.stopKernel(PLACE, 'a.ipynb'))
    expect(started[0]?.sent.at(-1)).toEqual({ op: 'stop' })
    expect(news.map(one => [one.run, one.end])).toEqual([['1', { how: 'skipped', count: null }], ['2', { how: 'skipped', count: null }]])
    expect(told.at(-1)).toEqual([])
    started[0]?.line({ run: '1', end: { how: 'ok', count: 1 } })
    const before = told.length
    started[0]?.end()
    expect(news).toHaveLength(2)
    expect(told).toHaveLength(before)
    data(await api.runCells(PLACE, 'a.ipynb', [run('3')]))
    expect(started).toHaveLength(2)
  })

  it('kills one that doesn’t end by itself', async () => {
    vi.useFakeTimers()
    try {
      const running = api.runCells(PLACE, 'a.ipynb', [run('1')])
      await vi.advanceTimersByTimeAsync(1)
      await running
      await api.stopKernel(PLACE, 'a.ipynb')
      expect(started[0]?.isKilled).toBe(false)
      await vi.advanceTimersByTimeAsync(KERNEL_TIMES.graceMs + 1)
      expect(started[0]?.isKilled).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('says why when a kernel ends on its own, and what ran in it is over', async () => {
    await busy()
    started[0]?.line({ died: true })
    started[0]?.end()
    expect(news[0]).toMatchObject({ run: '1', pieces: [{ kind: 'error', value: MESSAGES.kernelDied }], end: { how: 'error' } })
    expect(news[1]).toMatchObject({ run: '2', end: { how: 'skipped' } })
    expect(told.at(-1)).toEqual([])
  })

  it('says so when it never started', async () => {
    data(await api.runCells(PLACE, 'a.ipynb', [run('1')]))
    started[0]?.end('ModuleNotFoundError: No module named x')
    expect(news[0]).toMatchObject({ run: '1', pieces: [{ kind: 'error', value: MESSAGES.kernelNeverStarted, traceback: [expect.stringContaining('No module named x')] }], end: { how: 'error' } })
  })

  it('follows a notebook that is renamed, with its folder or alone, and ends with one that is thrown away', async () => {
    data(await api.runCells(PLACE, 'lab/a.ipynb', [run('1')]))
    api.moved({ realm: 'demo', questId: 'q-1' }, 'lab', 'elsewhere')
    api.moved({ realm: 'other', questId: null }, 'lab', null)
    api.moved(PLACE, 'la', 'elsewhere')
    expect(told.at(-1)?.[0]?.path).toBe('lab/a.ipynb')
    api.moved(PLACE, 'lab', 'work')
    expect(told.at(-1)?.[0]?.path).toBe('work/a.ipynb')
    started[0]?.line({ ready: '3' })
    started[0]?.line({ run: '1', end: { how: 'ok', count: 1 } })
    expect(news.at(-1)?.path).toBe('work/a.ipynb')
    api.moved(PLACE, 'work', null)
    expect(told.at(-1)).toEqual([])
    expect(started[0]?.sent.at(-1)).toEqual({ op: 'stop' })
  })

  it('knows what still runs, and ends everything when the app goes', async () => {
    await busy()
    data(await api.runCells(PLACE, 'b.ipynb', [run('1')]))
    started[1]?.line({ ready: '3' })
    started[1]?.line({ run: '1', end: { how: 'ok', count: 1 } })
    expect(api.working()).toEqual(['a.ipynb'])
    expect(api.hasOpen()).toBe(true)
    api.endAll()
    expect(started.map(one => one.isKilled)).toEqual([true, true])
    expect(api.hasOpen()).toBe(false)
  })
})

describe('while Python is still looked for', () => {
  const asked = async (path = 'lab/a.ipynb') => {
    let found = () => {}
    looking = new Promise(resolve => { found = resolve })
    const running = api.runCells(PLACE, path, [run('1')])
    await new Promise(resolve => setTimeout(resolve))
    expect(started).toEqual([])

    return async () => { found(); const answer = await running; await settle(); return answer }
  }
  // One that was started and at once told to stop is as good as none.
  const left = () => started.filter(one => !one.isKilled && !one.sent.some(ask => (ask as { op: string }).op === 'stop'))

  it('stopping it starts nothing, and tells the run that waited', async () => {
    const found = await asked()
    data(await api.stopKernel(PLACE, 'lab/a.ipynb'))
    data(await found())
    expect(left()).toEqual([])
    expect(api.hasOpen()).toBe(false)
    expect(news.map(one => [one.run, one.end])).toEqual([['1', { how: 'skipped', count: null }]])
    // The next run is a new start.
    data(await api.runCells(PLACE, 'lab/a.ipynb', [run('2')]))
    expect(left()).toHaveLength(1)
  })

  it.each([['the notebook', 'lab/a.ipynb'], ['its folder', 'lab']])('throwing %s away starts nothing', async (_what, path) => {
    const found = await asked()
    api.moved(PLACE, path, null)
    await found()
    expect(left()).toEqual([])
    expect(api.hasOpen()).toBe(false)
  })

  it('renaming the notebook leaves no Python under its old name', async () => {
    const found = await asked()
    api.moved(PLACE, 'lab/a.ipynb', 'lab/b.ipynb')
    await found()
    expect((told.at(-1) ?? []).map(kernel => kernel.path)).not.toContain('lab/a.ipynb')
    data(await api.stopKernel(PLACE, 'lab/b.ipynb'))
    expect(left()).toEqual([])
    expect(api.hasOpen()).toBe(false)
  })

  it('the app going starts nothing', async () => {
    const found = await asked()
    api.endAll()
    await found()
    expect(left()).toEqual([])
    expect(api.hasOpen()).toBe(false)
  })
})
