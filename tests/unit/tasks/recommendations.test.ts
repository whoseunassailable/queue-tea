import { expect, test } from 'claude-code/testing'

import { helperDenial, helperPrompt, noteHelperReport, taskLooksDone, taskSection } from '../../../hooks/features/tasks/presentation/state_management/tasks_controller'
import { ASKED, CONTEXT_LIMITS, CRITERIA_REFUSED, HELPER_PARTS, PROFILE_LINE, RECOMMENDATION_LINES, RECOMMENDATIONS_REFUSED, RECOMMENDATIONS_SUMMARY, SPAWN_DENIED, TASK_LINE } from '../../../hooks/features/tasks/presentation/constants/tasks_text'
import { recommendationAnswer } from '../../../hooks/features/tasks/domain/services/task_rules'
import { recommendationsOf } from '../../../hooks/shared/records/domain/services/helper_reports'
import { emptyRecord } from '../../../hooks/shared/records/data/datasources/record_source'
import { live } from '../../../hooks/core/session/live'
import type { HelperId, HelperReportsById, ProjectRecord, Task } from '../../../types'
import { CTX, fakePorts, makeTask, memoryHost } from '../../helpers'

const AT = '2026-11-27T10:00:00+01:00'
// fakePorts' clock, in CTX's offset.
const NOW = '2026-10-21T09:12:00+02:00'
const ALL: HelperId[] = ['commit-chai-n', 'mocha-mockup', 'chai-pter', 'tea-dd']
const DEEP = { id: 'deep', by: 'tea-dd', reason: 'a new shared piece' } as const

const REPORTS: HelperReportsById = {
  'mocha-mockup': { state: 'reported', at: AT, notes: [{ kind: 'recommendation', text: 'Show the empty state.' }] },
  'tea-dd': { state: 'reported', at: AT, notes: [{ kind: 'finding', text: '41 passed.' }, { kind: 'recommendation', text: 'Test the empty list.' }] },
}
const yes = (evidence = 'the test passes') => ({ implemented: true, evidence })
const no = (evidence: string) => ({ implemented: false, evidence })

const stored = (mem: ReturnType<typeof memoryHost>) => JSON.parse(mem.files.get(CTX.file)!) as ProjectRecord
const saves = (mem: ReturnType<typeof memoryHost>) => mem.runs.filter(argv => argv[0] === 'mv').length

// The helpers live holds as started and still working, as agent.spawn and
// turn.complete leave them; cleared before and after each test that sets them.
const forgetRuns = () => {
  live.runningHelpers.clear()
  live.helperAgents = {}
}
const working = (agentId: string, helper: HelperId, taskId: string) => {
  live.helperAgents[agentId] = { helper, taskId }
  live.runningHelpers.add(agentId)
}

// A current quest every helper has run on, so done reminds no one.
const setup = (over: Partial<Task> = {}, others: Task[] = []) => {
  live.ctx = CTX
  live.typed = ''
  forgetRuns()
  const task = makeTask({ state: 'current', helpers: { on: ALL, ran: ALL, reminded: false }, testProfile: DEEP, helperReports: REPORTS, ...over })
  const mem = memoryHost({ files: { [CTX.file]: JSON.stringify({ ...emptyRecord('p', '/p'), tasks: [task, ...others] }) } })

  return { task, mem, ...fakePorts(mem, { view: { record: stored(mem) } }) }
}

test('the recommendation rule wants one entry with evidence per recommendation, in order', () => {
  const task = makeTask({ helperReports: REPORTS })
  const recs = recommendationsOf(REPORTS)

  expect(recommendationAnswer(makeTask(), undefined)).toEqual({ kind: 'none' })
  expect(recommendationAnswer(makeTask({ helperReports: { 'tea-dd': { state: 'reported', at: AT, notes: [{ kind: 'finding', text: 'x' }] } } }), undefined)).toEqual({ kind: 'none' })
  expect(recommendationAnswer(task, undefined)).toEqual({ kind: 'refused', recs, given: 0, missing: [1, 2] })
  expect(recommendationAnswer(task, 'all done')).toEqual({ kind: 'refused', recs, given: 0, missing: [1, 2] })
  expect(recommendationAnswer(task, [yes(), { implemented: true, evidence: '  ' }])).toEqual({ kind: 'refused', recs, given: 2, missing: [2] })
  expect(recommendationAnswer(task, [{ implemented: 'yes', evidence: 'x' }, yes()])).toEqual({ kind: 'refused', recs, given: 2, missing: [1] })
  expect(recommendationAnswer(task, [yes(), yes(), yes()])).toEqual({ kind: 'refused', recs, given: 3, missing: [] })
  expect(recommendationAnswer(task, [yes(' shows '), no(' out of scope ')])).toEqual({ kind: 'answered', total: 2, verdicts: [yes('shows'), no('out of scope')] })
})

test('the brief lists the helpers’ recommendations, numbered in the order task_looks_done takes them', () => {
  const { task } = setup({ title: 'Reports', helpers: { on: [], ran: [], reminded: false } })

  expect(taskSection({ ...emptyRecord('p', '/p'), tasks: [task] })?.text).toBe(
    [
      TASK_LINE('Reports', 'assisted'),
      PROFILE_LINE(DEEP),
      'Helper recommendations, in the order task_looks_done takes them: for each, whether it was carried out and what shows it, or why not.',
      '1. Mocha Mockup: Show the empty state.',
      '2. Tea-DD: Test the empty list.',
    ].join('\n'),
  )
  expect(RECOMMENDATION_LINES([])).toEqual([])
})

test('task_looks_done turns back a call without every recommendation, every time, saving nothing', async () => {
  const { mem, ports, view } = setup()
  const before = mem.files.get(CTX.file)

  for (const recommendations of [undefined, [yes()], [yes(), { implemented: false, evidence: '' }]]) {
    const text = await taskLooksDone(ports, 'ran the tests', undefined, recommendations)
    expect(text).toContain('Rohan was not asked')
    expect(text).toContain('1. Mocha Mockup: Show the empty state.')
    expect(text).toContain('2. Tea-DD: Test the empty list.')
  }
  expect(view.isAskingDone).not.toBe(true)
  expect(mem.files.get(CTX.file)).toBe(before)
})

test('answered, Rohan is asked with the summary beside the checked line, and the verdicts are saved with the review in one write', async () => {
  const { mem, ports, view } = setup()
  const before = saves(mem)

  expect(await taskLooksDone(ports, 'ran the tests', undefined, [yes('empty state shows'), no('left for the next quest')])).toBe(ASKED)

  const line = 'Recommendations: 1 of 2 carried out. Not: 2 (left for the next quest). ran the tests'
  expect(view.checked).toBe(line)
  expect(saves(mem) - before).toBe(1)
  const task = stored(mem).tasks[0]!
  expect(task.review).toEqual({ at: NOW, checked: line })
  expect(task.helperReports?.['mocha-mockup']?.notes).toEqual([{ kind: 'recommendation', text: 'Show the empty state.', verdict: { implemented: true, evidence: 'empty state shows', at: NOW } }])
  expect(task.helperReports?.['tea-dd']?.notes).toEqual([
    { kind: 'finding', text: '41 passed.' },
    { kind: 'recommendation', text: 'Test the empty list.', verdict: { implemented: false, evidence: 'left for the next quest', at: NOW } },
  ])
})

test('the criteria are answered first, and both summaries lead the checked line', async () => {
  const { ports, view } = setup({ criteria: ['Saves the plan'] })

  expect(await taskLooksDone(ports, 'ran it', undefined, [yes(), yes()])).toBe(CRITERIA_REFUSED(['Saves the plan'], 0, [1]))
  expect(await taskLooksDone(ports, 'ran it', [{ met: true, evidence: 'plan test' }], [yes(), yes()])).toBe(ASKED)
  expect(view.checked).toBe('Criteria: 1 of 1 met. Recommendations: 2 of 2 carried out. ran it')
})

test('a quest with no recommendations asks as before, and saves no reports', async () => {
  const { mem, ports, view } = setup({ helperReports: undefined })

  expect(await taskLooksDone(ports, 'ran it')).toBe(ASKED)
  expect(view.checked).toBe('ran it')
  expect(stored(mem).tasks[0]?.helperReports).toBeUndefined()
})

test('the turned-back text names what is missing, and says when more entries came than recommendations', () => {
  const recs = recommendationsOf(REPORTS)

  expect(RECOMMENDATIONS_REFUSED(recs, 1, [2])).toBe(
    [
      'Rohan was not asked. Give recommendations: one entry for each of these 2 helper recommendations, in order, with implemented and evidence:',
      '1. Mocha Mockup: Show the empty state.',
      '2. Tea-DD: Test the empty list.',
      'Missing or without evidence: 2.',
    ].join('\n'),
  )
  expect(RECOMMENDATIONS_REFUSED(recs, 3, [])).toContain('You gave 3 entries for 2; a helper may have reported again.')
})

test('the recommendations summary shortens long reasons and counts the rest', () => {
  const why = 'x'.repeat(80)

  expect(RECOMMENDATIONS_SUMMARY([yes(), yes()])).toBe('Recommendations: 2 of 2 carried out.')
  expect(RECOMMENDATIONS_SUMMARY([no(why), yes(), no(why), no('short'), no('short')])).toBe(`Recommendations: 1 of 5 carried out. Not: 1 (${'x'.repeat(59)}…); 3 (${'x'.repeat(59)}…); +2 more.`)
})

test('a helper the quest does not need is turned away with the reason, and the refusal is logged', async () => {
  const quick = setup({ testProfile: { id: 'quick', by: 'rohan' }, helpers: { on: ALL, ran: [], reminded: false } })
  expect(await helperDenial(quick.ports, { helper: 'chai-pter', taskId: quick.task.id })).toBe(SPAWN_DENIED.profile('Chai-pter', 'Quick'))
  expect(quick.done.logs).toEqual([`chai-pter not started on ${quick.task.id}: profile`])

  const fresh = setup({ testProfile: undefined, helpers: { on: ALL, ran: [], reminded: false } })
  expect(await helperDenial(fresh.ports, { helper: 'mocha-mockup', taskId: fresh.task.id })).toBe(SPAWN_DENIED.classify('Mocha Mockup', ''))
  expect(await helperDenial(fresh.ports, { helper: 'tea-dd', taskId: fresh.task.id })).toBeNull()

  const off = setup({ helpers: { on: ['tea-dd'], ran: [], reminded: false } })
  expect(await helperDenial(off.ports, { helper: 'commit-chai-n', taskId: off.task.id })).toBe(SPAWN_DENIED.off('Commit Chai-n', 'Deep'))
})

test('a helper Rohan named in his last message is let through, and a run for a task that is gone is never refused', async () => {
  const { ports, task, done } = setup({ testProfile: { id: 'quick', by: 'rohan' }, helpers: { on: [], ran: [], reminded: false } })

  live.typed = 'have Chai-pter fix the docs line'
  expect(await helperDenial(ports, { helper: 'chai-pter', taskId: task.id })).toBeNull()
  live.typed = ''
  expect(await helperDenial(ports, { helper: 'chai-pter', taskId: 't-gone' })).toBeNull()
  expect(done.logs).toEqual([])
})

test('a second Tea-DD on the quest is turned away while the first is still working, and the refusal is logged', async () => {
  const { ports, task, done } = setup()
  working('agent-1', 'tea-dd', task.id)

  try {
    expect(await helperDenial(ports, { helper: 'tea-dd', taskId: task.id })).toBe(SPAWN_DENIED.running('Tea-DD', 'Deep'))
    expect(SPAWN_DENIED.running('Tea-DD', 'Deep')).toContain('a Tea-DD run is still working on this quest')
    expect(done.logs).toEqual([`tea-dd not started on ${task.id}: running`])
  } finally {
    forgetRuns()
  }
})

test('beside a working Tea-DD, a Tea-DD for another quest and another helper on this one still start', async () => {
  const { ports, task } = setup({}, [makeTask({ id: 'q-2', state: 'queued' })])
  working('agent-1', 'tea-dd', 'q-2')
  working('agent-2', 'chai-pter', task.id)

  try {
    expect(await helperDenial(ports, { helper: 'tea-dd', taskId: task.id })).toBeNull()
    expect(await helperDenial(ports, { helper: 'commit-chai-n', taskId: task.id })).toBeNull()
  } finally {
    forgetRuns()
  }
})

test('Rohan naming the helper lets a second run through, and a run that has ended blocks nothing', async () => {
  const { ports, task } = setup()
  working('agent-1', 'tea-dd', task.id)

  try {
    live.typed = 'have Tea-DD run the e2e too'
    expect(await helperDenial(ports, { helper: 'tea-dd', taskId: task.id })).toBeNull()
    live.typed = ''
    live.runningHelpers.delete('agent-1')
    expect(await helperDenial(ports, { helper: 'tea-dd', taskId: task.id })).toBeNull()
  } finally {
    forgetRuns()
  }
})

test("a helper's prompt gets its part, the quest, its criteria, the profile and what the helpers so far reported", async () => {
  const feature = makeTask({ id: 'f', title: 'Helpers' })
  const reports: HelperReportsById = {
    ...REPORTS,
    'mocha-mockup': { state: 'reported', at: AT, notes: [{ kind: 'recommendation', text: 'Show the empty state.', verdict: { implemented: false, evidence: 'later', at: AT } }] },
    'chai-pter': { state: 'unread', at: AT, notes: [] },
    'commit-chai-n': { state: 'reported', at: AT, notes: [] },
  }
  const { ports, task } = setup({ title: 'Reports', description: '  Keep each helper’s findings.  ', criteria: ['Shows the notes'], parentIds: ['f'], criteriaByParent: { f: ['Feels like one app'] }, helperReports: reports }, [feature])

  expect(await helperPrompt(ports, { helper: 'tea-dd', taskId: task.id }, 'Write the tests.')).toBe(
    [
      'Write the tests.',
      '',
      '## From Queue-tea',
      `You are working on the quest "Reports". Your part: ${HELPER_PARTS['tea-dd']}`,
      'Keep each helper’s findings.',
      'Acceptance criteria:',
      '1. Shows the notes',
      '2. Feels like one app',
      'Test profile: Deep: a new shared piece',
      "What the helpers reported so far on this quest. Build on it; don't redo it:",
      'Mocha Mockup:',
      '- Recommends: Show the empty state. (not carried out: later)',
      'Tea-DD (your last run):',
      '- Found: 41 passed.',
      '- Recommends: Test the empty list.',
      'Chai-pter: its report had no findings block.',
      'Commit Chai-n:',
      '- Nothing to flag.',
      'End your report with the queue-tea-findings block your instructions describe.',
    ].join('\n'),
  )
})

test("before anything is reported, a helper's prompt says the profile is not picked, and a long description is clipped", async () => {
  const { ports, task } = setup({ title: 'Fresh', description: 'd'.repeat(CONTEXT_LIMITS.description + 10), testProfile: undefined, helperReports: undefined })
  const prompt = await helperPrompt(ports, { helper: 'mocha-mockup', taskId: task.id }, 'Design it.')

  expect(prompt).toContain(`${'d'.repeat(CONTEXT_LIMITS.description - 1)}…`)
  expect(prompt).toContain('Test profile: not picked yet.')
  expect(prompt).not.toContain('reported so far')
  expect(prompt).not.toContain('Acceptance criteria')
  expect(await helperPrompt(ports, { helper: 'mocha-mockup', taskId: 't-gone' }, 'Design it.')).toBe('Design it.')
})

const FINDINGS = 'Done.\n\n```queue-tea-findings\n[{ "kind": "recommendation", "text": "Cover the restart." }]\n```'

test("a helper's answer replaces its last report on the quest, and leaves the other helpers' alone", async () => {
  const { mem, ports, task } = setup()

  await noteHelperReport(ports, { helper: 'tea-dd', taskId: task.id }, FINDINGS)

  expect(stored(mem).tasks[0]?.helperReports).toEqual({
    'mocha-mockup': REPORTS['mocha-mockup'],
    'tea-dd': { state: 'reported', at: NOW, notes: [{ kind: 'recommendation', text: 'Cover the restart.' }] },
  })
})

test('a report that arrives after its quest was put back still lands on that quest', async () => {
  const queued = makeTask({ id: 'q-1', state: 'queued' })
  const { mem, ports } = setup({ helperReports: undefined }, [queued])

  await noteHelperReport(ports, { helper: 'chai-pter', taskId: 'q-1' }, FINDINGS)

  const [current, back] = stored(mem).tasks
  expect(current?.helperReports).toBeUndefined()
  expect(back?.helperReports?.['chai-pter']?.notes).toEqual([{ kind: 'recommendation', text: 'Cover the restart.' }])
})

test('an answer without a findings block is kept as unread, and the reason is logged', async () => {
  const { mem, ports, task, done } = setup({ helperReports: undefined })

  await noteHelperReport(ports, { helper: 'tea-dd', taskId: task.id }, 'All 41 tests pass.')

  expect(stored(mem).tasks[0]?.helperReports).toEqual({ 'tea-dd': { state: 'unread', at: NOW, notes: [] } })
  expect(done.logs).toEqual(["tea-dd's report had no readable findings: the answer has no queue-tea-findings block"])
})

test('a report on an unreadable record leaves it as it was, and the menu says it cannot be read', async () => {
  const { mem, ports, task, view } = setup()
  mem.files.set(CTX.file, '{bad')

  await noteHelperReport(ports, { helper: 'tea-dd', taskId: task.id }, FINDINGS)

  expect(mem.files.get(CTX.file)).toBe('{bad')
  expect(view.load).toBe('failed')
})

test('a report whose save fails is logged, and nothing throws', async () => {
  const { mem, ports, task, done } = setup()
  const before = mem.files.get(CTX.file)
  mem.host.run = async () => ({ exitCode: 1, stdout: '', stderr: 'no' })

  await noteHelperReport(ports, { helper: 'tea-dd', taskId: task.id }, FINDINGS)

  expect(mem.files.get(CTX.file)).toBe(before)
  expect(done.logs).toHaveLength(1)
  expect(done.logs[0]).toContain('saving the helper report failed')
})
