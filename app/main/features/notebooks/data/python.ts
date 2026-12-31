import { spawn } from 'node:child_process'
import { dirname, join } from 'node:path'

import type { Host } from '../../../../../hooks/core/host/host'
import { shellEnv } from '../../terminal/domain/shells'
import { DRIVER, PROBE } from '../domain/driver'

export type PythonFound = { kind: 'found'; file: string } | { kind: 'bare'; file: string } | { kind: 'none' }
type FindProgram = (name: string) => Promise<string | null>

const inVenv = (folder: string, platform: NodeJS.Platform): string => (platform === 'win32' ? join(folder, 'Scripts/python.exe') : join(folder, 'bin/python'))

// The places a project keeps its own Python: the notebook's folder and those
// above it, up to the realm's. A quest's worktree has none, so its realm's
// folder is looked in too.
export const venvsFor = (notebookFolder: string, placeFolder: string, realmFolder: string, platform: NodeJS.Platform): string[] => {
  const folders: string[] = []
  for (let at = notebookFolder; ; at = dirname(at)) {
    folders.push(at)
    if (at === placeFolder || dirname(at) === at) break
  }

  return [...new Set([...folders, realmFolder])].flatMap(folder => ['.venv', 'venv'].map(name => inVenv(join(folder, name), platform)))
}

// The first Python that can run a kernel. With none, the first one there is,
// so its owner can be told what to install, and where.
export const findPython = async (host: Host, find: FindProgram, home: string, venvs: readonly string[]): Promise<PythonFound> => {
  let bare: string | null = null
  const canRun = async (file: string): Promise<boolean> => {
    // From the home folder: a file of the project's named like a package isn't it.
    const ran = await host.run([file, '-c', PROBE], home)
    // The shop's stand-in for Python on Windows has no version to tell.
    if (ran.exitCode !== 0 && bare === null && (await host.run([file, '--version'], home)).exitCode === 0) bare = file

    return ran.exitCode === 0
  }
  for (const file of venvs) if ((await host.exists(file)) && (await canRun(file))) return { kind: 'found', file }
  for (const name of ['python3', 'python', 'py']) {
    const file = await find(name)
    if (file !== null && (await canRun(file))) return { kind: 'found', file }
  }

  return bare === null ? { kind: 'none' } : { kind: 'bare', file: bare }
}

export type Driver = { send: (ask: { op: 'run'; run: string; code: string } | { op: 'interrupt' } | { op: 'stop' }) => void; kill: () => void }
export type StartDriver = (ask: { python: string; folder: string; home: string; env: NodeJS.ProcessEnv }, on: { onLine: (line: string) => void; onEnd: (said: string) => void }) => Driver

export const startDriver: StartDriver = ({ python, folder, home, env }, { onLine, onEnd }) => {
  const child = spawn(python, ['-u', '-X', 'utf8', '-c', DRIVER, folder], { cwd: home, env: shellEnv(env), windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
  let rest = ''
  let errors = ''
  let hasEnded = false
  const end = (why: string) => {
    if (hasEnded) return
    hasEnded = true
    onEnd(why)
  }
  child.stdout.setEncoding('utf8').on('data', (text: string) => {
    const lines = (rest + text).split('\n')
    rest = lines.pop() ?? ''
    lines.forEach(onLine)
  })
  child.stderr.setEncoding('utf8').on('data', (text: string) => { errors = (errors + text).slice(-4_000) })
  // It ended between a check and a write: its end is told by itself.
  child.stdin.on('error', () => {})
  child.on('error', err => end(err.message))
  child.on('close', () => end(errors))

  return {
    send: ask => void child.stdin.write(`${JSON.stringify(ask)}\n`),
    // The kernel ends itself once this program is gone.
    kill: () => void child.kill(),
  }
}
