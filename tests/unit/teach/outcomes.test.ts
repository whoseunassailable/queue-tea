import { expect, test } from 'claude-code/testing'

import { OUTCOMES } from '../../../hooks/features/teach/domain/constants/outcomes'
import { drop, EMPTY_LEARNING, gather, type Learning, outcomeOf, prune, readLearning, reasonOf, settle, turn } from '../../../hooks/features/teach/domain/services/outcomes'
import type { CommandRun, Task } from '../../../types'

const DAY = 86_400_000
const START = Date.parse('2026-12-20T12:00:00Z')
const NOW = Date.parse('2026-12-30T12:00:00Z')
const at = (ms: number) => new Date(ms).toISOString()
const command = (isOk: boolean, isTest = true): CommandRun => ({ command: 'MARKER npm test', isOk, isTest, at: at(NOW), summary: 'MARKER 3 passed' })
const checkpoint = (...commands: CommandRun[]): Task['checkpoint'] => ({
  written: null, goal: 'MARKER', acceptance: ['MARKER'], changes: ['MARKER'], decisions: ['MARKER'], rejected: ['MARKER'], remaining: ['MARKER'], blockers: ['MARKER'], nextAction: 'MARKER',
  seen: { at: at(NOW), files: ['MARKER.ts'], commands, git: null },
})
const quest = (over: Partial<Task> = {}): Task => ({
  id: 't-1', title: 'MARKER title', state: 'done', priority: 'mid', difficulty: { expected: 'light', actual: 'light' }, messages: ['MARKER prompt'], handoff: { text: 'MARKER', written: at(NOW) },
  branch: 'task/MARKER', baseBranch: 'MARKER', startCommit: 'MARKER', blockedBy: [], blockedReason: 'MARKER', checkpoint: checkpoint(command(true)), created: at(START), started: at(START), finished: at(NOW - DAY),
  minutesByDay: { '2026-12-28': 12.4, '2026-12-29': 30 }, effort: {} as Task['effort'], files: { read: ['MARKER'], changed: ['MARKER'] }, parentIds: [], description: 'MARKER', criteria: ['MARKER'], review: null,
  helpers: { on: ['tea-dd'], ran: ['tea-dd'], reminded: false }, codexSince: null, worktreePath: 'C:/MARKER',
  helperReports: { 'tea-dd': { state: 'reported', at: at(NOW), notes: [{ kind: 'recommendation', text: 'MARKER', verdict: { implemented: true, evidence: 'MARKER', at: at(NOW) } }] } }, ...over,
})
const on = (over: Partial<Learning> = {}): Learning => ({ ...EMPTY_LEARNING, isOn: true, since: at(START), ...over })

test('it is off, and off means nothing is kept', () => {
  expect(EMPTY_LEARNING).toMatchObject({ isOn: false, isPaused: false, outcomes: [], dropped: [] })
  expect(gather(EMPTY_LEARNING, [quest()], NOW)).toBe(EMPTY_LEARNING)
})

test('a finished quest becomes ten facts and none of its words', () => {
  const kept = outcomeOf(quest())
  expect(kept).toEqual({ quest: 't-1', finished: at(NOW - DAY), result: 'checks-passed', passed: 1, failed: 0, helpers: ['tea-dd'], helperFailures: 0, leftUndone: 0, isHarder: false, minutes: 42 })
  const saved = JSON.stringify(gather(on(), [quest()], NOW))
  expect(saved).not.toContain('MARKER')
})

test('the last check says how it ended, and other commands are not checks', () => {
  const ended = (...commands: CommandRun[]) => { const { result, passed, failed } = outcomeOf(quest({ checkpoint: checkpoint(...commands) }))!; return [result, passed, failed] }
  expect(ended(command(false), command(true))).toEqual(['checks-passed', 1, 1])
  expect(ended(command(true), command(false))).toEqual(['checks-failed', 1, 1])
  expect(ended(command(true), command(false, false))).toEqual(['checks-passed', 1, 0])
  expect(ended(command(false, false))).toEqual(['no-checks', 0, 0])
  expect(outcomeOf(quest({ checkpoint: null }))!.result).toBe('no-checks')
})

test('only what is known is counted: helpers that failed, recommendations left undone, harder than expected', () => {
  const note = (implemented: boolean) => ({ kind: 'recommendation' as const, text: 'MARKER', verdict: { implemented, evidence: 'MARKER', at: at(NOW) } })
  const kept = outcomeOf(quest({
    difficulty: { expected: 'light', actual: 'hard' }, helpers: { on: [], ran: ['tea-dd', 'MARKER' as 'tea-dd'], reminded: false },
    helperUsage: { 'tea-dd': { runs: 3, failed: 2, timed: 0, ms: 0, counted: 0, tokens: 0 } },
    helperReports: { 'tea-dd': { state: 'reported', at: at(NOW), notes: [note(false), note(true), { kind: 'recommendation', text: 'MARKER' }] } },
  }))
  expect(kept).toMatchObject({ helpers: ['tea-dd'], helperFailures: 2, leftUndone: 1, isHarder: true })
  expect(outcomeOf(quest({ difficulty: { expected: 'hard', actual: 'light' } }))!.isHarder).toBe(false)
  expect(outcomeOf(quest({ difficulty: { expected: 'light', actual: null } }))!.isHarder).toBe(false)
  // Never estimated, or a word the board doesn't know.
  for (const expected of [null, 'MARKER']) expect(outcomeOf(quest({ difficulty: { expected, actual: 'light' } as unknown as Task['difficulty'] }))!.isHarder).toBe(false)
})

test('a quest that is not finished, or a hand-edited record that does not read, gives nothing or no more than it holds', () => {
  for (const over of [{ state: 'current' }, { finished: null }, { finished: 'MARKER' }, { id: 'MARKER words' }, { id: 7 }]) expect(outcomeOf(quest(over as Partial<Task>))).toBe(null)
  const odd = outcomeOf({ id: 't-1', state: 'done', finished: at(NOW), minutesByDay: { a: 'MARKER', b: -4, c: 5 }, helpers: 'MARKER', checkpoint: { seen: { commands: 'MARKER' } }, helperUsage: { 'tea-dd': { failed: 'MARKER' } } } as unknown as Task)
  expect(odd).toEqual({ quest: 't-1', finished: at(NOW), result: 'no-checks', passed: 0, failed: 0, helpers: [], helperFailures: 0, leftUndone: 0, isHarder: false, minutes: 5 })
})

test('only quests finished after it was turned on count, and none from a clock that is ahead', () => {
  const found = gather(on(), [quest({ id: 't-old', finished: at(START - 1) }), quest({ id: 't-new', finished: at(START) }), quest({ id: 't-ahead', finished: at(NOW + 2 * DAY) })], NOW)
  expect(found.outcomes.map(o => o.quest)).toEqual(['t-new'])
})

test('the same quest told twice, ten times or in one go counts once', () => {
  const once = gather(on(), [quest()], NOW)
  expect(once.outcomes).toHaveLength(1)
  let again = once
  for (let n = 0; n < 10; n += 1) again = gather(again, [quest(), quest()], NOW + n)
  // The very same object: nothing to save either.
  expect(again).toBe(once)
})

test('finished a second time, its new facts take the place of the old and wait to be sorted again', () => {
  const sorted = settle(gather(on(), [quest()], NOW), [{ quest: 't-1', finished: at(NOW - DAY), reason: null }], '2026-12-30', at(NOW))
  expect(sorted.outcomes[0]!.state).toBe('sorted')
  const again = gather(sorted, [quest({ finished: at(NOW), checkpoint: checkpoint(command(false)) })], NOW)
  expect(again.outcomes).toHaveLength(1)
  expect(again.outcomes[0]).toMatchObject({ finished: at(NOW), result: 'checks-failed', state: 'new', reason: null })
})

test('a deleted one stays gone while its quest is still there, and deleting all starts from now', () => {
  const both = gather(on(), [quest(), quest({ id: 't-2' })], NOW)
  const less = drop(both, 't-1', at(NOW))
  expect(less.outcomes.map(o => o.quest)).toEqual(['t-2'])
  expect(gather(less, [quest(), quest({ id: 't-2' })], NOW)).toBe(less)
  const none = drop(both, null, at(NOW))
  expect(none).toMatchObject({ isOn: true, since: at(NOW), outcomes: [], dropped: [] })
  expect(gather(none, [quest(), quest({ id: 't-2' })], NOW).outcomes).toEqual([])
  expect(drop(both, 't-9', at(NOW))).toBe(both)
})

test('facts go by themselves after 90 days, and past 200 the oldest go first', () => {
  expect(OUTCOMES).toMatchObject({ days: 90, most: 200 })
  const kept = gather(on(), [quest({ finished: at(START) })], NOW)
  expect(prune(kept, START + 90 * DAY)).toBe(kept)
  expect(prune(kept, START + 90 * DAY + 1).outcomes).toEqual([])
  const many = Array.from({ length: 205 }, (_, n) => quest({ id: `t-${n}`, finished: at(START + n * 1000) }))
  const full = gather(on(), many, NOW)
  expect(full.outcomes).toHaveLength(200)
  expect(full.outcomes[0]!.quest).toBe('t-204')
  expect(full.outcomes.at(-1)!.quest).toBe('t-5')
  // The five that didn't fit don't come and go with every look.
  expect(gather(full, many, NOW)).toBe(full)
})

test('a quest is sorted by its worst sign, and one without a sign is nothing to look at', () => {
  const base = outcomeOf(quest())!
  expect(reasonOf(base)).toBe(null)
  expect(reasonOf({ ...base, isHarder: true })).toBe('harder')
  expect(reasonOf({ ...base, isHarder: true, leftUndone: 1 })).toBe('left-undone')
  expect(reasonOf({ ...base, isHarder: true, leftUndone: 1, helperFailures: 1 })).toBe('helper-failed')
  expect(reasonOf({ ...base, isHarder: true, leftUndone: 1, helperFailures: 1, result: 'checks-failed' })).toBe('checks-failed')
  expect(reasonOf({ ...base, result: 'no-checks', passed: 0 })).toBe(null)
})

test('sorting applies only to the facts it read, and does nothing once it is off or paused', () => {
  const kept = gather(on(), [quest(), quest({ id: 't-2' })], NOW)
  const said = [{ quest: 't-1', finished: at(NOW - DAY), reason: 'harder' as const }, { quest: 't-2', finished: at(NOW), reason: 'harder' as const }, { quest: 't-3', finished: at(NOW), reason: null }]
  const done = settle(kept, said, '2026-12-30', at(NOW))
  expect(done.outcomes.map(o => [o.quest, o.state, o.reason])).toEqual([['t-1', 'sorted', 'harder'], ['t-2', 'new', null]])
  expect(done).toMatchObject({ sortedOn: '2026-12-30', sortedAt: at(NOW) })
  const off = turn(kept, 'off', at(NOW))
  expect(settle(off, said, '2026-12-30', at(NOW))).toBe(off)
  const paused = turn(kept, 'pause', at(NOW))
  expect(settle(paused, said, '2026-12-30', at(NOW))).toBe(paused)
})

test('the switches: on starts from now, off keeps what is saved, pause holds only the sorting', () => {
  const first = turn(EMPTY_LEARNING, 'on', at(NOW))
  expect(first).toMatchObject({ isOn: true, isPaused: false, since: at(NOW) })
  // Pressed again it doesn't move the start.
  expect(turn(first, 'on', at(NOW + DAY))).toBe(first)
  const kept = gather(on(), [quest()], NOW)
  const off = turn(turn(kept, 'pause', at(NOW)), 'off', at(NOW))
  expect(off).toMatchObject({ isOn: false, isPaused: false, since: null })
  expect(off.outcomes).toHaveLength(1)
  expect(gather(off, [quest({ id: 't-2' })], NOW)).toBe(off)
  const paused = turn(kept, 'pause', at(NOW))
  expect(gather(paused, [quest(), quest({ id: 't-2' })], NOW).outcomes).toHaveLength(2)
  expect(turn(paused, 'resume', at(NOW)).isPaused).toBe(false)
  expect(turn(EMPTY_LEARNING, 'pause', at(NOW))).toBe(EMPTY_LEARNING)
  // What was finished while it was off is not picked up later.
  expect(gather(turn(off, 'on', at(NOW + DAY)), [quest({ id: 't-off', finished: at(NOW + 1) })], NOW + DAY).outcomes.map(o => o.quest)).toEqual(['t-1'])
})

test('a file that does not read, or holds anything more, is no file at all', () => {
  const kept = gather(on(), [quest()], NOW)
  expect(readLearning(JSON.parse(JSON.stringify(kept)))).toEqual(kept)
  const [one] = kept.outcomes
  for (const bad of [null, [], {}, { ...kept, version: 2 }, { ...kept, isOn: 'yes' }, { ...kept, since: null }, { ...kept, since: 'soon' }, { ...kept, prompt: 'MARKER' }, { ...kept, outcomes: [{ ...one, title: 'MARKER' }] }, { ...kept, outcomes: [one, one] },
    { ...kept, outcomes: [{ ...one, passed: -1 }] }, { ...kept, outcomes: [{ ...one, helpers: ['MARKER'] }] }, { ...kept, outcomes: [{ ...one, state: 'approved' }] }, { ...kept, dropped: ['MARKER words'] }, { ...kept, sortedOn: 'today' }]) {
    expect(readLearning(bad)).toBe(null)
  }
})
