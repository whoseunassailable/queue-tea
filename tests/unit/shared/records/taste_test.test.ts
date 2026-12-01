import { expect, test } from 'claude-code/testing'

import { helperFindings, isOnClaudesList, readHelperReports, recommendationsOf } from '../../../../hooks/shared/records/domain/services/helper_reports'
import { isBlocking, MAX_ROUNDS, nextRound, realmKeyOf, shotsFolder, tasteState, withDecisions } from '../../../../hooks/shared/records/domain/services/taste_test'
import { HELPER_CONTEXT, TASTE_LINE } from '../../../../hooks/features/tasks/presentation/constants/tasks_text'
import type { HelperNote, HelperReport, HelperReportsById } from '../../../../types'

const AT = '2026-12-01T18:00:00+01:00'
const block = (list: unknown[]) => `Looked at both screens.\n\n\`\`\`queue-tea-findings\n${JSON.stringify(list)}\n\`\`\``
const effort = (filesChanged: number) => ({ effort: { filesChanged } as never, checkpoint: null })

test("Tea-cide's notes keep their severity and fixed mark; an unknown severity is left off", () => {
  const { report } = helperFindings(
    block([
      { kind: 'recommendation', text: 'Keep the board in view at 900 px.', severity: 'high' },
      { kind: 'finding', text: 'The High filter now matches.', severity: 'medium', fixed: true },
      { kind: 'finding', text: 'Hint text is faint.', severity: 'tiny' },
    ]),
    AT,
  )

  expect(report.notes).toEqual([
    { kind: 'recommendation', text: 'Keep the board in view at 900 px.', severity: 'high' },
    { kind: 'finding', text: 'The High filter now matches.', severity: 'medium', isFixed: true },
    { kind: 'finding', text: 'Hint text is faint.' },
  ])
})

test("Rohan's decision and the round survive a write and a read; a malformed one is dropped, never the report", () => {
  const stored = {
    'tea-cide': {
      state: 'reported',
      at: AT,
      round: 2,
      notes: [
        { kind: 'recommendation', text: 'A', severity: 'high', decision: { choice: 'skip', at: AT } },
        { kind: 'finding', text: 'B', severity: 'low', decision: { choice: 'shrug', at: AT } },
      ],
    },
  }

  expect(readHelperReports(JSON.parse(JSON.stringify(stored)))).toEqual({
    'tea-cide': { state: 'reported', at: AT, round: 2, notes: [{ kind: 'recommendation', text: 'A', severity: 'high', decision: { choice: 'skip', at: AT } }, { kind: 'finding', text: 'B', severity: 'low' }] },
  })
  expect(readHelperReports({ 'tea-cide': { state: 'reported', at: AT, round: -1, notes: [] } })).toEqual({ 'tea-cide': { state: 'reported', at: AT, notes: [] } })
})

test("only Fix here keeps a note on Claude's list: a recommendation until Rohan waves it off, a finding once he asks for it", () => {
  const rec: HelperNote = { kind: 'recommendation', text: 'Fix the fold', severity: 'high' }
  const low: HelperNote = { kind: 'finding', text: 'Faint hint', severity: 'low' }
  const at = AT

  expect(isOnClaudesList(rec)).toBe(true)
  for (const choice of ['child', 'later', 'skip', 'again'] as const) expect(isOnClaudesList({ ...rec, decision: { choice, at } })).toBe(false)
  expect(isOnClaudesList(low)).toBe(false)
  expect(isOnClaudesList({ ...low, decision: { choice: 'fix', at } })).toBe(true)
  expect(isOnClaudesList({ ...rec, isFixed: true })).toBe(false)
})

test('the done list runs Mocha Mockup, Tea-cide, then Tea-DD, and leaves out what Rohan waved off', () => {
  const reports: HelperReportsById = {
    'tea-dd': { state: 'reported', at: AT, notes: [{ kind: 'recommendation', text: 'Test the narrow board.' }] },
    'tea-cide': { state: 'reported', at: AT, notes: [{ kind: 'recommendation', text: 'Fold the filters.', severity: 'high' }, { kind: 'recommendation', text: 'Rename High.', severity: 'medium', decision: { choice: 'later', at: AT } }] },
    'mocha-mockup': { state: 'reported', at: AT, notes: [{ kind: 'recommendation', text: 'Chips over checkboxes.' }] },
  }

  expect(recommendationsOf(reports).map(r => r.text)).toEqual(['Chips over checkboxes.', 'Fold the filters.', 'Test the narrow board.'])
})

test('the mockups are round 0 until something is built, then the screens count up from 1', () => {
  const report = (round: number): HelperReportsById => ({ 'tea-cide': { state: 'reported', at: AT, notes: [], round } })

  expect(nextRound({ ...effort(0), helperReports: undefined })).toBe(0)
  expect(nextRound({ ...effort(0), helperReports: report(0) })).toBe(0)
  expect(nextRound({ ...effort(3), helperReports: report(0) })).toBe(1)
  expect(nextRound({ ...effort(3), helperReports: undefined })).toBe(1)
  expect(nextRound({ ...effort(3), helperReports: report(2) })).toBe(3)
  expect(shotsFolder('/Users/r', realmKeyOf('/Users/r/.queue-tea/projects/queue-tea-ab12cd.json'), 'q7', 2)).toBe('/Users/r/.queue-tea/teacide/shots/queue-tea-ab12cd/q7/round-2')
})

test('the taste-test is settled once nothing Medium or higher is open, and capped after three rounds', () => {
  const r = (round: number, notes: HelperNote[]): HelperReport => ({ state: 'reported', at: AT, round, notes })
  const high: HelperNote = { kind: 'recommendation', text: 'Fold', severity: 'high' }

  expect(tasteState(undefined)).toBe('none')
  expect(tasteState(r(0, [high]))).toBe('mockups')
  expect(tasteState(r(1, [high]))).toBe('open')
  expect(tasteState(r(2, [{ ...high, isFixed: true }, { kind: 'finding', text: 'Faint', severity: 'low' }]))).toBe('settled')
  expect(tasteState(r(2, [{ ...high, decision: { choice: 'skip', at: AT } }]))).toBe('settled')
  expect(tasteState(r(MAX_ROUNDS, [high]))).toBe('capped')
  expect(isBlocking({ kind: 'finding', text: 'Faint', severity: 'low', decision: { choice: 'fix', at: AT } })).toBe(true)
})

test("Tea-cide's context keeps fresh eyes: Mocha Mockup's design and its own last round, no other helper's report", () => {
  const reports: HelperReportsById = {
    'mocha-mockup': { state: 'reported', at: AT, notes: [{ kind: 'recommendation', text: 'Chips over checkboxes.' }] },
    'tea-dd': { state: 'reported', at: AT, notes: [{ kind: 'finding', text: 'Deep checks: 41 passed.' }] },
    'tea-cide': { state: 'reported', at: AT, round: 1, notes: [{ kind: 'recommendation', text: 'Fold the filters.', severity: 'high', decision: { choice: 'skip', at: AT } }] },
  }
  const text = HELPER_CONTEXT({ helper: 'tea-cide', title: 'Quest board filters', description: 'Filter the board.', criteria: ['Filters fit at 900 px.'], profile: { id: 'deep', by: 'rohan' }, reports, taste: { round: 2, folder: '/shots/round-2' } })

  expect(text).toContain('Quest board filters')
  expect(text).toContain('1. Filters fit at 900 px.')
  expect(text).toContain('Chips over checkboxes.')
  expect(text).toContain('Fold the filters. (Rohan: not doing it)')
  expect(text).not.toContain('Deep checks')
  expect(text).toContain(TASTE_LINE(2, '/shots/round-2'))
  expect(TASTE_LINE(0, '/x')).toContain('mockups')
  expect(HELPER_CONTEXT({ helper: 'tea-dd', title: 'T', description: null, criteria: [], profile: undefined, reports })).toContain('Deep checks')
})

test('a finding still there from the last round is marked so, and a new one carries no mark', () => {
  const { report } = helperFindings(
    block([
      { kind: 'recommendation', text: 'Keep the board in view at 900 px.', severity: 'high', fixed: false },
      { kind: 'finding', text: 'The pager reads as a link.', severity: 'low' },
    ]),
    AT,
  )

  expect(report.notes.map(n => n.isFixed)).toEqual([false, undefined])
  expect(isBlocking(report.notes[0]!)).toBe(true)
})

test("Rohan's choices carry to the next round for a finding reported in the same words", () => {
  const last: HelperReport = {
    state: 'reported',
    at: AT,
    round: 1,
    notes: [
      { kind: 'recommendation', text: 'Keep the board in view at 900 px.', severity: 'high', decision: { choice: 'skip', at: AT } },
      { kind: 'finding', text: 'Hint text is faint.', severity: 'low' },
    ],
  }
  const next: HelperReport = {
    state: 'reported',
    at: AT,
    round: 2,
    notes: [
      { kind: 'recommendation', text: 'Keep the board in view at 900 px.', severity: 'high', isFixed: false },
      { kind: 'finding', text: 'Hint text is faint.', severity: 'low', isFixed: true },
      { kind: 'recommendation', text: 'Something new.', severity: 'medium' },
    ],
  }
  const carried = withDecisions(next, last)

  expect(carried.notes[0]!.decision).toEqual({ choice: 'skip', at: AT })
  expect(carried.notes[1]!.decision).toBeUndefined()
  expect(carried.notes[2]!.decision).toBeUndefined()
  expect(withDecisions(next, undefined)).toBe(next)
  expect(tasteState(carried)).toBe('open')
})
