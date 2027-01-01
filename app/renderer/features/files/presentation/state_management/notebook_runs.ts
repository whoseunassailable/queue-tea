import type { EngineApi } from '../../../../../shared/engine_api'
import type { Place } from '../../../../../shared/files'
import type { KernelInfo, KernelNews } from '../../../../../shared/kernel'
import { ask } from '../../../../core/api/engine_client'
import { parsed } from '../../domain/json_places'
import { readNotebook } from '../../domain/notebook'
import { cellAt, heard, NO_OUTPUTS, withOutputs } from '../../domain/run_outputs'
import type { Outputs, RunCell } from '../../domain/run_outputs'
import { keyOfPlace } from './file_store'
import type { FileStore } from './file_store'

export type CellState = 'waiting' | 'running'
type Run = { place: Place; path: string; cell: RunCell; outputs: Outputs; hasPrinted: boolean }

const isAt = (one: { place: Place; path: string }, place: Place, path: string): boolean => one.path === path && keyOfPlace(one.place) === keyOfPlace(place)

const idAt = (text: string, index: number): string | null => {
  const { id } = (parsed(text) as { cells: { id?: unknown }[] }).cells[index] ?? {}

  return typeof id === 'string' ? id : null
}

// The cells that run, whatever page is open. What they print goes into the
// notebook's text like any other edit, so it is saved with it.
export const notebookRuns = (engine: EngineApi, storeOf: (place: Place) => FileStore) => {
  let kernels: KernelInfo[] = []
  const runs = new Map<string, Run>()
  const problems = new Map<string, string>()
  const listeners = new Set<() => void>()
  const keyOf = (place: Place, path: string) => `${keyOfPlace(place)}\n${path}`
  const told = () => listeners.forEach(listener => listener())
  const kernelOf = (place: Place, path: string): KernelInfo | null => kernels.find(kernel => isAt(kernel, place, path)) ?? null

  const hasRuns = (place: Place, path: string): boolean => [...runs.values()].some(one => isAt(one, place, path))

  const write = (place: Place, path: string, change: (text: string) => string) => {
    const store = storeOf(place)
    const doc = store.getState().get(path)
    if (doc?.status !== 'ready') return
    const text = change(doc.text)
    if (text !== doc.text) store.change(path, text)
  }
  const hear = ({ place, path, run: name, pieces, end }: KernelNews) => {
    const run = runs.get(name)
    if (run === undefined) return
    run.outputs = pieces.reduce(heard, run.outputs)
    run.hasPrinted = true
    write(place, path, text => {
      const index = cellAt(text, run.cell)

      return index === null ? text : withOutputs(text, index, run.outputs.list, end?.count ?? null)
    })
    if (end === null) return
    runs.delete(name)
    told()
  }

  const run = async (place: Place, path: string, which: readonly number[] | 'all'): Promise<void> => {
    const text = storeOf(place).getState().get(path)?.text ?? ''
    const read = readNotebook(text)
    const cells = read.ok ? read.notebook.cells.filter(cell => cell.kind === 'code' && cell.source.trim() !== '' && (which === 'all' || which.includes(cell.index))) : []
    if (cells.length === 0) return
    const mine = cells.map(({ index, source }) => ({ name: `run-${crypto.randomUUID()}`, run: { place, path, cell: { id: idAt(text, index), index, source }, outputs: NO_OUTPUTS, hasPrinted: false } }))
    mine.forEach(one => runs.set(one.name, one.run))
    problems.delete(keyOf(place, path))
    told()
    const answer = await ask(engine, () => engine.runCells(place, path, mine.map(one => ({ run: one.name, code: one.run.cell.source }))))
    if (!answer.ok) {
      mine.forEach(one => runs.delete(one.name))
      problems.set(keyOf(place, path), answer.message)
    } else {
      // Only now, so a computer without Python leaves the old outputs alone.
      write(place, path, was => mine.filter(one => !one.run.hasPrinted).reduce((now, one) => {
        const index = cellAt(now, one.run.cell)

        return index === null ? now : withOutputs(now, index, [], null)
      }, was))
    }
    told()
  }
  const tried = async (place: Place, path: string, work: () => ReturnType<EngineApi['stopKernel']>) => {
    const answer = await ask(engine, work)
    if (answer.ok) return
    problems.set(keyOf(place, path), answer.message)
    told()
  }

  return {
    watch: () => {
      const adopt = (list: KernelInfo[]) => {
        kernels = list
        told()
      }
      const stops = [engine.onKernels(adopt), engine.onKernelNews(hear)]
      void ask(engine, () => engine.readKernels()).then(answer => { if (answer.ok && answer.data.length > 0) adopt(answer.data) })

      return () => stops.forEach(stop => stop())
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener)

      return () => void listeners.delete(listener)
    },
    kernelOf,
    problemOf: (place: Place, path: string): string | null => problems.get(keyOf(place, path)) ?? null,
    // Which cells wait or run, by where they are in the text as it is now.
    statesOf: (place: Place, path: string, text: string): ReadonlyMap<number, CellState> => {
      const kernel = kernelOf(place, path)
      const first = kernel?.state === 'busy' ? kernel.waiting[0] : undefined
      const found = new Map<number, CellState>()
      for (const [name, one] of runs) {
        const isMine = kernel?.waiting.includes(name) === true || isAt(one, place, path)
        const index = isMine ? cellAt(text, one.cell) : null
        if (index !== null && found.get(index) !== 'running') found.set(index, name === first ? 'running' : 'waiting')
      }

      return found
    },
    run,
    interrupt: (place: Place, path: string) => tried(place, path, () => engine.interruptKernel(place, path)),
    // Whether closing it would cut something off: a cell, or a Python on its way.
    isBusy: (place: Place, path: string): boolean => ['busy', 'starting'].includes(kernelOf(place, path)?.state ?? '') || hasRuns(place, path),
    // Ends its Python and all the cells made, also one still looked for. The
    // next run starts a new one.
    end: async (place: Place, path: string) => {
      if (kernelOf(place, path) === null && !hasRuns(place, path)) return
      const mine = [...runs].filter(([, one]) => isAt(one, place, path)).map(([name]) => name)
      await tried(place, path, () => engine.stopKernel(place, path))
      mine.forEach(name => runs.delete(name))
      told()
    },
  }
}
export type NotebookRuns = ReturnType<typeof notebookRuns>
