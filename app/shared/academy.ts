// What the Academy screen and main say to each other. Main decides every
// action and sends its reason; the window only shows it.

export type AcademySource = 'observed' | 'user-reported' | 'synthetic'

// blocked: why the action can't run now, in the words shown under it. null: it can.
export type AcademyAction = { blocked: string | null }

export type AcademyDiagnosis = {
  // null: unknown, and checks says what would settle it.
  cause: string | null
  alternatives: string[]
  checks: string[]
}

export type AcademyEvidenceRow = {
  id: string
  title: string
  source: AcademySource
  // The quest it came from; null for a note or the practice example.
  quest: string | null
  added: string
  diagnosis: AcademyDiagnosis
  // The lessons drawn from it, by id.
  lessons: string[]
  draft: AcademyAction
  // What deleting it would touch: lessons by name, finished results, and whether one of those lessons is in use.
  affects: { lessons: string[]; results: number; isInUse: boolean }
  remove: AcademyAction
}

export const LESSON_FIELDS = ['trigger', 'text', 'counterexample', 'reviewWhen'] as const
export type LessonField = (typeof LESSON_FIELDS)[number]
export type LessonFields = Record<LessonField, string>

export type LessonStatus = 'draft' | 'reviewed' | 'in-use' | 'on-hold' | 'rejected' | 'superseded'

export type AcademyOutcome = 'qualified' | 'regressed' | 'unchanged' | 'inconclusive' | 'invalid' | 'contaminated'

export type AcademyRun = {
  id: string
  state: 'pinned' | 'running' | 'finished' | 'cancelled' | 'interrupted'
  isPractice: boolean
  // What differs between its two sides: one lesson, or giving the lessons only to tasks they fit.
  compares: 'lesson' | 'picking'
  started: string
  // Why it was run again; null for a first run.
  why: string | null
  // null: no receipt.
  outcome: AcademyOutcome | null
  // The outcome in a sentence.
  says: string
  pairs: { improved: number; regressed: number; tied: number; invalid: number } | null
  critical: 'held' | 'regressed' | 'unknown' | null
  model: string | null
  evaluator: string
  baseline: string
  candidate: string
  approve: AcademyAction
  // What the person is looking at; an approval sends it back. null: nothing to approve.
  seen: AcademySeen | null
  // null: a practice run, or one that can't be judged again.
  details: AcademyDetails | null
}
// How a real comparison was judged, worked out again each time it is read.
export type AcademyDetails = {
  // Right answers of the pairs that have a score, by family. isTarget: what the lesson is for.
  families: { name: string; isTarget: boolean; of: number; before: number; after: number; noScore: number }[]
  // Change in the share of right answers on the target, and its 95% interval, from -1 to 1.
  gain: number | null
  interval: readonly [number, number] | null
  // Kinds of task the target was tried on, and how many a real answer needs.
  kinds: number
  kindsNeeded: number
  // null: not all of it was measured.
  costs: { before: AcademyCost; after: AcademyCost }
  // Everything that keeps it from being approved.
  blockers: string[]
}
export type AcademyCost = { ms: number | null; tokens: number | null }
export type AcademySeen = { receipt: string; scores: string; head: string | null }

export type AcademyLesson = LessonFields & {
  id: string
  // L-3, as the screen names it.
  name: string
  // Changes with the lesson; an action sends back the one it was shown.
  version: string
  status: LessonStatus
  source: AcademySource
  role: string
  // The evidence it was drawn from, by id.
  sources: string[]
  created: string
  // Newest first.
  runs: AcademyRun[]
  can: { edit: AcademyAction; review: AcademyAction; reject: AcademyAction; redraft: AcademyAction; run: AcademyAction }
}

export type AcademyInUse = {
  status: 'original' | 'active' | 'on-hold'
  role: string
  // The lesson last put in use, as the screen names it.
  lesson: string | null
  since: string | null
  profile: string | null
  // The profile a rollback restores.
  before: string | null
  // The newest approval or rollback, which a rollback sends back.
  head: string | null
}

// The comparison running in this app, wherever it runs.
export type AcademyLive = {
  key: string
  realm: string
  run: string
  lesson: string
  phase: 'starting' | 'original' | 'lesson' | 'stopping'
  // The pair it is on, from 1.
  pair: number
  pairs: number
  calls: number
  maxCalls: number
  startedAt: number
  maxMs: number
}

export type AcademyBusy = { kind: 'here'; live: AcademyLive } | { kind: 'elsewhere' } | { kind: 'interrupted' } | null

export type AcademyView = {
  key: string
  realm: string
  evidence: AcademyEvidenceRow[]
  lessons: AcademyLesson[]
  // Record files that don't read; they are kept and never used.
  damaged: number
  inUse: AcademyInUse
  space: { used: number; cap: number }
  busy: AcademyBusy
  hasPractice: boolean
  importing: AcademyAction
}

// kind: ready, found but not verified here, none installed, or Ollama isn't running.
export type AcademyModel = { kind: 'unverified'; name: string } | { kind: 'none' } | { kind: 'offline' }

export type AcademyQuest = { id: string; title: string; finished: string | null; imported: string | null }

export type ImportPart = {
  part: string
  label: string
  // present parts are stored unless left out; secret ones always are left out.
  state: 'present' | 'none' | 'unknown' | 'redacted' | 'secret'
  value: string | null
}
export type AcademyPreview = { parts: ImportPart[]; text: string; bytes: number; maxBytes: number }

// Where an export went, by its file name, and how many records it holds.
export type AcademyExport = { file: string; records: number }

// Comparisons read from a results file: how many are new here, and the lesson the last one is about.
export type AcademyImported = { file: string; lesson: string; added: number; already: number }

// What a change answers with: the Academy as it is now, and the id it made or moved.
export type AcademyChange<T> = { view: AcademyView; result: T }

export const LESSON_LIMITS = { all: 2048, name: 512 } as const
const LABELS: Record<LessonField, string> = { trigger: 'When', text: 'Do', counterexample: 'Not when', reviewWhen: 'Look again when' }
const bytesOf = (text: string) => new TextEncoder().encode(text).length
const kb = (bytes: number) => `${(bytes / 1024).toFixed(1).replace(/\.0$/, '')} KB`

// What is wrong with a lesson's fields, by field; the form and main share it.
export const lessonProblems = (fields: LessonFields): Partial<Record<LessonField, string>> => {
  const problems: Partial<Record<LessonField, string>> = {}
  for (const field of LESSON_FIELDS) {
    if (fields[field].trim() === '') problems[field] = `${LABELS[field]} is required.`
    else if (field !== 'text' && bytesOf(fields[field]) > LESSON_LIMITS.name) problems[field] = `Keep this under ${LESSON_LIMITS.name} bytes; it's ${bytesOf(fields[field])} now.`
  }
  const all = LESSON_FIELDS.reduce((sum, field) => sum + bytesOf(fields[field]), 0)
  if (all > LESSON_LIMITS.all) problems.reviewWhen ??= `Keep the lesson under ${kb(LESSON_LIMITS.all)}; it's ${kb(all)} now.`

  return problems
}
