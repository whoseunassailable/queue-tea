import { posix } from 'node:path'

import type { Reply } from '../../../../shared/engine_api'
import type { Place } from '../../../../shared/files'
import { KERNEL_LIMITS } from '../../../../shared/kernel'
import type { KernelInfo, KernelNews, KernelPiece, RunAsk, RunEnd } from '../../../../shared/kernel'
import type { Logger } from '../../../core/logger'
import { MESSAGES } from '../../../core/messages'
import { Refusal, reply } from '../../../core/reply'
import type { Driver, PythonFound } from '../data/python'
import { driverLine } from '../domain/driver'

export type Located = { folder: string; full: string; realmFolder: string }
export type KernelDeps = {
  log: Logger
  // From a place and a path to the disk, with every check the editor has.
  locate: (place: unknown, path: unknown) => Promise<Located>
  python: (at: Located) => Promise<PythonFound>
  start: (ask: { python: string; folder: string }, on: { onLine: (line: string) => void; onEnd: (said: string) => void }) => Driver
  tell: (kernels: KernelInfo[]) => void
  say: (news: KernelNews) => void
}
export const KERNEL_TIMES = { batchMs: 80, graceMs: 4_000 } as const

type Kernel = { info: KernelInfo; driver: Driver; asks: RunAsk[]; pieces: Map<string, KernelPiece[]>; chars: Map<string, number>; timer: ReturnType<typeof setTimeout> | null; isOver: boolean }
// A Python still looked for: told to stop meanwhile, it never starts.
type Start = { place: Place; path: string; isOver: boolean; going: Promise<Kernel | null> }
const PIECES: readonly KernelPiece['kind'][] = ['stream', 'display', 'result', 'update', 'error', 'clear']
const placeOf = (place: unknown): Place => {
  const { realm, questId } = (place ?? {}) as { realm?: unknown; questId?: unknown }

  return { realm: String(realm), questId: typeof questId === 'string' ? questId : null }
}
const keyOf = (place: Place, path: string): string => JSON.stringify([place.realm, place.questId, path])

// One kernel for each notebook that was run. It belongs to the app and not to
// a page, so what a cell made is still there after another page was opened.
export const kernelApi = (d: KernelDeps) => {
  const kernels = new Map<string, Kernel>()
  const starting = new Map<string, Start>()
  const tell = () => d.tell([...kernels.values()].map(({ info }) => info))

  const say = (kernel: Kernel, run: string, end: RunEnd | null) => {
    const pieces = kernel.pieces.get(run) ?? []
    kernel.pieces.delete(run)
    if (pieces.length > 0 || end !== null) d.say({ place: kernel.info.place, path: kernel.info.path, run, pieces, end })
  }
  // A loop can print thousands of times a second; the window hears a few.
  const flush = (kernel: Kernel) => {
    if (kernel.timer !== null) clearTimeout(kernel.timer)
    kernel.timer = null
    for (const run of [...kernel.pieces.keys()]) say(kernel, run, null)
  }
  const hear = (kernel: Kernel, run: string, piece: KernelPiece) => {
    const waiting = kernel.pieces.get(run) ?? []
    const add = (one: KernelPiece) => {
      const last = waiting.at(-1)
      if (one.kind === 'stream' && last?.kind === 'stream' && last.name === one.name) waiting[waiting.length - 1] = { ...last, text: last.text + one.text }
      else waiting.push(one)
    }
    if (piece.kind === 'stream') {
      const before = kernel.chars.get(run) ?? 0
      const room = KERNEL_LIMITS.streamChars - before
      kernel.chars.set(run, before + piece.text.length)
      if (room > 0) add({ ...piece, text: piece.text.slice(0, room) })
      if (room >= 0 && piece.text.length > room) waiting.push({ kind: 'stream', name: 'stderr', text: `\n${MESSAGES.outputCut(KERNEL_LIMITS.streamChars)}\n` })
    } else add(piece)
    kernel.pieces.set(run, waiting)
    kernel.timer ??= setTimeout(() => flush(kernel), KERNEL_TIMES.batchMs)
  }

  // Taken off the list at once, so the next run starts a new one.
  const over = (kernel: Kernel, first: KernelPiece | null) => {
    if (kernel.isOver) return
    kernel.isOver = true
    for (const [key, one] of kernels) if (one === kernel) kernels.delete(key)
    kernel.info.waiting.forEach((run, i) => {
      if (i === 0 && first !== null) hear(kernel, run, first)
      say(kernel, run, { how: i === 0 && first !== null ? 'error' : 'skipped', count: null })
    })
    flush(kernel)
    kernel.info = { ...kernel.info, state: 'ended', waiting: [] }
    tell()
  }
  const send = (kernel: Kernel) => {
    for (const ask of kernel.asks.splice(0)) kernel.driver.send({ op: 'run', ...ask })
  }
  const setInfo = (kernel: Kernel, info: Partial<KernelInfo>) => {
    kernel.info = { ...kernel.info, ...info }
    if (kernel.info.state !== 'starting') kernel.info.state = kernel.info.waiting.length > 0 ? 'busy' : 'idle'
    tell()
  }
  const onLine = (kernel: Kernel, line: string) => {
    const said = driverLine(line)
    if (said === null || kernel.isOver) return
    if ('ready' in said) {
      setInfo(kernel, { python: said.ready, state: 'idle' })
      send(kernel)
    } else if ('piece' in said) {
      const piece = said.piece as KernelPiece
      if (PIECES.includes(piece.kind)) hear(kernel, said.run, piece)
    } else if ('end' in said && kernel.info.waiting.includes(said.run)) {
      say(kernel, said.run, said.end as RunEnd)
      kernel.chars.delete(said.run)
      setInfo(kernel, { waiting: kernel.info.waiting.filter(run => run !== said.run) })
    }
  }

  const begin = async (start: Start, at: Located): Promise<Kernel | null> => {
    const { place, path } = start
    const python = await d.python(at)
    if (start.isOver) return null
    if (python.kind === 'none') throw new Refusal(MESSAGES.noPython)
    if (python.kind === 'bare') throw new Refusal(MESSAGES.noKernel(python.file))
    if (kernels.size >= KERNEL_LIMITS.open) throw new Refusal(MESSAGES.kernelsFull(KERNEL_LIMITS.open))
    const kernel: Kernel = { info: { place, path, state: 'starting', python: null, waiting: [] }, driver: { send: () => {}, kill: () => {} }, asks: [], pieces: new Map(), chars: new Map(), timer: null, isOver: false }
    kernels.set(keyOf(place, path), kernel)
    const folder = posix.dirname(at.full.replaceAll('\\', '/'))
    kernel.driver = d.start({ python: python.file, folder }, {
      onLine: line => onLine(kernel, line),
      onEnd: said => {
        if (kernel.isOver) return
        const hasRun = kernel.info.python !== null
        d.log.error(`a notebook's kernel ended${hasRun ? '' : ' before it began'}`, new Error(said || 'it said nothing'))
        over(kernel, { kind: 'error', name: hasRun ? 'KernelDied' : 'KernelNeverStarted', value: hasRun ? MESSAGES.kernelDied : MESSAGES.kernelNeverStarted, traceback: [[hasRun ? MESSAGES.kernelDied : MESSAGES.kernelNeverStarted, said.trim()].filter(Boolean).join('\n')] })
      },
    })

    return kernel
  }

  const asksOf = (runs: unknown): RunAsk[] => {
    const isAsk = (one: unknown): one is RunAsk => {
      const { run, code } = (one ?? {}) as Partial<Record<keyof RunAsk, unknown>>

      return typeof run === 'string' && run !== '' && run.length <= 100 && typeof code === 'string' && code.length <= KERNEL_LIMITS.codeChars
    }
    if (!Array.isArray(runs) || runs.length === 0 || runs.length > KERNEL_LIMITS.runs || !runs.every(isAsk)) throw new Refusal(MESSAGES.badValue)

    return runs.map(({ run, code }) => ({ run, code }))
  }

  const runCells = (place: unknown, path: unknown, runs: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.runCells, async () => {
      const asks = asksOf(runs)
      const at = await d.locate(place, path)
      const where = placeOf(place)
      const name = String(path)
      if (!/\.ipynb$/i.test(name)) throw new Refusal(MESSAGES.notNotebook)
      const key = keyOf(where, name)
      let kernel = kernels.get(key)
      if (kernel === undefined) {
        let start = starting.get(key)
        if (start === undefined) {
          const mine: Start = { place: where, path: name, isOver: false, going: Promise.resolve(null) }
          starting.set(key, mine)
          mine.going = begin(mine, at).finally(() => starting.get(key) === mine && starting.delete(key))
          start = mine
        }
        const begun = await start.going
        if (begun === null || begun.isOver) {
          for (const { run } of asks) d.say({ place: where, path: name, run, pieces: [], end: { how: 'skipped', count: null } })

          return null
        }
        kernel = begun
      }
      kernel.asks.push(...asks)
      setInfo(kernel, { waiting: [...kernel.info.waiting, ...asks.map(ask => ask.run)] })
      if (kernel.info.state !== 'starting') send(kernel)

      return null
    })

  const stop = (kernel: Kernel) => {
    over(kernel, null)
    kernel.driver.send({ op: 'stop' })
    setTimeout(() => kernel.driver.kill(), KERNEL_TIMES.graceMs)
  }
  const callOff = (isIt: (start: Start) => boolean) => {
    for (const [key, start] of [...starting]) {
      if (!isIt(start)) continue
      start.isOver = true
      starting.delete(key)
    }
  }
  const find = (place: unknown, path: unknown): Kernel | undefined => kernels.get(keyOf(placeOf(place), String(path)))

  return {
    readKernels: (): Promise<Reply<KernelInfo[]>> => reply(d.log, MESSAGES.runCells, async () => [...kernels.values()].map(({ info }) => info)),
    runCells,
    interruptKernel: (place: unknown, path: unknown): Promise<Reply<null>> =>
      reply(d.log, MESSAGES.stopKernel, async () => {
        find(place, path)?.driver.send({ op: 'interrupt' })

        return null
      }),
    stopKernel: (place: unknown, path: unknown): Promise<Reply<null>> =>
      reply(d.log, MESSAGES.stopKernel, async () => {
        const key = keyOf(placeOf(place), String(path))
        callOff(start => keyOf(start.place, start.path) === key)
        const kernel = kernels.get(key)
        if (kernel !== undefined) stop(kernel)

        return null
      }),
    // A notebook that got another name keeps its kernel; one thrown away has none.
    moved: (place: unknown, from: unknown, to: unknown) => {
      const { realm, questId } = placeOf(place)
      const isMoved = (one: { place: Place; path: string }) => one.place.realm === realm && one.place.questId === questId && (one.path === from || one.path.startsWith(`${String(from)}/`))
      // Its folder may be another by now, so running it again looks anew.
      callOff(isMoved)
      for (const [key, kernel] of [...kernels]) {
        const { info } = kernel
        if (!isMoved(info)) continue
        if (typeof to !== 'string') {
          stop(kernel)
          continue
        }
        const path = `${to}${info.path.slice(String(from).length)}`
        kernels.delete(key)
        kernels.set(keyOf(info.place, path), kernel)
        setInfo(kernel, { path })
      }
    },
    hasOpen: () => kernels.size > 0,
    working: () => [...kernels.values()].filter(({ info }) => info.waiting.length > 0).map(({ info }) => info.path.split('/').at(-1) ?? info.path),
    endAll: () => {
      callOff(() => true)
      for (const kernel of [...kernels.values()]) {
        over(kernel, null)
        kernel.driver.kill()
      }
    },
  }
}
export type KernelApi = ReturnType<typeof kernelApi>
