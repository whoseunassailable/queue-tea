import { randomBytes } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import type { Logger } from '../../../core/logger'
import type { streamProcess } from '../../../core/stream_process'
import { checkPath } from '../../branches/domain/constants'
import { lineReader, seenIn } from '../../helpers/domain/helper_stream'
import type { Seen } from '../../helpers/domain/helper_stream'

// Claude Code as the chat's mind: one print-mode run with no tools of its own,
// in a folder of Queue-tea's. In the project's folder it would run the hooks a
// project brings along, and read a file that holds keys. It asks Queue-tea for
// what it wants to read, as a model on this computer does.
export const CLAUDE_TALK = { minutes: 8, promptChars: 60_000 } as const
export type ClaudeAsk = { system: string; prompt: string; signal: AbortSignal; onDoing: (what: { kind: string; target: string | null }) => void }
export type ClaudeTalk = (ask: ClaudeAsk) => Promise<string>

export const claudeTalk = (d: { stream: typeof streamProcess; log: Logger; home: string }): ClaudeTalk => async ({ system, prompt, signal, onDoing }) => {
  let last: Seen | null = null
  const lines = lineReader(line => {
    const seen = seenIn(line, '')
    if (seen === null || seen.kind === 'missing') return
    if (seen.kind === 'doing') onDoing(seen.doing)
    else last = seen
  })
  const cwd = join(d.home, '.queue-tea/chat/claude')
  // Both go around the command line, which Windows ends at 32,767 characters.
  const told = join(cwd, `${randomBytes(6).toString('hex')}.md`)
  const argv = ['claude', '-p', '--tools', '', '--safe-mode', '--strict-mcp-config', '--no-session-persistence', '--append-system-prompt-file', told, '--output-format', 'stream-json', '--verbose']
  await mkdir(cwd, { recursive: true })
  await writeFile(told, system)
  const ran = await d.stream(d.log, { argv, cwd, signal, input: prompt, timeoutMs: CLAUDE_TALK.minutes * 60_000, env: { PATH: checkPath(d.home, process.env.PATH) } }, lines).finally(() => rm(told, { force: true }))
  const ended = last as Seen | null
  if (ended?.kind === 'done') return ended.reply
  throw new Error(`claude ended with exit ${ran.exitCode}: ${ended?.kind === 'failed' ? ended.detail : ran.stderr.slice(-2_000)}`)
}
