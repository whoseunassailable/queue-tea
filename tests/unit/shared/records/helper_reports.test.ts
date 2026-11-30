import { expect, test } from 'claude-code/testing'

import { helperFindings, readHelperReports, recommendationsOf, REPORT_LIMITS, withVerdicts } from '../../../../hooks/shared/records/domain/services/helper_reports'
import type { HelperReport, HelperReportsById } from '../../../../types'

const AT = '2026-11-27T10:00:00+01:00'
const block = (body: string, tag = 'queue-tea-findings') => `\`\`\`${tag}\n${body}\n\`\`\``
const answer = (...blocks: string[]) => ['All 41 tests pass.', ...blocks].join('\n\n')
const rec = (text: string) => ({ kind: 'recommendation' as const, text })
const found = (text: string) => ({ kind: 'finding' as const, text })

test("a report's notes come from its findings block, in the order given", () => {
  const read = helperFindings(answer(block(JSON.stringify([rec('Test the empty list.'), found('Deep checks: 41 passed.')]))), AT)

  expect(read).toEqual({ report: { state: 'reported', at: AT, notes: [rec('Test the empty list.'), found('Deep checks: 41 passed.')] }, problem: null })
})

test('the last findings block counts when an answer has several, and a tag after the name still reads', () => {
  const earlier = block(JSON.stringify([found('An earlier draft.')]))
  const last = block(JSON.stringify([found('The final word.')]), 'queue-tea-findings json')

  expect(helperFindings(answer(earlier, last), AT).report.notes).toEqual([found('The final word.')])
})

test('an empty list is a report with nothing to flag', () => {
  expect(helperFindings(answer(block('[]')), AT)).toEqual({ report: { state: 'reported', at: AT, notes: [] }, problem: null })
})

test('an answer without a findings block is unread, and says why for the log', () => {
  const read = helperFindings('All 41 tests pass.\n\n```json\n[]\n```', AT)

  expect(read.report).toEqual({ state: 'unread', at: AT, notes: [] })
  expect(read.problem).toBe('the answer has no queue-tea-findings block')
  expect(helperFindings('', AT).report.state).toBe('unread')
})

test('a block that is not JSON is unread, and the problem keeps the parse error', () => {
  const read = helperFindings(answer(block("[{ kind: 'finding', text: 'single quotes', },]")), AT)

  expect(read.report).toEqual({ state: 'unread', at: AT, notes: [] })
  expect(read.problem).toContain('SyntaxError')
})

test('a block whose JSON is not a list is unread', () => {
  for (const body of ['{"kind":"finding","text":"one"}', '"text"', 'null', '7']) {
    expect(helperFindings(answer(block(body)), AT)).toEqual({ report: { state: 'unread', at: AT, notes: [] }, problem: 'the findings block is not a list' })
  }
})

test('unknown kinds, empty or missing text, entries that are not objects and repeats are dropped', () => {
  const list = [
    rec('Test the empty list.'),
    { kind: 'command', text: 'git push' },
    { kind: 'finding', text: '   ' },
    { kind: 'finding' },
    { kind: 'finding', text: 42 },
    'a bare line',
    null,
    ['nested'],
    rec('Test the empty list.'),
    found('Test the empty list.'),
  ]

  expect(helperFindings(answer(block(JSON.stringify(list))), AT).report.notes).toEqual([rec('Test the empty list.'), found('Test the empty list.')])
})

test("a note's text is folded onto one line and clipped at the limit with an ellipsis", () => {
  const long = 'x'.repeat(REPORT_LIMITS.text + 20)
  const read = helperFindings(answer(block(JSON.stringify([found('  two\n   lines  '), found(long), found('é'.repeat(REPORT_LIMITS.text))]))), AT)

  expect(read.report.notes.map(n => n.text)).toEqual(['two lines', `${'x'.repeat(REPORT_LIMITS.text - 1)}…`, 'é'.repeat(REPORT_LIMITS.text)])
})

test('a report keeps at most eight notes, the first ones', () => {
  const list = Array.from({ length: 11 }, (_, i) => found(`Note ${i + 1}`))

  expect(helperFindings(answer(block(JSON.stringify(list))), AT).report.notes.map(n => n.text)).toEqual(Array.from({ length: REPORT_LIMITS.notes }, (_, i) => `Note ${i + 1}`))
})

const VERDICT = { implemented: true, evidence: 'the empty list test passes', at: AT }
const STORED: HelperReportsById = {
  'tea-dd': { state: 'reported', at: AT, notes: [{ ...rec('Test the empty list.'), verdict: VERDICT }, found('Deep checks: 41 passed.')] },
  'chai-pter': { state: 'unread', at: AT, notes: [] },
}

test('an old record without helper reports reads as none', () => {
  expect(readHelperReports(undefined)).toBeUndefined()
})

test('stored reports read back as they were saved, verdicts included', () => {
  expect(readHelperReports(JSON.parse(JSON.stringify(STORED)))).toEqual(STORED)
})

test('a hand-edited field that is not an object, or keeps no helper, reads as none', () => {
  for (const bad of [null, 'x', 7, [], {}, { nobody: STORED['tea-dd'] }, { 'tea-dd': null }, { 'tea-dd': [] }]) {
    expect(readHelperReports(bad)).toBeUndefined()
  }
})

test("a report with an unknown state, no time or notes that aren't a list is dropped, and the others are kept", () => {
  const good = STORED['chai-pter']!
  const read = readHelperReports({
    'chai-pter': good,
    'tea-dd': { ...good, state: 'maybe' },
    'mocha-mockup': { state: 'reported', notes: [] },
    'commit-chai-n': { state: 'reported', at: AT, notes: 'none' },
    nobody: good,
  })

  expect(read).toEqual({ 'chai-pter': good })
})

test('a malformed note is dropped, and a malformed verdict is dropped while its note is kept', () => {
  const read = readHelperReports({
    'tea-dd': {
      state: 'reported',
      at: AT,
      notes: [
        { kind: 'recommendation', text: 'Keep me.', verdict: { implemented: 'yes', evidence: 'x', at: AT } },
        { kind: 'recommendation', text: 'Keep me too.', verdict: { implemented: false, evidence: 'no time', at: AT } },
        { kind: 'warning', text: 'Drop me.' },
        { kind: 'finding', text: '' },
        'drop me',
      ],
    },
  })

  expect(read?.['tea-dd']?.notes).toEqual([rec('Keep me.'), { ...rec('Keep me too.'), verdict: { implemented: false, evidence: 'no time', at: AT } }])
})

test("a verdict's evidence is clipped at its limit, and a hand-edited list at eight notes", () => {
  const long = { ...rec('Long evidence.'), verdict: { implemented: true, evidence: 'e'.repeat(REPORT_LIMITS.evidence + 5), at: AT } }
  const read = readHelperReports({ 'tea-dd': { state: 'reported', at: AT, notes: [long, ...Array.from({ length: 10 }, (_, i) => found(`Note ${i}`))] } })

  expect(read?.['tea-dd']?.notes[0]?.verdict?.evidence).toBe(`${'e'.repeat(REPORT_LIMITS.evidence - 1)}…`)
  expect(read?.['tea-dd']?.notes).toHaveLength(REPORT_LIMITS.notes)
})

const REPORTS: HelperReportsById = {
  // Saved out of work order on purpose: the numbering never follows the keys.
  'commit-chai-n': { state: 'reported', at: AT, notes: [found('Two commits.')] },
  'chai-pter': { state: 'reported', at: AT, notes: [rec('Name the new field in the spec.')] },
  'tea-dd': { state: 'reported', at: AT, notes: [found('41 passed.'), rec('Test the empty list.'), rec('Cover the restart.')] },
  'mocha-mockup': { state: 'reported', at: AT, notes: [rec('Show the empty state.')] },
}

test('recommendations are numbered in work order, findings left out, each knowing its place in its report', () => {
  expect(recommendationsOf(REPORTS)).toEqual([
    { helper: 'mocha-mockup', index: 0, text: 'Show the empty state.' },
    { helper: 'tea-dd', index: 1, text: 'Test the empty list.' },
    { helper: 'tea-dd', index: 2, text: 'Cover the restart.' },
    { helper: 'chai-pter', index: 0, text: 'Name the new field in the spec.' },
  ])
})

test('no reports, or reports of findings only, recommend nothing', () => {
  expect(recommendationsOf(undefined)).toEqual([])
  expect(recommendationsOf({ 'tea-dd': { state: 'reported', at: AT, notes: [found('41 passed.')] }, 'chai-pter': { state: 'unread', at: AT, notes: [] } })).toEqual([])
})

test('verdicts land on the recommendations in the order they are numbered, and findings stay as they were', () => {
  const yes = (evidence: string) => ({ implemented: true, evidence, at: AT })
  const no = (evidence: string) => ({ implemented: false, evidence, at: AT })
  const next = withVerdicts(REPORTS, [yes('empty state shows'), no('out of scope'), yes('empty list test'), yes('spec names it')])

  expect(next?.['mocha-mockup']?.notes).toEqual([{ ...rec('Show the empty state.'), verdict: yes('empty state shows') }])
  expect(next?.['tea-dd']?.notes).toEqual([found('41 passed.'), { ...rec('Test the empty list.'), verdict: no('out of scope') }, { ...rec('Cover the restart.'), verdict: yes('empty list test') }])
  expect(next?.['chai-pter']?.notes).toEqual([{ ...rec('Name the new field in the spec.'), verdict: yes('spec names it') }])
  expect(next?.['commit-chai-n']).toEqual(REPORTS['commit-chai-n'])
})

test('fewer verdicts than recommendations leave the rest open, and a new verdict replaces the old one', () => {
  const first: HelperReport = { state: 'reported', at: AT, notes: [{ ...rec('Test the empty list.'), verdict: { implemented: false, evidence: 'later', at: AT } }, rec('Cover the restart.')] }
  const next = withVerdicts({ 'tea-dd': first }, [{ implemented: true, evidence: 'done now', at: AT }])

  expect(next?.['tea-dd']?.notes).toEqual([{ ...rec('Test the empty list.'), verdict: { implemented: true, evidence: 'done now', at: AT } }, rec('Cover the restart.')])
  expect(withVerdicts(undefined, [{ implemented: true, evidence: 'x', at: AT }])).toBeUndefined()
})
