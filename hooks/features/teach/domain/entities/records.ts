// Tea-ch's versioned records. Every one carries its schema version, Realm,
// provenance and a content hash; docs/tea-ch-architecture.md has the design.

export const PROVENANCES = ['synthetic', 'observed', 'user-reported'] as const
export const LESSON_STATES = ['draft', 'reviewed', 'eligible', 'rejected', 'superseded'] as const
export const EXPERIMENT_STATES = ['pinned', 'running', 'finished', 'cancelled', 'interrupted'] as const
export const OUTCOMES = ['qualified', 'regressed', 'unchanged', 'inconclusive', 'invalid', 'contaminated'] as const

export type Kind = 'evidence' | 'lesson' | 'profile' | 'experiment' | 'receipt'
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

// What ran. null is an explicitly unknown pin, which TCH-13 keeps from qualifying.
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

export type Lesson = Envelope<'lesson'> & {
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
  retrieval: 'none'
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

export type RecordOf<K extends Kind> = {
  evidence: Evidence
  lesson: Lesson
  profile: Profile
  experiment: Experiment
  receipt: Receipt
}[K]

export type TeachRecord = RecordOf<Kind>
export type LearningKind = Exclude<Kind, 'evidence'>
export type LearningRecord = RecordOf<LearningKind>

// A record before seal() adds its hash.
export type Unsealed<K extends Kind> = Omit<RecordOf<K>, 'hash'>
