import type { Kind } from '../entities/records'

// The schema versions this build reads, per kind. Anything else is refused.
export const SUPPORTED_VERSIONS: Record<Kind, readonly unknown[]> = {
  evidence: [1],
  lesson: [1, 2],
  profile: [1],
  experiment: [1],
  receipt: [1],
  policy: [1],
  scores: [1],
  activation: [1],
}

// Evaluators whose receipts may say qualified, each with the one scorer it was
// checked with. Empty until a protected evaluator exists, so for now no receipt qualifies.
export const PROTECTED_EVALUATORS: readonly { origin: string; scorer: string }[] = []

// Left out of a record's hash, so a transition, a re-import or a new id keeps it.
export const UNHASHED_KEYS: readonly string[] = ['hash', 'id', 'created', 'state']

export const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/
export const HASH_PATTERN = /^sha256:[0-9a-f]{64}$/
export const CREATED_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/
export const LONE_SURROGATE = /[\uD800-\uDFFF]/u

// Sizes in UTF-8 bytes.
export const BYTES = { name: 512, lesson: 2048, reason: 2048, evidence: 32_768, prompt: 32_768 }
// A workflow's steps: how many, and the bytes of each. All of them together keep to a lesson's own size.
export const STEPS = { min: 2, max: 8, bytes: 512 }
export const MAX_DEPTH = 32
export const MAX_LIST = 64
export const MAX_PAIRS = 1_000

// The most any comparison may pin (docs/tea-ch-architecture.md, "Experiment, bounds and decision").
export const BUDGET_CAPS = {
  calls: 200,
  inputBytes: 32_768,
  outputBytes: 32_768,
  outputTokens: 16_384,
  contextTokens: 1_048_576,
  callMs: 300_000,
  totalMs: 14_400_000,
}

// What one Realm's store holds before it refuses new work. The record cap
// bounds the index, which is rewritten whole on each write, and a rebuild.
export const STORAGE = { realmBytes: 268_435_456, realmRecords: 10_000 }
