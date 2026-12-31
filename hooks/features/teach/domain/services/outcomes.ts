import type { HelperId, Task } from '../../../../../types'
import { isHelperId } from '../../../../shared/records/domain/services/helpers'
import { OUTCOMES, REASONS, RESULTS } from '../constants/outcomes'

export type Reason = (typeof REASONS)[number]
export type Switch = 'on' | 'off' | 'pause' | 'resume'

// All that is kept of a finished quest: its id, numbers, times and names from
// fixed lists. Nothing a person, Claude or a helper wrote has a place here.
export type Facts = {
  quest: string
  finished: string
  // How its last check ended, of the test runs Queue-tea saw.
  result: (typeof RESULTS)[number]
  passed: number
  failed: number
  helpers: HelperId[]
  helperFailures: number
  // A helper's recommendations that were answered as not carried out.
  leftUndone: number
  isHarder: boolean
  minutes: number
}
export type Outcome = Facts & { state: 'new' | 'sorted' | 'set-aside'; reason: Reason | null }

// One realm's switch and what was kept while it was on.
export type Learning = {
  version: 1
  isOn: boolean
  isPaused: boolean
  // Only quests finished from here on count; null while it is off.
  since: string | null
  sortedOn: string | null
  sortedAt: string | null
  outcomes: Outcome[]
  // Quests whose facts a person deleted, so the next look doesn't bring them back.
  dropped: string[]
}
export type Sorted = { quest: string; finished: string; reason: Reason | null }

const DAY = 86_400_000
const QUEST_ID = /^[A-Za-z0-9-]{1,64}$/
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/
const DIFFICULTIES: readonly unknown[] = ['light', 'medium', 'hard']

export const EMPTY_LEARNING: Learning = Object.freeze({ version: 1, isOn: false, isPaused: false, since: null, sortedOn: null, sortedAt: null, outcomes: [], dropped: [] })

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
const isTime = (v: unknown): v is string => typeof v === 'string' && v.length <= 40 && !Number.isNaN(Date.parse(v))
export const isQuestId = (v: unknown): v is string => typeof v === 'string' && QUEST_ID.test(v)
const listOf = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const valuesOf = (v: unknown): unknown[] => (isObject(v) ? Object.values(v) : [])
const total = (numbers: unknown[]): number => numbers.reduce<number>((sum, n) => sum + (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0), 0)

// The facts of one finished quest, or null when it isn't one. The record is a
// file a person can edit, so each part is read defensively and counts as
// nothing when it doesn't read.
export const outcomeOf = (quest: Task): Facts | null => {
  const task: Record<string, unknown> = quest
  if (task.state !== 'done' || !isQuestId(task.id) || !isTime(task.finished)) return null
  const seen = isObject(task.checkpoint) && isObject(task.checkpoint.seen) ? listOf(task.checkpoint.seen.commands) : []
  const checks = seen.filter((c): c is { isOk: boolean } => isObject(c) && c.isTest === true && typeof c.isOk === 'boolean')
  const last = checks.at(-1)
  const verdicts = valuesOf(task.helperReports).flatMap(r => (isObject(r) ? listOf(r.notes) : [])).map(n => (isObject(n) && isObject(n.verdict) ? n.verdict.implemented : undefined))
  const { expected, actual } = isObject(task.difficulty) ? task.difficulty : {}

  return {
    quest: task.id,
    finished: task.finished,
    result: last === undefined ? 'no-checks' : last.isOk ? 'checks-passed' : 'checks-failed',
    passed: checks.filter(c => c.isOk).length,
    failed: checks.filter(c => !c.isOk).length,
    helpers: isObject(task.helpers) ? [...new Set(listOf(task.helpers.ran).filter(isHelperId))] : [],
    helperFailures: Math.round(total(valuesOf(task.helperUsage).map(u => (isObject(u) ? u.failed : 0)))),
    leftUndone: verdicts.filter(v => v === false).length,
    isHarder: DIFFICULTIES.includes(expected) && DIFFICULTIES.indexOf(actual) > DIFFICULTIES.indexOf(expected),
    minutes: Math.round(total(valuesOf(task.minutesByDay))),
  }
}

export const reasonOf = (facts: Facts): Reason | null => {
  const said: Record<Reason, boolean> = {
    'checks-failed': facts.result === 'checks-failed',
    'helper-failed': facts.helperFailures > 0,
    'left-undone': facts.leftUndone > 0,
    harder: facts.isHarder,
  }

  return REASONS.find(r => said[r]) ?? null
}

const isFresh = (finished: string, now: number) => now - Date.parse(finished) <= OUTCOMES.days * DAY

// Old facts go. The same object when none do, so nothing is written for it.
export const prune = (learning: Learning, now: number): Learning => {
  const outcomes = learning.outcomes.filter(o => isFresh(o.finished, now))

  return outcomes.length === learning.outcomes.length ? learning : { ...learning, outcomes }
}

// Adds what was finished since it was turned on, once for each quest however
// often it is told. A quest finished again takes the place of its first finish.
export const gather = (learning: Learning, tasks: readonly Task[], now: number): Learning => {
  const { since } = learning
  if (!learning.isOn || since === null) return learning
  const found = tasks.flatMap(task => {
    const facts = outcomeOf(task)
    if (facts === null) return []
    const at = Date.parse(facts.finished)

    return at >= Date.parse(since) && at <= now + DAY && isFresh(facts.finished, now) ? [facts] : []
  })
  const kept = new Map(prune(learning, now).outcomes.map(o => [o.quest, o]))
  for (const facts of found) {
    if (learning.dropped.includes(facts.quest) || kept.get(facts.quest)?.finished === facts.finished) continue
    kept.set(facts.quest, { ...facts, state: 'new', reason: null })
  }
  const outcomes = [...kept.values()].sort((a, b) => Date.parse(b.finished) - Date.parse(a.finished) || (a.quest < b.quest ? -1 : 1)).slice(0, OUTCOMES.most)
  const dropped = learning.dropped.filter(id => found.some(f => f.quest === id))
  const isSame = dropped.length === learning.dropped.length && outcomes.length === learning.outcomes.length && outcomes.every((o, i) => o === learning.outcomes[i])

  return isSame ? learning : { ...learning, outcomes, dropped }
}

// What a day's sorting found. It counts only for the facts that were read: a
// quest finished again since then waits for the next day.
export const settle = (learning: Learning, said: readonly Sorted[], day: string, at: string): Learning => {
  if (!learning.isOn || learning.isPaused) return learning

  return {
    ...learning,
    sortedOn: day,
    sortedAt: at,
    outcomes: learning.outcomes.map(o => {
      const one = o.state === 'new' ? said.find(s => s.quest === o.quest && s.finished === o.finished) : undefined

      return one === undefined ? o : { ...o, state: 'sorted', reason: one.reason }
    }),
  }
}

export const setAside = (learning: Learning, quest: string): Learning =>
  learning.outcomes.some(o => o.quest === quest && o.state === 'sorted') ? { ...learning, outcomes: learning.outcomes.map(o => (o.quest === quest ? { ...o, state: 'set-aside' } : o)) } : learning

// Deletes one quest's facts, or everything with null; what was finished before that never comes back.
export const drop = (learning: Learning, quest: string | null, at: string): Learning => {
  if (quest === null) return { ...learning, since: learning.isOn ? at : null, outcomes: [], dropped: [] }
  if (!learning.outcomes.some(o => o.quest === quest)) return learning

  return { ...learning, outcomes: learning.outcomes.filter(o => o.quest !== quest), dropped: learning.isOn ? [...learning.dropped, quest] : learning.dropped }
}

export const turn = (learning: Learning, to: Switch, at: string): Learning => {
  if (to === 'on') return learning.isOn ? learning : { ...learning, isOn: true, isPaused: false, since: at, dropped: [] }
  if (!learning.isOn) return learning
  if (to === 'off') return { ...learning, isOn: false, isPaused: false, since: null, dropped: [] }
  const isPaused = to === 'pause'

  return learning.isPaused === isPaused ? learning : { ...learning, isPaused }
}

const hasOnly = (v: Record<string, unknown>, checks: Record<string, (v: unknown) => boolean>): boolean =>
  Object.keys(v).length === Object.keys(checks).length && Object.entries(checks).every(([key, isRight]) => isRight(v[key]))
const isYesNo = (v: unknown) => typeof v === 'boolean'
const isUnique = (list: unknown[]) => new Set(list).size === list.length

const isOutcome = (v: unknown): v is Outcome =>
  isObject(v) &&
  hasOnly(v, {
    quest: isQuestId, finished: isTime, result: r => RESULTS.includes(r as Facts['result']), passed: isCount, failed: isCount, helpers: h => Array.isArray(h) && h.every(isHelperId), helperFailures: isCount,
    leftUndone: isCount, isHarder: isYesNo, minutes: isCount, state: s => s === 'new' || s === 'sorted' || s === 'set-aside', reason: r => r === null || REASONS.includes(r as Reason),
  } satisfies Record<keyof Outcome, (v: unknown) => boolean>)

// The file as it reads, or null when it doesn't or holds anything it shouldn't.
export const readLearning = (v: unknown): Learning | null => {
  if (!isObject(v)) return null
  const isRight = hasOnly(v, {
    version: n => n === 1, isOn: isYesNo, isPaused: isYesNo, since: s => (v.isOn === true ? isTime(s) : s === null), sortedOn: d => d === null || (typeof d === 'string' && DAY_KEY.test(d)), sortedAt: s => s === null || isTime(s),
    outcomes: o => Array.isArray(o) && o.length <= OUTCOMES.most && o.every(isOutcome) && isUnique(o.map(one => one.quest)), dropped: d => Array.isArray(d) && d.every(isQuestId),
  } satisfies Record<keyof Learning, (v: unknown) => boolean>)

  return isRight ? (v as Learning) : null
}
