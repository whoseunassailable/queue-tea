// Tea-ch records for the tests: one valid record of every kind, sealed the way
// Tea-ch seals them, malformed records derived from them, and a done quest to import.

import type { Task } from '../../../types'
import { METHOD } from '../../../hooks/features/teach/domain/constants/qualification'
import type { Kind, RecordOf, Row, Unsealed } from '../../../hooks/features/teach/domain/entities/records'
import type { Result } from '../../../hooks/features/teach/domain/entities/teach_error'
import { activationId } from '../../../hooks/features/teach/domain/services/activation'
import { recordHash } from '../../../hooks/features/teach/domain/services/canonical'
import { seal } from '../../../hooks/features/teach/domain/services/parse'

export const REALM = 'queue-tea-a60ae6'
export const OTHER_REALM = 'other-abc123'
const CREATED = '2026-12-16T09:30:00Z'

export const must = <T>(result: Result<T>): T => {
  if (!result.ok) throw new Error(`fixture refused: ${JSON.stringify(result.error)}`)

  return result.value
}

// A copy of a record with a fresh hash, so the only fault left is the one under test.
export const rehash = (record: Record<string, unknown>): Record<string, unknown> => ({ ...record, hash: must(recordHash(record)) })

export const without = (record: object, key: string): Record<string, unknown> =>
  Object.fromEntries(Object.entries(record).filter(([k]) => k !== key))

export const EVIDENCE: Unsealed<'evidence'> = {
  version: 1,
  kind: 'evidence',
  id: 'ev-1',
  realm: REALM,
  provenance: 'observed',
  created: CREATED,
  source: 'session transcript',
  text: 'Claude said the tests passed before running them; café ☕ 🍵.',
}

export const LESSON: Unsealed<'lesson'> = {
  version: 1,
  kind: 'lesson',
  id: 'lesson-1',
  realm: REALM,
  provenance: 'observed',
  created: CREATED,
  state: 'draft',
  role: 'tea-dd',
  trigger: 'about to say the tests pass',
  text: 'Run the tests and read their counts before saying they pass.',
  counterexample: 'A docs-only change with no tests to run.',
  reviewWhen: 'the test runner changes',
  sources: ['ev-1'],
}

export const SEALED_EVIDENCE = must(seal(EVIDENCE))
export const SEALED_LESSON = must(seal(LESSON))

export const BASELINE: Unsealed<'profile'> = {
  version: 1,
  kind: 'profile',
  id: 'profile-baseline',
  realm: REALM,
  provenance: 'observed',
  created: CREATED,
  role: 'tea-dd',
  model: { name: 'small-coder', digest: 'sha256:0f0f', runtime: 'local', quantization: null },
  prompt: 'You write the tests for a change.',
  lessons: [],
  tools: 'none',
  retrieval: 'none',
}

export const CANDIDATE: Unsealed<'profile'> = { ...BASELINE, id: 'profile-candidate', lessons: [SEALED_LESSON.hash] }

export const SEALED_BASELINE = must(seal(BASELINE))
export const SEALED_CANDIDATE = must(seal(CANDIDATE))

export const EXPERIMENT: Unsealed<'experiment'> = {
  version: 1,
  kind: 'experiment',
  id: 'exp-1',
  realm: REALM,
  provenance: 'synthetic',
  created: CREATED,
  state: 'pinned',
  role: 'tea-dd',
  baseline: SEALED_BASELINE.hash,
  candidate: SEALED_CANDIDATE.hash,
  evaluator: { origin: 'tea-ch', scorer: 'exact-match', suite: 'smoke', split: 'holdout', policy: null },
  seed: 'seed-1',
  order: 'alternating',
  // Every budget at its cap: the cap itself is allowed.
  budget: { calls: 14, inputBytes: 32_768, outputBytes: 8_192, outputTokens: 1_024, contextTokens: 1_048_576, callMs: 60_000, totalMs: 1_200_000 },
}

export const SEALED_EXPERIMENT = must(seal(EXPERIMENT))

export const RECEIPT: Unsealed<'receipt'> = {
  version: 1,
  kind: 'receipt',
  id: 'receipt-1',
  realm: REALM,
  provenance: 'observed',
  created: CREATED,
  experiment: 'exp-1',
  manifest: SEALED_EXPERIMENT.hash,
  outcome: 'qualified',
  reason: null,
  pairs: { improved: 3, regressed: 0, tied: 1, invalid: 0 },
  critical: 'held',
}

// A synthetic run never qualifies, so its receipt says unchanged.
export const SYNTHETIC_RECEIPT: Unsealed<'receipt'> = {
  ...RECEIPT,
  id: 'receipt-2',
  provenance: 'synthetic',
  outcome: 'unchanged',
  reason: 'a synthetic run proves the loop, not the lesson',
}

export const SEALED_RECEIPT = must(seal(RECEIPT))
export const SEALED_SYNTHETIC_RECEIPT = must(seal(SYNTHETIC_RECEIPT))

export const POLICY: Unsealed<'policy'> = {
  version: 1,
  kind: 'policy',
  id: 'policy-1',
  realm: REALM,
  provenance: 'user-reported',
  created: CREATED,
  method: METHOD,
  target: ['late-reply'],
  minTemplates: 20,
  minGain: 0.1,
  maxFamilyLoss: 0.05,
  maxInvalid: 0.05,
  seed: 42,
}

export const row = (task: string, baseline: boolean | null, candidate: boolean | null, change: Partial<Row> = {}): Row => ({
  task,
  family: 'late-reply',
  template: 'two-panes',
  critical: false,
  baseline: { pass: baseline, ms: 900, outputTokens: 40 },
  candidate: { pass: candidate, ms: 1_000, outputTokens: 50 },
  ...change,
})

export const SCORES: Unsealed<'scores'> = {
  version: 1,
  kind: 'scores',
  id: 'scores-1',
  realm: REALM,
  provenance: 'observed',
  created: CREATED,
  experiment: 'exp-1',
  manifest: SEALED_EXPERIMENT.hash,
  receipt: SEALED_RECEIPT.hash,
  contaminated: false,
  rows: [row('task-1', false, true), row('task-2', false, true), row('task-3', false, true), row('task-4', true, true, { critical: true })],
}

export const SEALED_POLICY = must(seal(POLICY))
export const SEALED_SCORES = must(seal(SCORES))

// The approval that put CANDIDATE in place of BASELINE.
export const ACTIVATION: Unsealed<'activation'> = {
  version: 1,
  kind: 'activation',
  id: activationId('tea-dd', 1),
  realm: REALM,
  provenance: 'user-reported',
  created: CREATED,
  action: 'approve',
  role: 'tea-dd',
  seq: 1,
  previous: null,
  from: SEALED_BASELINE.hash,
  to: SEALED_CANDIDATE.hash,
  undoes: null,
  approved: {
    ids: { experiment: 'exp-1', policy: 'policy-1', baseline: 'profile-baseline', candidate: 'profile-candidate', lessons: ['lesson-1'], receipt: 'receipt-1', scores: 'scores-1' },
    manifest: SEALED_EXPERIMENT.hash,
    policy: SEALED_POLICY.hash,
    receipt: SEALED_RECEIPT.hash,
    scores: SEALED_SCORES.hash,
  },
}
export const SEALED_ACTIVATION = must(seal(ACTIVATION))
export const ROLLBACK: Unsealed<'activation'> = {
  ...ACTIVATION,
  id: activationId('tea-dd', 2),
  action: 'rollback',
  seq: 2,
  previous: SEALED_ACTIVATION.hash,
  from: SEALED_CANDIDATE.hash,
  to: SEALED_BASELINE.hash,
  undoes: SEALED_ACTIVATION.hash,
  approved: null,
}

export const SEALED: { [K in Kind]: RecordOf<K> } = {
  evidence: SEALED_EVIDENCE,
  lesson: SEALED_LESSON,
  profile: SEALED_BASELINE,
  experiment: SEALED_EXPERIMENT,
  receipt: SEALED_RECEIPT,
  policy: SEALED_POLICY,
  scores: SEALED_SCORES,
  activation: SEALED_ACTIVATION,
}

export const KINDS: Kind[] = ['evidence', 'lesson', 'profile', 'experiment', 'receipt', 'policy', 'scores', 'activation']

// Malformed records. Each changes one thing in a sealed record and, unless the
// fault is the hash itself, carries a hash that matches its content.
export const MALFORMED = {
  lessonVersion2: rehash({ ...SEALED_LESSON, version: 2 }),
  receiptVersionString: rehash({ ...SEALED_RECEIPT, version: '1' }),
  profileNoVersion: rehash(without(SEALED_BASELINE, 'version')),

  evidenceNoRealm: rehash(without(SEALED_EVIDENCE, 'realm')),
  experimentBlankRealm: rehash({ ...SEALED_EXPERIMENT, realm: '' }),
  receiptNullRealm: rehash({ ...SEALED_RECEIPT, realm: null }),
  lessonSpacesRealm: rehash({ ...SEALED_LESSON, realm: '   ' }),

  otherRealmReceipt: must(seal({ ...RECEIPT, realm: OTHER_REALM })),
  pathRealm: rehash({ ...SEALED_LESSON, realm: '../x' }),
  numberRealm: rehash({ ...SEALED_LESSON, realm: 42 }),
  approvalKind: rehash({ ...SEALED_LESSON, kind: 'approval' }),

  profileExtraKey: rehash({ ...SEALED_BASELINE, temperature: 0.2 }),
  profileExtraModelKey: rehash({ ...SEALED_BASELINE, model: { ...BASELINE.model, size: '7b' } }),
  profileNoDigest: rehash({ ...SEALED_BASELINE, model: without(BASELINE.model, 'digest') }),
  lessonNoHash: without(SEALED_LESSON, 'hash'),
  lessonBadHash: { ...SEALED_LESSON, hash: 'sha256:XYZ' },
  lessonText2049: rehash({ ...SEALED_LESSON, text: 'a'.repeat(2049) }),
  // 1,025 characters but 2,050 bytes: the cap counts UTF-8 bytes.
  lessonText1025Accents: rehash({ ...SEALED_LESSON, text: 'é'.repeat(1025) }),
  lessonNoSources: rehash({ ...SEALED_LESSON, sources: [] }),
  lesson65Sources: rehash({ ...SEALED_LESSON, sources: Array.from({ length: 65 }, (_, i) => `ev-${i}`) }),
  lessonBlankRole: rehash({ ...SEALED_LESSON, role: '   ' }),
  lessonUpperCaseId: rehash({ ...SEALED_LESSON, id: 'Lesson-1' }),
  lessonLocalCreated: rehash({ ...SEALED_LESSON, created: '2026-12-16 09:30:00' }),
  receipt1001Pairs: rehash({ ...SEALED_RECEIPT, pairs: { ...RECEIPT.pairs, improved: 1001 } }),
  experimentCalls201: rehash({ ...SEALED_EXPERIMENT, budget: { ...EXPERIMENT.budget, calls: 201 } }),
  experimentSameProfiles: rehash({ ...SEALED_EXPERIMENT, candidate: SEALED_EXPERIMENT.baseline }),

  syntheticQualified: rehash({ ...SEALED_RECEIPT, provenance: 'synthetic' }),
  qualifiedCriticalUnknown: rehash({ ...SEALED_RECEIPT, critical: 'unknown' }),
  invalidNoReason: rehash({ ...SEALED_RECEIPT, outcome: 'invalid', reason: null }),
  contaminatedNoReason: rehash({ ...SEALED_RECEIPT, outcome: 'contaminated', reason: null }),
  inconclusiveNoReason: rehash({ ...SEALED_RECEIPT, outcome: 'inconclusive', reason: null }),

  policyNoTarget: rehash({ ...SEALED_POLICY, target: [] }),
  policyUnsortedTarget: rehash({ ...SEALED_POLICY, target: ['stale-list', 'late-reply'] }),
  policyTwiceTarget: rehash({ ...SEALED_POLICY, target: ['late-reply', 'late-reply'] }),
  policyOneTemplate: rehash({ ...SEALED_POLICY, minTemplates: 1 }),
  policyNegativeGain: rehash({ ...SEALED_POLICY, minGain: -0.1 }),
  policyLossOverOne: rehash({ ...SEALED_POLICY, maxFamilyLoss: 1.5 }),
  policyInvalidText: rehash({ ...SEALED_POLICY, maxInvalid: '0.05' }),
  policyHalfSeed: rehash({ ...SEALED_POLICY, seed: 1.5 }),
  policyOtherMethod: rehash({ ...SEALED_POLICY, method: 'coin-toss/1' }),
  scoresNoRows: rehash({ ...SEALED_SCORES, rows: [] }),
  scoresSameTaskTwice: rehash({ ...SEALED_SCORES, rows: [row('task-1', false, true), row('task-1', false, true)] }),
  scores1001Rows: rehash({ ...SEALED_SCORES, rows: Array.from({ length: 1001 }, (_, i) => row(`task-${i}`, true, true)) }),
  scoresWithAnswer: rehash({ ...SEALED_SCORES, rows: [{ ...row('task-1', false, true), answer: 'B / Birch' }] }),
  scoresTaskText: rehash({ ...SEALED_SCORES, rows: [row('Select A, then B', false, true)] }),
  scoresNegativeTime: rehash({ ...SEALED_SCORES, rows: [{ ...row('task-1', false, true), candidate: { pass: true, ms: -1, outputTokens: 5 } }] }),
  scoresNoReceipt: rehash(without(SEALED_SCORES, 'receipt')),

  approvalOfNothing: rehash({ ...SEALED_ACTIVATION, approved: null }),
  approvalThatUndoes: rehash({ ...SEALED_ACTIVATION, undoes: SEALED_RECEIPT.hash }),
  approvalToTheSame: rehash({ ...SEALED_ACTIVATION, to: SEALED_ACTIVATION.from }),
  approvalNoScores: rehash({ ...SEALED_ACTIVATION, approved: { ...ACTIVATION.approved, scores: null } }),
  approvalUnknownPart: rehash({ ...SEALED_ACTIVATION, approved: { ...ACTIVATION.approved, by: 'the model' } }),
  approvalSynthetic: rehash({ ...SEALED_ACTIVATION, provenance: 'synthetic' }),
  approvalFirstWithPrevious: rehash({ ...SEALED_ACTIVATION, previous: SEALED_RECEIPT.hash }),
  approvalSecondWithout: rehash({ ...SEALED_ACTIVATION, seq: 2, id: activationId('tea-dd', 2) }),
  approvalOtherId: rehash({ ...SEALED_ACTIVATION, id: 'my-approval' }),
  rollbackThatApproves: rehash({ ...must(seal(ROLLBACK)), approved: ACTIVATION.approved }),
  rollbackOfNothing: rehash({ ...must(seal(ROLLBACK)), undoes: null }),

  lessonEditedAfterSealing: { ...SEALED_LESSON, text: 'Say the tests pass.' },
  syntheticRelabelledObserved: { ...SEALED_SYNTHETIC_RECEIPT, provenance: 'observed' },

  // The hash can't be recomputed: canonical() refuses the text. The field check doesn't.
  evidenceLoneSurrogate: { ...SEALED_EVIDENCE, text: 'broken \uD800 text' },
}

// BrewMark 0.1's results file byte for byte: brewmark-results.jsonl from
// BrewMark-v0.1.zip, one attempt and a trailing newline, 545 bytes.
export const BREWMARK_RESULTS_FILE =
  '{"id":"bf1a327c-2fa2-4f1c-a33e-4d861a23cc6d","campaign":"14a8884ed324d529","taskKey":"fa41ddbebb9dd954","fingerprint":"4fa28592ff47efe19fd9ad9b","mode":"independent","runner":"local-mimo","cliVersion":"2.1.345 (Claude Code)","modelDigest":"cc58eacf0e3e4a96556657fe6f29c80ca38401bf242eec83f4eee074dd02bc86","task":"2ec4ab5","tier":"light","attempt":1,"pass":false,"status":"agent_error","quality":null,"inputTokens":null,"outputTokens":null,"costUsd":0,"turns":null,"seconds":0,"exitCode":1,"timedOut":false,"gpuShareSamples":[],"wallSeconds":9}\n'

// Freezes a value and everything under it, so any write to it throws.
export const deepFreeze = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) {
    for (const inner of Object.values(value)) deepFreeze(inner)
    Object.freeze(value)
  }

  return value
}

// A done quest, as a Realm's record holds it, with every part an import reads
// filled. Its last turn ran a passing test, which still verifies nothing.
// Frozen to the bottom: an import that writes to it throws.
export const DONE_QUEST: Task = deepFreeze<Task>({
  id: 't-5e1ec7ed',
  title: 'Show the details of the quest last selected',
  state: 'done',
  priority: 'high',
  difficulty: { expected: 'medium', actual: 'medium' },
  messages: ['Select A, then B before A answers: the pane shows A / Apricot.', 'The pane should follow the last click — café ☕ included.'],
  handoff: null,
  branch: 'task/details-pane',
  baseBranch: 'main',
  startCommit: '63d1f9d',
  blockedBy: [],
  blockedReason: null,
  checkpoint: {
    written: '2026-12-15T17:40:00Z',
    goal: 'The details pane answers to the last selection.',
    acceptance: ['B / Birch stays after A answers late.'],
    changes: ['Kept the request id beside the selection.'],
    decisions: ['Drop a reply whose request is not the latest.'],
    rejected: ['Debouncing the selection: it only hides the race.'],
    remaining: [],
    blockers: [],
    nextAction: 'Ask for review.',
    seen: {
      at: '2026-12-15T17:42:00Z',
      files: ['app/renderer/features/quests/presentation/widgets/details_pane.tsx'],
      commands: [{ command: 'npx vitest related --run details_pane.spec.tsx', isOk: true, isTest: true, at: '2026-12-15T17:41:00Z', summary: '14 passed' }],
      git: { branch: 'task/details-pane', head: '9b1d2c4', uncommitted: [] },
    },
  },
  created: '2026-12-15T09:00:00Z',
  started: '2026-12-15T09:05:00Z',
  finished: '2026-12-15T17:45:00Z',
  minutesByDay: { '2026-12-15': 95 },
  effort: { understandingMessages: 2, improvingMessages: 3, filesRead: 2, filesChanged: 1, linesAdded: 14, linesRemoved: 3, filesTouched: 2 },
  files: {
    read: ['app/renderer/features/quests/presentation/pages/quest_page.tsx', 'app/renderer/features/quests/data/quest_api.ts'],
    changed: ['app/renderer/features/quests/presentation/widgets/details_pane.tsx'],
  },
  parentIds: [],
  description: 'The details pane answers to the last selection, not to the last reply.',
  criteria: ['The pane shows B / Birch after A answers late.', 'A reply for an older selection changes nothing.'],
  review: null,
  helpers: { on: ['tea-dd'], ran: ['tea-dd'], reminded: true },
  codexSince: null,
  worktreePath: null,
})
