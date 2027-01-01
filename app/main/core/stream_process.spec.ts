import { expect, it } from 'vitest'
import { createLogger } from './logger'
import { streamProcess } from './stream_process'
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
