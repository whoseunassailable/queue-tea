import type { Logger } from '../../../core/logger'
import type { streamProcess } from '../../../core/stream_process'
import { checkPath } from '../../branches/domain/constants'
import { lineReader, seenIn } from '../../helpers/domain/helper_stream'
import type { Seen } from '../../helpers/domain/helper_stream'

// Claude Code as the chat's mind: one print-mode run in the project's folder
// that can read files and nothing else.
export const CLAUDE_TALK = { minutes: 8, promptChars: 16_000, tools: 'Read,Grep,Glob' } as const
export type ClaudeAsk = { folder: string; system: string; prompt: string; signal: AbortSignal; onDoing: (what: { kind: string; target: string | null }) => void }
export type ClaudeTalk = (ask: ClaudeAsk) => Promise<string>

export const claudeTalk = (d: { stream: typeof streamProcess; log: Logger; home: string }): ClaudeTalk => async ({ folder, system, prompt, signal, onDoing }) => {
  let last: Seen | null = null
  const lines = lineReader(line => {
    const seen = seenIn(line, '')
    if (seen === null || seen.kind === 'missing') return
    if (seen.kind === 'doing') onDoing(seen.doing)
    else last = seen
  })
  const argv = ['claude', '-p', '--tools', CLAUDE_TALK.tools, '--strict-mcp-config', '--no-session-persistence', '--append-system-prompt', system, '--output-format', 'stream-json', '--verbose', '--', prompt]
  const ran = await d.stream(d.log, { argv, cwd: folder, signal, timeoutMs: CLAUDE_TALK.minutes * 60_000, env: { PATH: checkPath(d.home, process.env.PATH) } }, lines)
  const ended = last as Seen | null
  if (ended?.kind === 'done') return ended.reply
  throw new Error(`claude ended with exit ${ran.exitCode}: ${ended?.kind === 'failed' ? ended.detail : ran.stderr.slice(-2_000)}`)
}
