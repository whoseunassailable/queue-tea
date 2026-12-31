// Tea-ch's versioned records. Every one carries its schema version, Realm,
// provenance and a content hash; docs/tea-ch-architecture.md has the design.

export const PROVENANCES = ['synthetic', 'observed', 'user-reported'] as const
export const LESSON_STATES = ['draft', 'reviewed', 'eligible', 'rejected', 'superseded'] as const
export const EXPERIMENT_STATES = ['pinned', 'running', 'finished', 'cancelled', 'interrupted'] as const
export const OUTCOMES = ['qualified', 'regressed', 'unchanged', 'inconclusive', 'invalid', 'contaminated'] as const

export type Kind = 'evidence' | 'lesson' | 'profile' | 'experiment' | 'receipt' | 'policy' | 'scores' | 'activation'
export type Hash = `sha256:${string}`
export type Provenance = (typeof PROVENANCES)[number]

export type Envelope<K extends Kind> = {
  version: 1
  kind: K
  id: string
  realm: string
  provenance: Provenance
  created: string
  hash: Hash
}

export type LessonState = (typeof LESSON_STATES)[number]
export type ExperimentState = (typeof EXPERIMENT_STATES)[number]
export type Outcome = (typeof OUTCOMES)[number]

// What ran. null is an explicitly unknown pin, which services/review.ts keeps from qualifying.
export type ModelPin = { name: string; digest: string | null; runtime: string | null; quantization: string | null }

export type Budget = {
  calls: number
  inputBytes: number
  outputBytes: number
  outputTokens: number
  contextTokens: number
  callMs: number
  totalMs: number
}

export type Evidence = Envelope<'evidence'> & { source: string; text: string }

// Version 1 is an instruction. Version 2 is a workflow: form is 'steps' and
// text is its steps, one to a line. Neither has a field that could name a tool,
// a model or a permission, and a record with any other field is refused.
export type Lesson = Omit<Envelope<'lesson'>, 'version'> & {
  version: 1 | 2
  form?: 'steps'
  state: LessonState
  role: string
  trigger: string
  text: string
  counterexample: string
  reviewWhen: string
  sources: string[]
}

// lessons is ordered; an empty list is a baseline.
export type Profile = Envelope<'profile'> & {
  role: string
  model: ModelPin
  prompt: string
  lessons: Hash[]
  tools: 'none'
  // How a task is given the lessons: 'none', every one of them; 'asks-1', those the model says it needs.
  retrieval: 'none' | 'asks-1'
}

export type Experiment = Envelope<'experiment'> & {
  state: ExperimentState
  role: string
  baseline: Hash
  candidate: Hash
  evaluator: { origin: string; scorer: string; suite: string; split: string; policy: Hash | null }
  seed: string | null
  order: 'alternating'
  budget: Budget
}

// manifest is the experiment's hash, which binds both profiles, scorer, suite, split and policy.
export type Receipt = Envelope<'receipt'> & {
  experiment: string
  manifest: Hash
  outcome: Outcome
  reason: string | null
  pairs: { improved: number; regressed: number; tied: number; invalid: number }
  critical: 'held' | 'regressed' | 'unknown'
}

// What a comparison is judged by, locked before any result is seen: an
// experiment pins this record's hash as evaluator.policy. Shares are from 0 to 1.
export type Policy = Envelope<'policy'> & {
  method: string
  // The families the lesson is for, sorted. The gain is measured on these; every other family only has to hold.
  target: string[]
  // How many templates of the target families need a valid pair.
  minTemplates: number
  minGain: number
  // How much of any one family's pass rate may be lost.
  maxFamilyLoss: number
  maxInvalid: number
  seed: number
}

// One profile's try at a task. A null pass is no valid score; a null cost wasn't measured.
export type Side = { pass: boolean | null; ms: number | null; outputTokens: number | null }

// One task under both profiles. The names are opaque ids: a task's text and answer stay with the evaluator.
export type Row = { task: string; family: string; template: string; critical: boolean; baseline: Side; candidate: Side }

// The rows a receipt's totals come from. receipt is that receipt's hash.
export type Scores = Envelope<'scores'> & { experiment: string; manifest: Hash; receipt: Hash; contaminated: boolean; rows: Row[] }

// One approval or rollback for one role. They form a chain: the newest one
// says which profile is in use, and each names the one before it, so the
// switch and its audit entry are one record and no approval counts twice.
export type Activation = Envelope<'activation'> & {
  action: 'approve' | 'rollback'
  role: string
  // From 1 up, with no gaps.
  seq: number
  previous: Hash | null
  // The profile in use before and after.
  from: Hash
  to: Hash
  // The approval a rollback takes back.
  undoes: Hash | null
  // What the person approved: where the records are, and their hashes.
  approved: {
    ids: { experiment: string; policy: string; baseline: string; candidate: string; lessons: string[]; receipt: string; scores: string }
    manifest: Hash
    policy: Hash
    receipt: Hash
    scores: Hash
  } | null
}

export type RecordOf<K extends Kind> = {
  evidence: Evidence
  lesson: Lesson
  profile: Profile
  experiment: Experiment
  receipt: Receipt
  policy: Policy
  scores: Scores
  activation: Activation
}[K]

export type TeachRecord = RecordOf<Kind>
// Evidence has its own store, and an activation is only ever added through ProfileRegistry.
export type LearningKind = Exclude<Kind, 'evidence' | 'activation'>
export type LearningRecord = RecordOf<LearningKind>

// A record before seal() adds its hash.
export type Unsealed<K extends Kind> = Omit<RecordOf<K>, 'hash'>
