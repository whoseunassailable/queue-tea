import type { HelperId, HelperNote, HelperReport, Task } from '../../../../../types'

// Tea-cide's taste-tests on a quest. Round 0 tastes Mocha Mockup's mockups
// before any code; rounds 1 to 3 taste the built screens, from screenshots
// Claude takes at 1440 and 900 px, until nothing Medium or higher is open.
// Tea-DD verifies after that, so a design problem is fixed before the tests.
export const TASTE_HELPER: HelperId = 'tea-cide'
export const MAX_ROUNDS = 3
export const SHOT_WIDTHS = [1440, 900] as const

const hasChanges = (task: Pick<Task, 'effort' | 'checkpoint'>): boolean =>
  task.effort.filesChanged > 0 || (task.checkpoint?.changes.length ?? 0) > 0

// The round Tea-cide's next run is: the mockups while nothing is built yet,
// then one more than the last round of screens.
export const nextRound = (task: Pick<Task, 'effort' | 'checkpoint' | 'helperReports'>): number => {
  if (!hasChanges(task)) return 0
  const last = task.helperReports?.[TASTE_HELPER]?.round ?? 0

  return last >= 1 ? last + 1 : 1
}

// Where the screenshots of a round go: one folder per realm, quest and round,
// beside Tea-cide's audits, so the app can show them on the quest.
export const shotsFolder = (home: string, realmKey: string, taskId: string, round: number): string =>
  `${home}/.queue-tea/teacide/shots/${realmKey}/${taskId}/round-${round}`

// The realm's key, from its record's file name.
export const realmKeyOf = (recordFile: string): string => (recordFile.split('/').pop() ?? '').replace(/\.json$/, '')

const BLOCKING: readonly NonNullable<HelperNote['severity']>[] = ['critical', 'high', 'medium']

// A finding that still stops the taste-test: Medium or higher, not fixed, and
// not waved off by Rohan. A note without a severity counts when it is a
// recommendation, since Tea-cide makes those of Medium and higher.
export const isBlocking = (note: HelperNote): boolean => {
  if (note.isFixed === true) return false
  if (note.decision !== undefined) return note.decision.choice === 'fix'

  return note.severity === undefined ? note.kind === 'recommendation' : BLOCKING.includes(note.severity)
}

// Where a quest's taste-test stands, from Tea-cide's last report.
export type TasteState = 'none' | 'mockups' | 'open' | 'settled' | 'capped'

export const tasteState = (report: HelperReport | undefined): TasteState => {
  if (report === undefined || report.state === 'unread') return 'none'
  const round = report.round ?? 1
  const isOpen = report.notes.some(isBlocking)
  if (round === 0) return 'mockups'
  if (!isOpen) return 'settled'

  return round >= MAX_ROUNDS ? 'capped' : 'open'
}

// Rohan's choices carry over to the next round: a finding Tea-cide reports
// again word for word keeps what he decided about it.
export const withDecisions = (next: HelperReport, last: HelperReport | undefined): HelperReport => {
  const decided = new Map((last?.notes ?? []).filter(n => n.decision !== undefined).map(n => [n.text, n.decision]))
  if (decided.size === 0) return next

  return { ...next, notes: next.notes.map(n => (n.decision === undefined && decided.has(n.text) ? { ...n, decision: decided.get(n.text) } : n)) }
}
