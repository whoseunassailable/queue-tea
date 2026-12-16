import { expect, test } from 'claude-code/testing'

import { EXPERIMENT_STATES, LESSON_STATES, type TeachRecord } from '../../../hooks/features/teach/domain/entities/records'
import { parseRecord } from '../../../hooks/features/teach/domain/services/parse'
import { transition } from '../../../hooks/features/teach/domain/services/transitions'
import { must, REALM, SEALED_BASELINE, SEALED_EVIDENCE, SEALED_EXPERIMENT, SEALED_LESSON, SEALED_RECEIPT } from './fixtures'

const lessonIn = (state: (typeof LESSON_STATES)[number]) => ({ ...SEALED_LESSON, state })
const experimentIn = (state: (typeof EXPERIMENT_STATES)[number]) => ({ ...SEALED_EXPERIMENT, state })

test('a lesson goes draft → reviewed → eligible → superseded, keeping its hash and still parsing', () => {
  const reviewed = must(transition(SEALED_LESSON, 'review'))
  const eligible = must(transition(reviewed, 'admit'))
  const superseded = must(transition(eligible, 'supersede'))

  expect([reviewed.state, eligible.state, superseded.state]).toEqual(['reviewed', 'eligible', 'superseded'])
  for (const lesson of [reviewed, eligible, superseded]) {
    expect(lesson.hash).toBe(SEALED_LESSON.hash)
    expect(parseRecord(lesson, REALM, 'lesson').ok).toBe(true)
  }
})

test('an experiment goes pinned → running → finished, keeping its hash and still parsing', () => {
  const running = must(transition(SEALED_EXPERIMENT, 'start'))
  const finished = must(transition(running, 'finish'))

  expect([running.state, finished.state]).toEqual(['running', 'finished'])
  for (const experiment of [running, finished]) {
    expect(experiment.hash).toBe(SEALED_EXPERIMENT.hash)
    expect(parseRecord(experiment, REALM, 'experiment').ok).toBe(true)
  }
})

test('a transition changes only the state', () => {
  const reviewed = must(transition(SEALED_LESSON, 'review'))

  expect(reviewed).toEqual({ ...SEALED_LESSON, state: 'reviewed' })
})

test('a transition leaves the record it was given untouched', () => {
  const before: unknown = JSON.parse(JSON.stringify(SEALED_LESSON))
  const frozen = Object.freeze({ ...SEALED_LESSON })

  const reviewed = must(transition(frozen, 'review'))

  expect(frozen).toEqual(before)
  expect(reviewed === frozen).toBe(false)
})

// Every action from every state, against the tables in the plan.

const LESSON_MOVES: Record<string, Partial<Record<string, string>>> = {
  review: { draft: 'reviewed' },
  admit: { reviewed: 'eligible' },
  reject: { draft: 'rejected', reviewed: 'rejected', eligible: 'rejected' },
  supersede: { reviewed: 'superseded', eligible: 'superseded' },
}

const EXPERIMENT_MOVES: Record<string, Partial<Record<string, string>>> = {
  start: { pinned: 'running' },
  finish: { running: 'finished' },
  cancel: { pinned: 'cancelled', running: 'cancelled' },
  interrupt: { running: 'interrupted' },
}

test('every lesson action is allowed from its states only', () => {
  for (const [action, allowed] of Object.entries(LESSON_MOVES)) {
    for (const from of LESSON_STATES) {
      const to = allowed[from]
      const result = transition(lessonIn(from), action)

      expect(result).toEqual(
        to === undefined
          ? { ok: false, error: { code: 'illegal_transition', kind: 'lesson', action, from } }
          : { ok: true, value: { ...SEALED_LESSON, state: to } },
      )
    }
  }
})

test('every experiment action is allowed from its states only', () => {
  for (const [action, allowed] of Object.entries(EXPERIMENT_MOVES)) {
    for (const from of EXPERIMENT_STATES) {
      const to = allowed[from]
      const result = transition(experimentIn(from), action)

      expect(result).toEqual(
        to === undefined
          ? { ok: false, error: { code: 'illegal_transition', kind: 'experiment', action, from } }
          : { ok: true, value: { ...SEALED_EXPERIMENT, state: to } },
      )
    }
  }
})

// The clauses of the acceptance criterion, as named fixtures

const ILLEGAL: [string, TeachRecord, string, string][] = [
  ['a draft lesson cannot be admitted', lessonIn('draft'), 'admit', 'draft'],
  ['a rejected lesson cannot be reviewed', lessonIn('rejected'), 'review', 'rejected'],
  ['a finished experiment cannot start', experimentIn('finished'), 'start', 'finished'],
  ['a pinned experiment cannot be interrupted', experimentIn('pinned'), 'interrupt', 'pinned'],
]

for (const [behaviour, record, action, from] of ILLEGAL) {
  test(behaviour, () => {
    expect(transition(record, action)).toEqual({ ok: false, error: { code: 'illegal_transition', kind: record.kind, action, from } })
  })
}

const UNSUPPORTED: [string, TeachRecord, string][] = [
  ['a lesson has no "activate" action', SEALED_LESSON, 'activate'],
  ['a receipt has no actions, so not "review"', SEALED_RECEIPT, 'review'],
  ['a profile has no actions, so not "start"', SEALED_BASELINE, 'start'],
  ['evidence has no actions, so not ""', SEALED_EVIDENCE, ''],
  ['"toString" is not a lesson action, though every object has one', SEALED_LESSON, 'toString'],
  ['"constructor" is not a lesson action', SEALED_LESSON, 'constructor'],
  ['"__proto__" is not an experiment action', SEALED_EXPERIMENT, '__proto__'],
  ['an experiment action is not a lesson action', SEALED_LESSON, 'start'],
  ['actions are case-sensitive', SEALED_LESSON, 'Review'],
]

for (const [behaviour, record, action] of UNSUPPORTED) {
  test(behaviour, () => {
    expect(transition(record, action)).toEqual({ ok: false, error: { code: 'unsupported_action', kind: record.kind, action } })
  })
}
