import { describe, expect, it } from 'vitest'

import type { PlanStep } from '../../../../shared/chat'
import { makeTask } from '../../tasks/api/fixtures'
import { filedPlan, joinedNote, waitingFor } from './plan_filing'

const step = (title: string, over: Partial<PlanStep> = {}): PlanStep => ({ title, description: null, priority: 'mid', criteria: [], points: null, waitsFor: [], after: [], ...over })
const file = (tasks: Parameters<typeof filedPlan>[0], plan: Partial<Parameters<typeof filedPlan>[1]>) => {
  let n = 0

  return filedPlan(tasks, { title: 'Voice input', goal: 'Hands free.', sagaId: null, steps: [], ...plan }, { now: '2027-01-01T10:00:00+00:00', newId: () => `n${n++}` })
}

describe('a plan that was agreed to', () => {
  it('becomes a saga whose chapters wait for each other', () => {
    const made = file([makeTask({ id: 'a', title: 'Build the parser' })], { steps: [step('Pick an engine', { points: 2, criteria: ['One is chosen'], description: 'Compare two.' }), step('Add the button', { waitsFor: [0], after: ['a'], priority: 'high' })] })
    if (made.kind !== 'filed') throw new Error(made.why)
    const [, saga, first, second] = made.tasks

    expect(saga).toMatchObject({ title: 'Voice input', description: 'Hands free.', state: 'queued', parentIds: [] })
    expect(first).toMatchObject({ title: 'Pick an engine', description: 'Compare two.', criteria: ['One is chosen'], points: 2, blockedBy: [], parentIds: [saga?.id] })
    expect(second).toMatchObject({ title: 'Add the button', priority: 'high', blockedBy: [first?.id, 'a'], parentIds: [saga?.id] })
    expect(second).not.toHaveProperty('points')
  })

  it('goes under the saga it was made for', () => {
    const made = file([makeTask({ id: 's', title: 'Backups' })], { sagaId: 's', steps: [step('One'), step('Two')] })

    expect(made.kind === 'filed' && made.tasks.map(task => task.parentIds)).toEqual([[], ['s'], ['s']])
  })

  it('is filed whole or not at all', () => {
    expect(file([makeTask({ id: 's', title: 'Backups', state: 'done' })], { sagaId: 's', steps: [step('One'), step('Two')] }).kind).toBe('refused')
    expect(file([], { sagaId: 'gone', steps: [step('One'), step('Two')] }).kind).toBe('refused')
  })

  it('doesn’t wait for what is finished or gone by now', () => {
    const made = file([makeTask({ id: 'd', title: 'Done', state: 'done' })], { steps: [step('One', { after: ['d', 'gone'] }), step('Two')] })

    expect(made.kind === 'filed' && made.tasks.at(-2)?.blockedBy).toEqual([])
  })
})

describe('a plan for what is on the board', () => {
  it('has no quest that waits for the saga it goes under, which only ends after it', () => {
    const made = file([makeTask({ id: 's', title: 'Backups' }), makeTask({ id: 'a', title: 'A' })], { sagaId: 's', steps: [step('One', { after: ['s', 'a'] }), step('Two')] })

    expect(made.kind === 'filed' && made.tasks.find(task => task.title === 'One')?.blockedBy).toEqual(['a'])
  })
})

describe('a quest that has to wait', () => {
  const tasks = [makeTask({ id: 'a', title: 'A' }), makeTask({ id: 'b', title: 'B', blockedBy: ['a'] })]

  it('waits for what it waited for already too', () => {
    expect(waitingFor([...tasks, makeTask({ id: 'c', title: 'C' })], 'b', ['c'])?.find(task => task.id === 'b')?.blockedBy).toEqual(['a', 'c'])
  })
  it('never for one that waits for it', () => {
    expect(waitingFor(tasks, 'a', ['b'])).toBeNull()
    expect(waitingFor(tasks, 'a', ['gone'])).toBeNull()
  })
  it('never for itself, or through another it is made to wait for at the same time', () => {
    expect(waitingFor(tasks, 'b', ['b'])).toBeNull()
    expect(waitingFor([...tasks, makeTask({ id: 'c', title: 'C' })], 'a', ['c', 'b'])).toBeNull()
  })
})

describe('more at the end of a note', () => {
  it.each([
    ['', 'Voice input', 'Voice input'],
    ['Some words.\n', 'More words.', 'Some words.\n\nMore words.'],
    ['- one\n- two\n', 'three', '- one\n- two\n- three'],
    ['- [ ] one', 'two', '- [ ] one\n- [ ] two'],
    ['- [x] one', 'two', '- [x] one\n- [ ] two'],
    ['* one', '- two\n- three', '* one\n* two\n* three'],
    ['1. one\n2. two', 'three', '1. one\n2. two\n3. three'],
    ['- one', '## Next\n\nText', '- one\n\n## Next\n\nText'],
    ['- one', 'Two lines\nof words', '- one\n\nTwo lines\nof words'],
  ])('%j and %j', (body, more, both) => expect(joinedNote(body, more)).toBe(both))
})
