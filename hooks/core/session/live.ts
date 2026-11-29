import type { HelperId } from '../../../types'
import type { SessionTerminal } from '../../shared/sessions/domain/entities/session_file'
import type { Ctx } from '../env/env'
import { readOptions } from './options'

// The session's own: where it works, its options, whether a turn runs, and
// what the app is told. A reload starts them over.
export const live = {
  opts: readOptions({}),
  ctx: null as Ctx | null,
  isTurnRunning: false,
  sessionId: null as string | null,
  startedAt: null as number | null,
  recordSeenAt: null as number | null,
  // The terminal it runs in, read at its first beat.
  terminal: null as SessionTerminal | null,
  // Rohan's last typed message, until his next: a helper he names in it runs
  // whatever the route says.
  typed: '',
  // Each helper started for a quest, by its agent id, so its report is saved
  // on that quest when its turn ends, in the background too.
  helperAgents: {} as Record<string, { helper: HelperId; taskId: string }>,
  // The agent ids of those whose turn is still going, so a second run of the
  // same helper on the same quest is turned away until the first reports.
  runningHelpers: new Set<string>(),
}
