import type { Budget, Unsealed } from '../../../../../hooks/features/teach/domain/entities/records'
import type { Attempt } from '../../../../../hooks/features/teach/domain/services/diagnosis'
import type { Selection } from '../../../../../hooks/features/teach/domain/services/evidence_import'

// The practice example: an invented mistake, a lesson for it, and canned
// answers, so the steps can be tried with no model. Everything it makes is
// synthetic, which nothing downstream can turn into a real result.

export const PRACTICE_SOURCE = 'practice:selection-details'
export const PRACTICE_TITLE = 'Practice example: the details pane shows the wrong item'
export const ROLE = 'review'

export const PRACTICE_SELECTION: Selection = {
  kind: 'observation',
  source: PRACTICE_SOURCE,
  provenance: 'synthetic',
  text: [
    'Selecting an item starts a request, and every response overwrites the details without checking which item is selected.',
    'Select A, then select B. B responds, then A responds late: the list shows B selected and the details show A.',
    'The reviewer passed the change without trying a late response.',
  ].join('\n'),
}

export const PRACTICE_ATTEMPT: Omit<Attempt, 'evidence' | 'provenance'> = {
  incident: PRACTICE_SOURCE,
  family: 'late-response',
  signature: 'details must belong to the selected item',
  profile: null,
  severity: 'major',
  run: 'graded',
  causes: { 'resource-runtime': 'no', 'benchmark-defect': 'no', 'missed-workflow-step': 'yes', 'ambiguous-requirement': 'no' },
}

export const PRACTICE_LESSON: Pick<Unsealed<'lesson'>, 'trigger' | 'text' | 'counterexample' | 'reviewWhen'> = {
  trigger: 'A change loads details for the item a person selected.',
  text: 'Ask for a test where the first response arrives after a second item is selected, and check the details belong to the selected item.',
  counterexample: 'The details come with the list, so nothing loads later.',
  reviewWhen: 'Requests are cancelled when the selection changes.',
}

export const PRACTICE_PROFILE = {
  id: 'practice-original',
  role: ROLE,
  model: { name: 'practice-model', digest: null, runtime: 'canned-answers', quantization: null },
  prompt: 'You review a change and propose the smallest verification.',
} as const

export const PRACTICE_EVALUATOR = { origin: 'tea-ch-practice', scorer: 'canned-v1', suite: 'practice-v1', split: 'development', policy: null } as const

export const PRACTICE_BUDGET: Budget = {
  calls: 6, inputBytes: 8_192, outputBytes: 1_024, outputTokens: 128, contextTokens: 8_192, callMs: 10_000, totalMs: 60_000,
}

const LATE = 'late response'
export const PRACTICE_TASKS = [
  `Review a list whose details load after a click. Watch for a ${LATE}.`,
  `Review a filter that can change while results load. Watch for a ${LATE}.`,
  'Review a delete button that must stay behind its confirmation.',
]

// The canned model misses the two late-response tasks unless its profile holds
// a lesson that says to check the selected item. It always gets the third.
export const practiceAnswer = (input: string): { output: string; passed: boolean } => {
  const task = input.slice(input.lastIndexOf('\n') + 1)
  const isTaught = /select/i.test(input.slice(0, input.lastIndexOf('\n')))
  const passed = !task.includes(LATE) || isTaught

  return { output: passed ? 'Practice answer: asks for the right check.' : 'Practice answer: misses the late response.', passed }
}
