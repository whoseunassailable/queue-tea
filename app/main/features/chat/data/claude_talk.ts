import { join } from 'node:path'

import type { Logger } from '../../../core/logger'
import type { streamProcess } from '../../../core/stream_process'
import { checkPath } from '../../branches/domain/constants'
import { lineReader, parse, seenIn } from '../../helpers/domain/helper_stream'
import type { Seen } from '../../helpers/domain/helper_stream'
import { CLOUD_TALK, CloudProblem, isLimit, withRole } from './cloud_talk'
import type { CloudTalk, CloudWhy } from './cloud_talk'

// The words one line of Claude Code's output adds, while it writes.
const wordsIn = (line: string): string | null => {
  const { type, event } = (parse(line) ?? {}) as { type?: unknown; event?: { delta?: { type?: unknown; text?: unknown } } }

  return type === 'stream_event' && event?.delta?.type === 'text_delta' && typeof event.delta.text === 'string' ? event.delta.text : null
}
const whyOf = (detail: string): CloudWhy => {
  if (/ENOENT|not recognized|not found/i.test(detail)) return 'missing'
  if (isLimit(detail)) return 'limit'

  return /\/login|log ?in|api key|OAuth|authenticat/i.test(detail) ? 'signedOut' : 'failed'
}

// Claude Code as the chat's mind: one print-mode run with no tools.
export const claudeTalk = (d: { stream: typeof streamProcess; log: Logger; home: string }): CloudTalk => ({ system, prompt, signal, onText, onHeard }) =>
  withRole(d.home, 'claude', system, async (cwd, file) => {
    let last: Seen | null = null
    let text = ''
    let isHeard = false
    const lines = lineReader(line => {
      if (!isHeard) onHeard()
      isHeard = true
      const more = wordsIn(line)
      if (more !== null) {
        text += more
        onText(text)

        return
      }
      const seen = seenIn(line, '')
      if (seen?.kind === 'done' || seen?.kind === 'failed') last = seen
    })
    const argv = ['claude', '-p', '--tools', '', '--safe-mode', '--strict-mcp-config', '--no-session-persistence', '--append-system-prompt-file', join(cwd, file), '--output-format', 'stream-json', '--verbose', '--include-partial-messages']
    const ran = await d.stream(d.log, { argv, cwd, signal, input: prompt, timeoutMs: CLOUD_TALK.minutes * 60_000, env: { PATH: checkPath(d.home, process.env.PATH) } }, lines)
    const ended = last as Seen | null
    if (ended?.kind === 'done') return ended.reply
    const detail = ended?.kind === 'failed' ? ended.detail : ran.stderr.slice(-2_000)
    throw new CloudProblem(whyOf(detail), `claude ended with exit ${ran.exitCode}: ${detail}`)
  })
