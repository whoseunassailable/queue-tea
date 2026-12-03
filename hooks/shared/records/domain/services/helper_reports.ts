import type { HelperId, HelperNote, HelperReport, HelperReportsById, HelperVerdict, NoteSeverity, TasteDecision } from '../../../../../types'
import { HELPER_IDS, isHelperId } from './helpers'

// Each quest helper ends its report with a fenced `queue-tea-findings` block:
// a JSON list of what it found and what it recommends. Queue-tea keeps the
// last report of each helper on the quest, shows it, hands it to the helpers
// after it, and asks Claude at done whether each recommendation was carried out.
export const REPORT_LIMITS = { text: 240, notes: 8, evidence: 300 } as const

const BLOCKS = /```queue-tea-findings[^\n]*\n([\s\S]*?)```/g
const KINDS: readonly HelperNote['kind'][] = ['finding', 'recommendation']

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const clip = (value: unknown, max: number): string => {
  if (typeof value !== 'string') return ''
  const text = value.replace(/\s+/g, ' ').trim()

  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

const SEVERITIES: readonly NoteSeverity[] = ['critical', 'high', 'medium', 'low']

// A note's kind and text, and the severity and fixed mark Tea-cide adds
// (fixed, or still there when false); the other helpers give neither, and an
// unknown severity is left off.
const noteOf = (value: unknown): HelperNote | null => {
  if (!isObject(value)) return null
  const kind = KINDS.find(k => k === value.kind)
  const text = clip(value.text, REPORT_LIMITS.text)
  if (kind === undefined || text === '') return null
  const severity = SEVERITIES.find(s => s === value.severity)

  const fixed = value.fixed ?? value.isFixed

  return { kind, text, ...(severity === undefined ? {} : { severity }), ...(typeof fixed === 'boolean' ? { isFixed: fixed } : {}) }
}

// The notes, unknown kinds, empty text and repeats dropped, at most the limit.
const notesOf = (list: unknown[]): HelperNote[] => {
  const kept: HelperNote[] = []
  for (const note of list.map(noteOf)) {
    if (note !== null && !kept.some(k => k.kind === note.kind && k.text === note.text)) kept.push(note)
  }

  return kept.slice(0, REPORT_LIMITS.notes)
}

const CHOICES: readonly TasteDecision['choice'][] = ['fix', 'child', 'later', 'skip', 'again']

const decisionOf = (value: unknown): TasteDecision | undefined => {
  if (!isObject(value)) return undefined
  const choice = CHOICES.find(c => c === value.choice)

  return choice === undefined || typeof value.at !== 'string' ? undefined : { choice, at: value.at }
}

// The report a helper's answer gives, read from its last findings block.
// `problem` says why a block didn't read, for the caller to log.
export const helperFindings = (answer: string, at: string): { report: HelperReport; problem: string | null } => {
  const block = [...answer.matchAll(BLOCKS)].at(-1)
  if (block === undefined) return { report: { state: 'unread', at, notes: [] }, problem: 'the answer has no queue-tea-findings block' }
  let list: unknown
  try {
    list = JSON.parse(block[1] ?? '')
  } catch (err) {
    return { report: { state: 'unread', at, notes: [] }, problem: err instanceof Error ? (err.stack ?? err.message) : String(err) }
  }
  if (!Array.isArray(list)) return { report: { state: 'unread', at, notes: [] }, problem: 'the findings block is not a list' }

  return { report: { state: 'reported', at, notes: notesOf(list) }, problem: null }
}

const verdictOf = (value: unknown): HelperVerdict | undefined => {
  if (!isObject(value)) return undefined
  const { implemented, evidence, at } = value

  return typeof implemented === 'boolean' && typeof evidence === 'string' && typeof at === 'string' ? { implemented, evidence: clip(evidence, REPORT_LIMITS.evidence), at } : undefined
}

// Reads a hand-edited field: a malformed report or note is dropped, never the
// task. Absent, empty or unreadable is no reports.
export const readHelperReports = (value: unknown): HelperReportsById | undefined => {
  if (!isObject(value)) return undefined
  const kept: HelperReportsById = {}
  for (const [id, r] of Object.entries(value)) {
    if (!isHelperId(id) || !isObject(r) || (r.state !== 'reported' && r.state !== 'unread') || typeof r.at !== 'string' || !Array.isArray(r.notes)) continue
    const notes = r.notes.flatMap(n => {
      const note = noteOf(n)
      const verdict = isObject(n) ? verdictOf(n.verdict) : undefined
      const decision = isObject(n) ? decisionOf(n.decision) : undefined

      return note === null ? [] : [{ ...note, ...(verdict === undefined ? {} : { verdict }), ...(decision === undefined ? {} : { decision }) }]
    })
    const round = typeof r.round === 'number' && Number.isInteger(r.round) && r.round >= 0 ? { round: r.round } : {}
    kept[id] = { state: r.state, at: r.at, notes: notes.slice(0, REPORT_LIMITS.notes), ...round }
  }

  return HELPER_IDS.some(id => kept[id] !== undefined) ? kept : undefined
}

// The helpers' work order, the brief's and the done question's. Tea-cide
// tastes Mocha Mockup's mockups and then the built screens before Tea-DD
// verifies, so a design problem is fixed before the tests are written.
export const WORK_ORDER: readonly HelperId[] = ['mocha-mockup', 'tea-cide', 'tea-dd', 'chai-pter', 'commit-chai-n']

// Whether Claude must answer for a note at done: a recommendation Rohan hasn't
// waved off, or any note he chose to have fixed here. A fixed one is history.
export const isOnClaudesList = (note: HelperNote): boolean =>
  note.isFixed !== true && (note.decision === undefined ? note.kind === 'recommendation' : note.decision.choice === 'fix')

// Every recommendation on the quest, numbered in work order: the list Claude
// answers for at done. `index` is the note's place in its helper's report.
export type Recommendation = { helper: HelperId; index: number; text: string }

export const recommendationsOf = (reports: HelperReportsById | undefined): Recommendation[] =>
  WORK_ORDER.flatMap(helper => (reports?.[helper]?.notes ?? []).flatMap((note, index) => (isOnClaudesList(note) ? [{ helper, index, text: note.text }] : [])))

// The reports with Claude's verdicts set on the recommendations, in the order
// recommendationsOf numbers them.
export const withVerdicts = (reports: HelperReportsById | undefined, verdicts: readonly HelperVerdict[]): HelperReportsById | undefined => {
  if (reports === undefined) return undefined
  const recs = recommendationsOf(reports)
  const next: HelperReportsById = { ...reports }
  recs.forEach((rec, i) => {
    const report = next[rec.helper]
    const verdict = verdicts[i]
    if (report === undefined || verdict === undefined) return
    next[rec.helper] = { ...report, notes: report.notes.map((note, j) => (j === rec.index ? { ...note, verdict } : note)) }
  })

  return next
}
