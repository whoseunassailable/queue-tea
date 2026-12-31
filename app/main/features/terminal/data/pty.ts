import { createRequire } from 'node:module'
import { join } from 'node:path'

export type PtyAsk = { file: string; args: string[]; folder: string; env: Record<string, string>; columns: number; rows: number }
export type Pty = { pid: number; write: (text: string) => void; resize: (columns: number, rows: number) => void; kill: () => void }
export type StartPty = (ask: PtyAsk, onText: (text: string) => void, onEnd: (exitCode: number) => void) => Pty

// A real terminal: node-pty over ConPTY on Windows and a pty elsewhere. It is
// loaded from the folder it is shipped in (tools/pack_pty.mjs), and only when
// the first terminal opens, so without it everything else still works.
export const startPtyFrom = (folder: string): StartPty => (ask, onText, onEnd) => {
  const { spawn } = createRequire(join(folder, 'package.json'))(folder) as typeof import('node-pty')
  const pty = spawn(ask.file, ask.args, { name: 'xterm-256color', cols: ask.columns, rows: ask.rows, cwd: ask.folder, env: ask.env })
  pty.onData(onText)
  pty.onExit(({ exitCode }) => onEnd(exitCode))

  return { pid: pty.pid, write: text => pty.write(text), resize: (columns, rows) => pty.resize(columns, rows), kill: () => pty.kill() }
}
