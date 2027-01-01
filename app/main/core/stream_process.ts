import { spawn } from 'node:child_process'
import type { RunResult } from '../../../hooks/core/host/host'
import type { Logger } from './logger'
import { childEnv, safely } from './programs'

// Input that stays open, for a program you talk with while it works.
export type ProcessLine = { write: (text: string) => void; end: () => void }
export type ProcessRequest = { argv: string[]; cwd: string; env?: NodeJS.ProcessEnv; signal?: AbortSignal; timeoutMs?: number; input?: string; talk?: (line: ProcessLine) => void }
export type ProcessResult = RunResult & { timedOut?: boolean }
export type OutputSink = (chunk: string) => void
const OUTPUT_LIMIT = 64_000
const KILL_GRACE_MS = 2_000
const running = new Set<() => void>()
export const stopProcesses = () => { for (const stop of running) stop() }
// One process group per user action. Stream before exit; stop children too on
// cancellation/timeouts. Output stays bounded even for a very noisy command.
export const streamProcess = (log: Logger, request: ProcessRequest, output?: OutputSink): Promise<ProcessResult> => new Promise(resolve => {
  let stdout = ''; let stderr = ''; let stopped = false; let settled = false; let timedOut = false
  const [program, ...args] = safely(request.argv)
  const child = spawn(program!, args, { cwd: request.cwd, env: { ...childEnv(process.env), ...request.env }, detached: process.platform !== 'win32', stdio: [request.input === undefined && request.talk === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'] })
  let force: ReturnType<typeof setTimeout> | undefined
  const kill = (signal: NodeJS.Signals) => {
    try {
      if (child.pid) process.platform === 'win32' ? child.kill(signal) : process.kill(-child.pid, signal)
    } catch (err) { if ((err as NodeJS.ErrnoException).code !== 'ESRCH') log.error('stopping a process failed', err) }
  }
  const stop = () => {
    if (stopped || settled) return
    stopped = true; kill('SIGTERM'); force = setTimeout(() => kill('SIGKILL'), KILL_GRACE_MS)
  }
  running.add(stop)
  const timeout = request.timeoutMs ? setTimeout(() => {
    if (stopped || settled) return
    timedOut = true; stop()
  }, request.timeoutMs) : undefined
  const finish = (exitCode: number) => {
    if (settled) return
    settled = true; running.delete(stop); clearTimeout(timeout); clearTimeout(force); request.signal?.removeEventListener('abort', stop)
    resolve({ exitCode: stopped ? 130 : exitCode, stdout, stderr, ...(timedOut ? { timedOut: true } : {}) })
  }
  const chunk = (text: string, isError: boolean) => {
    if (isError) stderr = (stderr + text).slice(-OUTPUT_LIMIT); else stdout = (stdout + text).slice(-OUTPUT_LIMIT)
    try { output?.(text) } catch (err) { log.error('streaming process output failed', err); stop() }
  }
  // It may end before it has read all of its input; how it ended says why.
  child.stdin?.on('error', err => log.debug(`a process stopped reading its input: ${err.message}`))
  if (request.talk === undefined) child.stdin?.end(request.input)
  else request.talk({ write: text => { if (!settled && child.stdin?.writable === true) child.stdin.write(text) }, end: () => { child.stdin?.end() } })
  child.stdout!.setEncoding('utf8').on('data', (text: string) => chunk(text, false))
  child.stderr!.setEncoding('utf8').on('data', (text: string) => chunk(text, true))
  child.on('error', err => { log.error('starting a process failed', err); stderr = err.message; finish(1) })
  child.on('close', code => finish(code ?? 1))
  request.signal?.addEventListener('abort', stop, { once: true })
  if (request.signal?.aborted) stop()
})
