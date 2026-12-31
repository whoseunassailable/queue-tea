import { describe, expect, it } from 'vitest'

import { eventsOf, stepsOf, timeText } from './quest_run'
import type { RunInput } from './quest_run'

const quest = (over: Partial<RunInput> = {}): RunInput => ({ started: null, stages: [], steps: [], checks: [], commits: [], step: null, ...over })
/** A time on one day, and the same time as a number. */
const at = (time: string) => `2026-12-30T${time}:00.000Z`
const ms = (hour: number, minute: number) => Date.UTC(2026, 11, 30, hour, minute)
const check = (time: string, isOk: boolean, command = 'npm test') => ({ command, isOk, at: at(time) })

describe('the steps of a running quest', () => {
  const steps: RunInput['steps'] = [{ text: 'Read', mark: 'done' }, { text: 'Write', mark: 'now' }, { text: 'Test', mark: 'next' }]
  const stages: RunInput['stages'] = [{ name: 'Plan', mark: 'done' }, { name: 'Build', mark: 'now' }]

  it("are the quest's own when it has any", () => {
    expect(stepsOf(quest({ steps, stages }))).toEqual(steps)
  })

  it('are its stages by name when it has none', () => {
    expect(stepsOf(quest({ stages }))).toEqual([{ text: 'Plan', mark: 'done' }, { text: 'Build', mark: 'now' }])
  })

  it('are none when it has neither', () => {
    expect(stepsOf(quest())).toEqual([])
  })

  it('has the current one failed when the newest check is not ok', () => {
    expect(stepsOf(quest({ steps, checks: [check('10:00', true), check('11:00', false)] })).map(s => s.mark)).toEqual(['done', 'failed', 'next'])
    expect(stepsOf(quest({ stages, checks: [check('10:00', false)] })).map(s => s.mark)).toEqual(['done', 'failed'])
  })

  it('goes by the latest check, wherever it stands in the list', () => {
    expect(stepsOf(quest({ steps, checks: [check('12:00', true), check('11:00', false)] })).map(s => s.mark)).toEqual(['done', 'now', 'next'])
    expect(stepsOf(quest({ steps, checks: [check('10:00', true), check('12:00', false), check('11:00', true)] })).map(s => s.mark)).toEqual(['done', 'failed', 'next'])
  })

  it('has only the first of several current ones failed', () => {
    const several: RunInput['steps'] = [{ text: 'a', mark: 'next' }, { text: 'b', mark: 'now' }, { text: 'c', mark: 'now' }]

    expect(stepsOf(quest({ steps: several, checks: [check('10:00', false)] })).map(s => s.mark)).toEqual(['next', 'failed', 'now'])
  })

  it('has nothing failed when no step is current', () => {
    const rest: RunInput['steps'] = [{ text: 'a', mark: 'done' }, { text: 'b', mark: 'next' }]

    expect(stepsOf(quest({ steps: rest, checks: [check('10:00', false)] }))).toEqual(rest)
  })
})

describe('what has happened on it', () => {
  it('is everything that has a time, the newest first', () => {
    expect(eventsOf(quest({
      started: at('09:00'),
      checks: [check('10:00', false), check('12:00', true, 'npm run typecheck')],
      commits: [{ message: 'added the parser', at: at('11:00') }],
      step: { text: 'Write', at: at('09:30') },
    }))).toEqual([
      { at: ms(12, 0), kind: 'check', text: 'npm run typecheck', isOk: true },
      { at: ms(11, 0), kind: 'commit', text: 'added the parser', isOk: null },
      { at: ms(10, 0), kind: 'check', text: 'npm test', isOk: false },
      { at: ms(9, 30), kind: 'step', text: 'Write', isOk: null },
      { at: ms(9, 0), kind: 'started', text: '', isOk: null },
    ])
  })

  it('is nothing for a quest without any of them', () => {
    expect(eventsOf(quest())).toEqual([])
  })

  it('has none of the steps and stages, which have no time', () => {
    expect(eventsOf(quest({ steps: [{ text: 'a', mark: 'now' }], stages: [{ name: 'b', mark: 'done' }] }))).toEqual([])
  })

  it('goes by the time itself, not by how it is written', () => {
    const commits = [{ message: 'first', at: '2026-12-30T11:00:00+02:00' }, { message: 'second', at: '2026-12-30T10:00:00Z' }]

    expect(eventsOf(quest({ commits })).map(e => [e.text, e.at])).toEqual([['second', ms(10, 0)], ['first', ms(9, 0)]])
  })

  it('leaves out what has a time that cannot be read', () => {
    expect(eventsOf(quest({
      started: 'soon',
      checks: [{ command: 'npm test', isOk: true, at: '' }, check('10:00', true)],
      commits: [{ message: 'lost', at: 'yesterday-ish' }],
      step: { text: 'Write', at: 'x' },
    }))).toEqual([{ at: ms(10, 0), kind: 'check', text: 'npm test', isOk: true }])
  })

  it('orders equal times as step, check, commit, started, and keeps the order given within them', () => {
    const now = at('10:00')
    const events = eventsOf(quest({
      started: now,
      commits: [{ message: 'commit 1', at: now }, { message: 'commit 2', at: now }],
      checks: [check('10:00', true, 'check 1'), check('10:00', false, 'check 2')],
      step: { text: 'step', at: now },
    }))

    expect(events.map(e => e.text || e.kind)).toEqual(['step', 'check 1', 'check 2', 'commit 1', 'commit 2', 'started'])
  })
})

describe('how long it took', () => {
  it.each([
    [0, '00m 00s'],
    [999, '00m 00s'],
    [1999, '00m 01s'],
    [60_000, '01m 00s'],
    [272_000, '04m 32s'],
    [3_599_999, '59m 59s'],
    [3_600_000, '1h 00m'],
    [3_899_999, '1h 04m'],
    [45_240_000, '12h 34m'],
    [360_000_000, '100h 00m'],
    [-5000, '00m 00s'],
    [Number.NaN, '00m 00s'],
    [Number.POSITIVE_INFINITY, '00m 00s'],
  ])('reads %s ms as %s', (time, text) => {
    expect(timeText(time)).toBe(text)
  })
})
