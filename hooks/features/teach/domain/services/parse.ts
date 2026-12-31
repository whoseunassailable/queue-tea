import { isProjectKey } from '../../../../shared/records/domain/services/realm_key'
import {
  BUDGET_CAPS,
  BYTES,
  CREATED_PATTERN,
  HASH_PATTERN,
  ID_PATTERN,
  MAX_LIST,
  MAX_PAIRS,
  SUPPORTED_VERSIONS,
} from '../constants/limits'
import { RETRIEVAL_MODES } from '../constants/retrieval'
import {
  EXPERIMENT_STATES,
  type Envelope,
  type Kind,
  LESSON_STATES,
  OUTCOMES,
  PROVENANCES,
  type RecordOf,
  type Unsealed,
} from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import { METHOD } from '../constants/qualification'
import { activationId } from './activation'
import { recordHash } from './canonical'
import { utf8 } from './sha256'
import { areSteps } from './workflow'

type Check = (v: unknown) => boolean
type Spec = { [key: string]: Check | Spec }

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const any: Check = () => true
const text =
  (maxBytes: number): Check =>
  v =>
    typeof v === 'string' && v.trim() !== '' && utf8(v).length <= maxBytes
const maybe =
  (check: Check): Check =>
  v =>
    v === null || check(v)
const oneOf =
  (...values: readonly unknown[]): Check =>
  v =>
    values.includes(v)
const like =
  (pattern: RegExp): Check =>
  v =>
    typeof v === 'string' && pattern.test(v)
const whole =
  (min: number, max: number): Check =>
  v =>
    typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
const list =
  (check: Check, min: number): Check =>
  v =>
    Array.isArray(v) && v.length >= min && v.length <= MAX_LIST && v.every(check)

const name = text(BYTES.name)
const id = like(ID_PATTERN)
const hash = like(HASH_PATTERN)
const pairs = whole(0, MAX_PAIRS)
const flag = oneOf(true, false)
const share: Check = v => typeof v === 'number' && v >= 0 && v <= 1
const count = whole(0, Number.MAX_SAFE_INTEGER)
const side: Spec = { pass: maybe(flag), ms: maybe(count), outputTokens: maybe(count) }
const ROW: Spec = { task: id, family: id, template: id, critical: flag, baseline: side, candidate: side }
const APPROVED: Spec = {
  ids: { experiment: id, policy: id, baseline: id, candidate: id, lessons: list(id, 1), receipt: id, scores: id },
  manifest: hash,
  policy: hash,
  receipt: hash,
  scores: hash,
}

// Sorted with no repeats, so one set of names has one spelling and one hash.
const sorted: Check = v => Array.isArray(v) && v.every((x, i) => i === 0 || v[i - 1] < x)
const rows: Check = v =>
  Array.isArray(v) &&
  v.length >= 1 &&
  v.length <= MAX_PAIRS &&
  v.every(r => isObject(r) && badField(r, ROW) === null) &&
  new Set(v.map(r => r.task)).size === v.length

// version, kind and realm are checked first, each with its own error.
const ENVELOPE: Spec = {
  version: any,
  kind: any,
  realm: any,
  id,
  provenance: oneOf(...PROVENANCES),
  created: like(CREATED_PATTERN),
  hash,
}

const FIELDS: Record<Kind, Spec> = {
  evidence: { source: name, text: text(BYTES.evidence) },
  lesson: {
    state: oneOf(...LESSON_STATES),
    role: name,
    trigger: name,
    text: text(BYTES.lesson),
    counterexample: name,
    reviewWhen: name,
    sources: list(id, 1),
  },
  profile: {
    role: name,
    model: { name, digest: maybe(name), runtime: maybe(name), quantization: maybe(name) },
    prompt: text(BYTES.prompt),
    lessons: list(hash, 0),
    tools: oneOf('none'),
    retrieval: oneOf(...RETRIEVAL_MODES),
  },
  experiment: {
    state: oneOf(...EXPERIMENT_STATES),
    role: name,
    baseline: hash,
    candidate: hash,
    evaluator: { origin: name, scorer: name, suite: name, split: name, policy: maybe(hash) },
    seed: maybe(name),
    order: oneOf('alternating'),
    budget: Object.fromEntries(Object.entries(BUDGET_CAPS).map(([key, cap]) => [key, whole(1, cap)])),
  },
  receipt: {
    experiment: id,
    manifest: hash,
    outcome: oneOf(...OUTCOMES),
    reason: maybe(text(BYTES.reason)),
    pairs: { improved: pairs, regressed: pairs, tied: pairs, invalid: pairs },
    critical: oneOf('held', 'regressed', 'unknown'),
  },
  policy: {
    method: oneOf(METHOD),
    target: v => list(id, 1)(v) && sorted(v),
    minTemplates: whole(2, MAX_PAIRS),
    minGain: share,
    maxFamilyLoss: share,
    maxInvalid: share,
    seed: whole(0, 0xffff_ffff),
  },
  scores: { experiment: id, manifest: hash, receipt: hash, contaminated: flag, rows },
  activation: {
    action: oneOf('approve', 'rollback'),
    role: name,
    seq: whole(1, 99_999_999),
    previous: maybe(hash),
    from: hash,
    to: hash,
    undoes: maybe(hash),
    approved: maybe(v => isObject(v) && badField(v, APPROVED) === null),
  },
}

// The fields a record of this version has. A version 2 lesson is a workflow.
const fieldsOf = (kind: Kind, version: unknown): Spec =>
  kind === 'lesson' && version === 2 ? { form: oneOf('steps'), ...FIELDS.lesson, text: v => text(BYTES.lesson)(v) && areSteps(v as string) } : FIELDS[kind]

// The first missing, malformed or unexpected field, as a dotted path.
const badField = (value: Record<string, unknown>, spec: Spec, prefix = ''): string | null => {
  for (const [key, check] of Object.entries(spec)) {
    const v = value[key]
    if (!Object.hasOwn(value, key)) return prefix + key
    if (typeof check === 'function' ? !check(v) : !isObject(v)) return prefix + key
    if (typeof check !== 'function' && isObject(v)) {
      const inner = badField(v, check, `${prefix}${key}.`)
      if (inner !== null) return inner
    }
  }
  const extra = Object.keys(value).find(key => !Object.hasOwn(spec, key))

  return extra === undefined ? null : prefix + extra
}

// An approval says what was approved, a rollback what it takes back, and only a person makes either.
const badActivation = (r: RecordOf<'activation'>): string | null => {
  const isApproval = r.action === 'approve'
  if (r.provenance !== 'user-reported') return 'provenance'
  if ((r.approved !== null) !== isApproval) return 'approved'
  if ((r.undoes === null) !== isApproval) return 'undoes'
  if (r.from === r.to) return 'to'
  if ((r.previous === null) !== (r.seq === 1)) return 'previous'

  return r.id === activationId(r.role, r.seq) ? null : 'id'
}

// Rules across fields: a synthetic result never qualifies, a failed one says why.
const badCombination = (r: Record<string, unknown>): string | null => {
  if (r.kind === 'experiment' && r.baseline === r.candidate) return 'candidate'
  if (r.kind === 'activation') return badActivation(r as RecordOf<'activation'>)
  if (r.kind !== 'receipt') return null
  if (r.outcome === 'qualified' && r.provenance === 'synthetic') return 'outcome'
  if (r.outcome === 'qualified' && r.critical !== 'held') return 'critical'
  if (['invalid', 'contaminated', 'inconclusive'].includes(String(r.outcome)) && r.reason === null) return 'reason'

  return null
}

// Reads an untrusted record of the given kind for the given Realm. Never throws.
export const parseRecord = <K extends Kind>(input: unknown, realm: string, kind: K): Result<RecordOf<K>> => {
  if (!isObject(input)) return fail({ code: 'invalid_field', field: '$' })
  if (input.kind !== kind) return fail({ code: 'invalid_field', field: 'kind' })
  if (!SUPPORTED_VERSIONS[kind].includes(input.version)) return fail({ code: 'unknown_version', kind, found: input.version })
  const found = input.realm
  if (found === undefined || found === null || (typeof found === 'string' && found.trim() === '')) {
    return fail({ code: 'missing_realm' })
  }
  if (!isProjectKey(found)) return fail({ code: 'invalid_field', field: 'realm' })
  if (found !== realm) return fail({ code: 'wrong_realm', found })
  const field = badField(input, { ...ENVELOPE, ...fieldsOf(kind, input.version) }) ?? badCombination(input)
  if (field !== null) return fail({ code: 'invalid_field', field })
  const sum = recordHash(input)
  if (!sum.ok) return sum
  if (sum.value !== input.hash) return fail({ code: 'hash_mismatch', found: input.hash })

  return { ok: true, value: input as RecordOf<K> }
}

// Adds a record's hash, then reads it back like any other record.
export const seal = <K extends Kind>(fields: Unsealed<K>): Result<RecordOf<K>> => {
  const { realm, kind } = fields as unknown as Envelope<K>
  const sum = recordHash(fields)

  return sum.ok ? parseRecord({ ...fields, hash: sum.value }, realm, kind) : sum
}
