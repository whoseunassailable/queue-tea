import { PROTECTED_EVALUATORS } from '../constants/limits'
import { QUALIFIED_DAYS } from '../constants/qualification'
import type { Experiment, Hash, ModelPin, Receipt } from '../entities/records'

// Why a role isn't qualified. Codes only, as in review.ts.
export type Unknown =
  | 'never-approved'
  | 'rolled-back'
  // The records behind the approval are missing, damaged or not the ones that were approved.
  | 'records-changed'
  // They still read, but the result would no longer be approved; blockers says why.
  | 'on-hold'
  | 'too-old'
  | 'bad-date'
  | 'model-not-checked'
  | 'model-missing'
  | 'model-changed'
  | 'other-family'

type Scope = { version: 2; realm: string; role: string }

// What another part of Queue-tea may read about a role: codes, hashes and
// numbers, never a lesson's text or a task. It is a reading, not an order:
// nothing here says who should do a piece of work, and unknown is the answer
// whenever anything it stands on is missing, changed or out of date.
export type Qualified = Readonly<Scope & {
  state: 'qualified'
  profile: Hash
  model: Readonly<ModelPin>
  // The task families it is qualified for, and no others: ask forFamily.
  families: readonly string[]
  evaluator: Readonly<Experiment['evaluator']>
  receipt: Hash
  approval: Hash
  approved: string
  // The moment it runs out by itself.
  until: string
  gain: number | null
  interval: readonly [number, number] | null
  templates: number
}>
export type NotKnown = Readonly<Scope & { state: 'unknown'; why: Unknown; blockers: readonly string[] }>
export type Qualification = Qualified | NotKnown

const DAY = 86_400_000

export const isProtected = ({ origin, scorer }: Pick<Experiment['evaluator'], 'origin' | 'scorer'>, list = PROTECTED_EVALUATORS): boolean =>
  list.some(one => one.origin === origin && one.scorer === scorer)

export const notKnown = (realm: string, role: string, why: Unknown, blockers: readonly string[] = []): NotKnown =>
  Object.freeze({ version: 2, realm, role, state: 'unknown', why, blockers: Object.freeze([...blockers]) })

// Counted from the run itself: neither a late receipt nor a late approval makes a result newer.
export const runsOutAt = (run: Experiment, receipt: Receipt): number => Math.min(Date.parse(run.created), Date.parse(receipt.created)) + QUALIFIED_DAYS * DAY

// Why the result's age rules it out at this moment, or null when it doesn't. A day's grace covers a clock that is off.
export const ageProblem = (runsOut: number, now: number): 'too-old' | 'bad-date' | null => {
  if (now > runsOut) return 'too-old'

  return runsOut - now > (QUALIFIED_DAYS + 1) * DAY ? 'bad-date' : null
}

// The model on this computer against the one that was compared. installed is null when nothing could say what is here.
export const modelProblem = (pin: ModelPin, installed: readonly ModelPin[] | null): 'model-not-checked' | 'model-missing' | 'model-changed' | null => {
  if (installed === null) return 'model-not-checked'
  const here = installed.find(m => m.name === pin.name)
  if (here === undefined) return 'model-missing'

  return here.digest === pin.digest && here.runtime === pin.runtime && here.quantization === pin.quantization ? null : 'model-changed'
}

// The same answer for one kind of task.
export const forFamily = (said: Qualification, family: string): Qualification =>
  said.state === 'unknown' || said.families.includes(family) ? said : notKnown(said.realm, said.role, 'other-family')
