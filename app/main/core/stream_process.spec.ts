import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { createLogger } from './logger'
import { npmOn, stopProcesses, streamProcess } from './stream_process'
const log = createLogger('dev', () => {})
it('delivers stdout before exit and returns the real exit code', async () => {
  let arrived!: () => void
  const first = new Promise<void>(resolve => { arrived = resolve })
  let finished = false; let output = ''
  const result = streamProcess(log, { argv: [process.execPath, '-e', "process.stdout.write('started\\n'); setTimeout(()=>{process.stderr.write('finished\\n');process.exit(3)},600)"], cwd: process.cwd() }, chunk => { output += chunk; arrived() }).then(r => { finished = true; return r })
  await first
  expect(output).toContain('started'); expect(finished).toBe(false)
  expect((await result).exitCode).toBe(3); expect(output).toContain('finished')
})
it('cancels a running process group and reports cancellation', async () => {
  const controller = new AbortController()
  const result = streamProcess(log, { argv: [process.execPath, '-e', "console.log('ready');setInterval(()=>{},1000)"], cwd: process.cwd(), signal: controller.signal }, () => controller.abort())
  expect(await result).toMatchObject({ exitCode: 130 })
  expect((await result).timedOut).not.toBe(true)
})
it('ends what the program had started too', async () => {
  const controller = new AbortController()
  const isAlive = (pid: number) => { try { process.kill(pid, 0); return true } catch { return false } }
  let child = 0
  // Through a shell, as a project's script runs: Node ends its own children by itself.
  const root = await mkdtemp(join(tmpdir(), 'queue-tea-tree-'))
  await writeFile(join(root, 'wait.cjs'), 'console.log(process.pid);setInterval(()=>{},1000)')
  const argv = process.platform === 'win32' ? ['cmd.exe', '/d', '/c', 'node', 'wait.cjs'] : ['sh', '-c', 'node wait.cjs; true']
  const from = Date.now()
  const result = streamProcess(log, { argv, cwd: root, signal: controller.signal }, chunk => { child = Number(chunk); controller.abort() })
  expect((await result).exitCode).toBe(130)
  expect(Date.now() - from).toBeLessThan(5_000)
  expect(child).toBeGreaterThan(0)
  await vi.waitFor(() => expect(isAlive(child)).toBe(false), { timeout: 5_000 })
  await rm(root, { recursive: true, force: true, maxRetries: 5 })
})
it('runs npm without a shell on Windows, where npm is a script', async () => {
  const root = await mkdtemp(join(tmpdir(), 'queue-tea-npm-'))
  try {
    const [empty, kept] = [join(root, 'empty'), join(root, 'nodejs')]
    await mkdir(join(kept, 'node_modules/npm/bin'), { recursive: true }); await mkdir(empty)
    await writeFile(join(kept, 'node_modules/npm/bin/npm-cli.js'), ''); await writeFile(join(kept, 'node.exe'), '')
    const cli = join(kept, 'node_modules/npm/bin/npm-cli.js')
    expect(npmOn(['npm', 'run', 'a & calc'], `${empty};"${kept}"`, 'win32')).toEqual([join(kept, 'node.exe'), cli, 'run', 'a & calc'])
    await rm(join(kept, 'node.exe'))
    expect(npmOn(['npm', 'run', 'b'], kept, 'win32')).toEqual(['node', cli, 'run', 'b'])
    expect(npmOn(['npm', 'run', 'b'], empty, 'win32')).toEqual(['npm', 'run', 'b'])
    expect(npmOn(['npm', 'run', 'b'], kept, 'linux')).toEqual(['npm', 'run', 'b'])
    expect(npmOn(['git', 'log'], kept, 'win32')).toEqual(['git', 'log'])
  } finally { await rm(root, { recursive: true, force: true }) }
})
it('runs the npm of this computer', async () => {
  const ran = await streamProcess(log, { argv: ['npm', '--version'], cwd: tmpdir(), env: { npm_config_update_notifier: 'false' } })
  expect(ran.stdout.trim()).toMatch(/^\d+\.\d+/)
  expect(ran.exitCode).toBe(0)
}, 30_000)
it('identifies a timeout separately from a script that exits with code 130', async () => {
  const timedOut = await streamProcess(log, { argv: [process.execPath, '-e', 'setInterval(()=>{},1000)'], cwd: process.cwd(), timeoutMs: 50 })
  expect(timedOut).toMatchObject({ exitCode: 130, timedOut: true })
  const exited = await streamProcess(log, { argv: [process.execPath, '-e', 'process.exit(130)'], cwd: process.cwd() })
  expect(exited.exitCode).toBe(130)
  expect(exited.timedOut).not.toBe(true)
})
it('bounds output and reports startup errors without hanging', async () => {
  const big = await streamProcess(log, { argv: [process.execPath, '-e', "process.stdout.write('a'.repeat(100000))"], cwd: process.cwd() })
  expect(big.stdout.length).toBeLessThanOrEqual(64000)
  expect((await streamProcess(log, { argv: ['/missing-queue-tea-test-command'], cwd: process.cwd() })).exitCode).toBe(1)
})

it('keeps talking to a program that reads as it works, until the line is closed', async () => {
  let line: { write: (text: string) => void; end: () => void } | null = null
  const heard: string[] = []
  const result = await streamProcess(log, {
    argv: [process.execPath, '-e', "process.stdin.on('data',t=>process.stdout.write('got '+t));process.stdin.on('end',()=>process.exit(4))"],
    cwd: process.cwd(),
    talk: one => { line = one; one.write('first\n') },
  }, chunk => {
    heard.push(chunk)
    if (chunk.includes('first')) line?.write('second\n')
    if (chunk.includes('second')) { line?.end(); line?.write('too late\n') }
  })
  expect(heard.join('')).toBe('got first\ngot second\n')
  expect(result.exitCode).toBe(4)
})
// A program that ends at once and leaves another behind, which holds its output open.
const leavesOneBehind = "const {spawn}=require('node:child_process');const c=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{detached:true,stdio:'inherit',windowsHide:true});c.unref();process.stdout.write('left '+c.pid+'\\n')"
const endLeft = (pid: number) => { try { process.kill(pid) } catch { /* Ended already. */ } }
it.each([['Stop', {}], ['its time limit', { timeoutMs: 1_500 }]])('a program that ended but left one behind still ends by %s', async (_by, over) => {
  const controller = new AbortController()
  let left = 0
  const running = streamProcess(log, { argv: [process.execPath, '-e', leavesOneBehind], cwd: tmpdir(), signal: controller.signal, ...over }, chunk => { left = Number(/left (\d+)/.exec(chunk)?.[1] ?? left) })
  try {
    await vi.waitFor(() => expect(left).toBeGreaterThan(0), { timeout: 5_000 })
    // Long enough for the program itself to be gone.
    await new Promise(next => setTimeout(next, 1_000))
    if (!('timeoutMs' in over)) controller.abort()
    const ended = await Promise.race([running, new Promise<'still waits'>(next => setTimeout(() => next('still waits'), 4_000))])
    expect(ended).toMatchObject({ exitCode: 130 })
  } finally { endLeft(left); await running }
}, 15_000)
it('ends all that runs when the app closes', async () => {
  let ready = 0
  const both = [1, 2].map(() => streamProcess(log, { argv: [process.execPath, '-e', "console.log('ready');setInterval(()=>{},1000)"], cwd: tmpdir() }, () => { ready += 1 }))
  await vi.waitFor(() => expect(ready).toBe(2), { timeout: 5_000 })
  stopProcesses()
  expect((await Promise.all(both)).map(one => one.exitCode)).toEqual([130, 130])
})
