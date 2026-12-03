import type { HelperNote, HelperReport, NoteSeverity, TasteChoice } from '../../../../../types'
import { isBlocking, MAX_ROUNDS, tasteState } from '../../../../../hooks/shared/records/domain/services/taste_test'
import type { TasteState } from '../../../../../hooks/shared/records/domain/services/taste_test'
import { t } from '../../../l10n/en'

// What the quest pane shows of Tea-cide's last taste-test: its notes in the
// order Rohan reads them, and what each asks of him.

export type TasteRow = { index: number; note: HelperNote; severity: NoteSeverity | null; isBlocking: boolean; suggested: TasteChoice; choice: TasteChoice | null; isDefault: boolean }

const RANK: Record<NoteSeverity, number> = { critical: 0, high: 1, medium: 2, low: 3 }

// Tea-cide suggests fixing a Medium-or-higher problem here, and leaving a
// small one for later; a matter of taste is Rohan's to wave off.
export const suggestedOf = (note: HelperNote): TasteChoice =>
  note.severity === undefined ? (note.kind === 'recommendation' ? 'fix' : 'later') : RANK[note.severity] <= RANK.medium ? 'fix' : 'later'

// A Medium-or-higher finding starts as Fix here, on Claude's list, until
// Rohan says otherwise; a smaller one waits for him undecided.
const rowOf = (note: HelperNote, index: number): TasteRow => {
  const suggested = suggestedOf(note)
  const isDefault = note.decision === undefined && suggested === 'fix'

  return { index, note, severity: note.severity ?? null, isBlocking: isBlocking(note), suggested, choice: note.decision?.choice ?? (isDefault ? 'fix' : null), isDefault }
}

// Open rows first, worst first; the ones Tea-cide saw fixed apart, folded.
export const tasteRows = (report: HelperReport): { open: TasteRow[]; fixed: TasteRow[] } => {
  const rows = report.notes.map(rowOf)
  const rank = (r: TasteRow) => (r.isBlocking ? 0 : 1) * 10 + (r.severity === null ? 2 : RANK[r.severity])

  return { open: rows.filter(r => r.note.isFixed !== true).sort((a, b) => rank(a) - rank(b) || a.index - b.index), fixed: rows.filter(r => r.note.isFixed === true) }
}

// How many open notes still wait on Rohan or on Claude.
export const tasteCounts = (report: HelperReport) => {
  const { open } = tasteRows(report)

  return { toFix: open.filter(r => r.isBlocking).length, undecided: open.filter(r => r.choice === null).length, open: open.length }
}

export type TasteSummary = { state: TasteState; round: number; maxRounds: number }

export const tasteSummary = (report: HelperReport | null): TasteSummary => ({
  state: tasteState(report ?? undefined),
  round: report?.round ?? 1,
  maxRounds: MAX_ROUNDS,
})

// The note BrewQuest drafts a quest from when Rohan makes a finding its own
// quest: one unticked line, so even BrewQuest's checklist fallback files it.
export const childNote = (questTitle: string, row: TasteRow, round: number) => {
  const severity = row.severity === null ? t.taste.noSeverity[row.note.kind] : t.taste.severity[row.severity]
  const text = row.note.text.replace(/\s+/g, ' ').trim()

  return {
    title: t.taste.child.title(text),
    body: [t.taste.child.intro(questTitle, round), '', `- [ ] ${text}`, `    - ${t.taste.child.severity(severity)}`, `    - ${t.taste.child.acceptance}`, ''].join('\n'),
  }
}

export type TasteTag = { text: string; tone: 'decide' | 'fix' | 'settled' } | null

// The panel's words: where Tea-cide sits in the order, what comes next, and
// what it says in its own voice about the last round.
export const tasteLines = (report: HelperReport | null) => {
  const { state, round, maxRounds } = tasteSummary(report)
  const counts = report === null ? { toFix: 0, undecided: 0, open: 0 } : tasteCounts(report)
  const meta = `${state === 'none' || state === 'mockups' ? t.taste.meta.mockups : t.taste.meta.screens(round, maxRounds)} · ${t.taste.short[state]}`
  const next = state === 'none' ? t.taste.next.waiting : t.taste.next[state]
  const bubble =
    report?.state === 'unread' ? t.taste.bubble.unread
    : state === 'none' ? t.taste.bubble.waiting
    : counts.open === 0 ? t.taste.bubble.nothing
    : state === 'mockups' ? t.taste.bubble.mockups(counts.open)
    : state === 'open' ? t.taste.bubble.open(counts.toFix)
    : state === 'capped' ? t.taste.bubble.capped(counts.toFix)
    : t.taste.bubble.settled
  const tag: TasteTag =
    state === 'none' ? null
    : counts.undecided > 0 ? { text: t.taste.tag.toDecide(counts.undecided), tone: 'decide' }
    : counts.toFix > 0 ? { text: t.taste.tag.toFix(counts.toFix), tone: 'fix' }
    : { text: t.taste.tag.settled, tone: 'settled' }

  return { state, round, meta, next, bubble, tag, counts }
}

// The keys the sheet answers to, one per choice.
export const CHOICE_KEYS: Partial<Record<string, TasteChoice>> = { f: 'fix', c: 'child', l: 'later', n: 'skip', a: 'again' }
export const CHOICES: readonly TasteChoice[] = ['fix', 'child', 'later', 'skip', 'again']

// The screenshot a finding is about: the width it names, or the first.
export const shotFor = (text: string, shots: readonly { width: number | null }[]): number => {
  const named = /\b(1440|900)\s*px\b/.exec(text)?.[1]
  const at = named === undefined ? -1 : shots.findIndex(s => s.width === Number(named))

  return at === -1 ? 0 : at
}
