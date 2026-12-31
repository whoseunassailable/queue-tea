import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn, spawnSync } from 'node:child_process'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { DRIVER, driverLine } from '../domain/driver'
import type { DriverLine } from '../domain/driver'
import { findPython, startDriver, venvsFor } from './python'
import type { Driver } from './python'

describe('which Python runs a notebook', () => {
  it('is the project’s own first: beside the notebook, above it, then the realm’s', () => {
    expect(venvsFor('/tree/lab/one', '/tree', '/repo', 'darwin')).toEqual(['/tree/lab/one', '/tree/lab', '/tree', '/repo'].flatMap(folder => ['.venv', 'venv'].map(name => join(folder, name, 'bin/python'))))
    expect(venvsFor('/repo', '/repo', '/repo', 'win32')).toEqual([join('/repo/.venv/Scripts/python.exe'), join('/repo/venv/Scripts/python.exe')])
  })

  const host = (kernels: string[], there: string[]) => ({
    exists: async (path: string) => there.includes(path),
    run: async ([file = '', flag]: string[], cwd?: string) => {
      expect(cwd).toBe('/home')
      const isFine = flag === '--version' ? there.includes(file) : kernels.includes(file)

      return { exitCode: isFine ? 0 : 1, stdout: '', stderr: '' }
    },
  }) as unknown as Parameters<typeof findPython>[0]
  const find = async (name: string) => (name === 'py' ? null : `/bin/${name}`)

  it('is the first that has a kernel', async () => {
    expect(await findPython(host(['/v/b', '/bin/python'], ['/v/a', '/v/b']), find, '/home', ['/v/none', '/v/a', '/v/b'])).toEqual({ kind: 'found', file: '/v/b' })
    expect(await findPython(host(['/bin/python'], ['/v/a']), find, '/home', ['/v/a'])).toEqual({ kind: 'found', file: '/bin/python' })
  })

  it('names the first real one when none has a kernel, and knows when there is none at all', async () => {
    expect(await findPython(host([], ['/v/a', '/bin/python']), find, '/home', ['/v/a'])).toEqual({ kind: 'bare', file: '/v/a' })
    expect(await findPython(host([], ['/bin/python']), find, '/home', [])).toEqual({ kind: 'bare', file: '/bin/python' })
    expect(await findPython(host([], []), find, '/home', [])).toEqual({ kind: 'none' })
  })
})

describe('what the program says', () => {
  it('is read line by line, and anything else is left out', () => {
    expect(driverLine('{"ready":"3.12.1"}')).toEqual({ ready: '3.12.1' })
    expect(driverLine('{"run":"1","end":{"how":"ok"}}')).toEqual({ run: '1', end: { how: 'ok' } })
    for (const line of ['', 'warning: x', 'null', '7', '{"run":1}', '{"run":"1"}']) expect(driverLine(line)).toBeNull()
  })
})

// The real thing, where this computer has Python with a kernel.
const python = ['python', 'python3'].find(name => spawnSync(name, ['-c', 'import ipykernel, jupyter_client']).status === 0)
describe.skipIf(python === undefined)('a real kernel', () => {
  let folder: string
  let driver: Driver
  let isOver = false
  const said: DriverLine[] = []
  const until = async (isIt: (line: DriverLine) => boolean): Promise<DriverLine> => {
    for (let i = 0; i < 1_200; i += 1) {
      const found = said.find(isIt)
      if (found !== undefined) return found
      await new Promise(resolve => setTimeout(resolve, 25))
    }
    throw new Error(`never came, only ${JSON.stringify(said).slice(0, 2_000)}`)
  }
  const endOf = (run: string) => until(line => 'end' in line && line.run === run)
  const piecesOf = (run: string) => said.flatMap(line => ('piece' in line && line.run === run ? [line.piece] : []))

  const begin = async () => {
    said.length = 0
    isOver = false
    driver = startDriver({ python: python!, folder, home: tmpdir(), env: process.env }, { onLine: line => { const one = driverLine(line); if (one !== null) said.push(one) }, onEnd: () => { isOver = true } })
    await until(line => 'ready' in line)
  }
  beforeAll(async () => {
    folder = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea kernel ü-')))
    await begin()
  }, 60_000)
  afterAll(async () => {
    driver.kill()
    await rm(folder, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 })
  }, 30_000)

  it('runs a cell in the notebook’s folder, and remembers for the next', async () => {
    driver.send({ op: 'run', run: '1', code: 'import os\nhere = os.getcwd()\nprint("grüße \'")\n6 * 7' })
    expect(await endOf('1')).toEqual({ run: '1', end: { how: 'ok', count: 1 } })
    expect(piecesOf('1')).toEqual([{ kind: 'stream', name: 'stdout', text: 'grüße \'\n' }, { kind: 'result', data: { 'text/plain': '42' }, metadata: {}, count: 1 }])
    driver.send({ op: 'run', run: '2', code: 'print(here)' })
    await endOf('2')
    expect(piecesOf('2')).toEqual([{ kind: 'stream', name: 'stdout', text: `${folder}\n` }])
  }, 30_000)

  it('skips what waits behind a cell that fails, and is stopped in the middle of one', async () => {
    driver.send({ op: 'run', run: '3', code: '1/0' })
    driver.send({ op: 'run', run: '4', code: 'print("never")' })
    expect(await endOf('4')).toEqual({ run: '4', end: { how: 'skipped', count: null } })
    expect(piecesOf('3')).toMatchObject([{ kind: 'error', name: 'ZeroDivisionError' }])
    expect(piecesOf('4')).toEqual([])
    driver.send({ op: 'run', run: '5', code: 'print("on")\nwhile True: pass' })
    await until(line => 'piece' in line && line.run === '5')
    driver.send({ op: 'interrupt' })
    expect(await endOf('5')).toMatchObject({ end: { how: 'error' } })
    expect(piecesOf('5').at(-1)).toMatchObject({ kind: 'error', name: 'KeyboardInterrupt' })
  }, 30_000)

  // A crash of the app closes the pipe and says nothing.
  it('ends when nobody is there to tell it anything any more', async () => {
    const child = spawn(python!, ['-u', '-c', DRIVER, folder], { cwd: tmpdir(), stdio: ['pipe', 'pipe', 'ignore'] })
    const ended = new Promise(resolve => child.on('close', resolve))
    await new Promise(resolve => child.stdout.once('data', resolve))
    child.stdin.end()
    expect(await ended).toBe(0)
  }, 45_000)

  const isRunning = (pid: number): boolean => {
    try {
      return process.kill(pid, 0)
    } catch {
      return false
    }
  }
  const gone = async (pid: number) => {
    for (let i = 0; i < 600 && (isRunning(pid) || !isOver); i += 1) await new Promise(resolve => setTimeout(resolve, 25))

    return !isRunning(pid) && isOver
  }

  it.each([
    ['when it is told to', () => driver.send({ op: 'stop' })],
    // As when the app goes: nothing is left running behind it.
    ['when the program that holds it is killed', () => driver.kill()],
  ])('ends, and its kernel with it, %s', async (_when, stop) => {
    if (isOver) await begin()
    driver.send({ op: 'run', run: 'pid', code: 'import os\nprint(os.getpid())' })
    await endOf('pid')
    const pid = Number((piecesOf('pid').at(-1) as { text: string }).text)
    expect(isRunning(pid)).toBe(true)
    stop()
    expect(await gone(pid)).toBe(true)
  }, 45_000)
})
