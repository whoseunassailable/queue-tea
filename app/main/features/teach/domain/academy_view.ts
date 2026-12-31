import type { Activation, Evidence, Experiment, Lesson, Policy, Profile, Receipt, Scores } from '../../../../../hooks/features/teach/domain/entities/records'
import { type Diagnosis, diagnose } from '../../../../../hooks/features/teach/domain/services/diagnosis'
import { reviewComparison } from '../../../../../hooks/features/teach/domain/services/review'
import type { Learning, Outcome } from '../../../../../hooks/features/teach/domain/services/outcomes'
import { forFamily, type Qualification } from '../../../../../hooks/features/teach/domain/services/qualification'
import { taughtText } from '../../../../../hooks/features/teach/domain/services/workflow'
import type { InUse } from '../../../../../hooks/features/teach/domain/usecases/activation'
import type { ComparisonIds } from '../../../../../hooks/features/teach/domain/usecases/review_experiment'
import type { AcademyAction, AcademyBusy, AcademyDetails, AcademyEvidenceRow, AcademyInUse, AcademyLesson, AcademyKept, AcademyLearning, AcademyRun, AcademyStanding, LessonForm, LessonStatus } from '../../../../shared/academy'
import { BLOCKER_WORDS, CAUSE_WORDS, CHECK_WORDS, factsLine, REASON_WORDS, SAYS, UNKNOWN_WORDS, WHY_WORDS } from './academy_words'
import { PRACTICE_ATTEMPT, PRACTICE_SOURCE, PRACTICE_TITLE, ROLE } from './practice'

// One Realm's records as the store holds them, and what is going on around them.
export type AcademyRecords = {
  evidence: Evidence[]
  lessons: Lesson[]
  profiles: Profile[]
  experiments: Experiment[]
  receipts: Receipt[]
  scores: Scores[]
  policies: Policy[]
  history: Activation[]
}
export type AcademyNow = {
  inUse: InUse
  busy: AcademyBusy
  isFull: boolean
  // Why a run was started again, by its id.
  whys: Record<string, string>
  // A quest's title, null when the record no longer has it.
  questTitle: (id: string) => string | null
}

const can = (blocked: string | null): AcademyAction => ({ blocked })
const QUEST = /^quest:(.+)$/
const LESSON_ID = /^lesson-(\d{1,6})-r(\d{1,6})$/

export const lessonId = (number: number, revision: number) => `lesson-${number}-r${revision}`
export const lessonParts = (id: string): { number: number; revision: number } | null => {
  const [, number, revision] = LESSON_ID.exec(id) ?? []

  return number === undefined ? null : { number: Number(number), revision: Number(revision) }
}
export const lessonName = (id: string): string => {
  const parts = lessonParts(id)

  return parts === null ? id : `L-${parts.number}`
}
// A first comparison admits a reviewed lesson, which changes nothing a person sees, so it keeps its version.
export const versionOf = (lesson: Lesson): string => `${lesson.state === 'eligible' ? 'reviewed' : lesson.state}.${lesson.hash}`

export const formOf = (lesson: Lesson): LessonForm => lesson.form ?? 'rule'

// Saving a draft makes its next revision and rejects the one before, since a
// stored lesson never changes. Only the newest is a lesson to the person.
export const currentLessons = (lessons: readonly Lesson[]): Lesson[] => {
  const newest = new Map<string, Lesson>()
  for (const lesson of lessons) {
    const parts = lessonParts(lesson.id)
    const key = parts === null ? lesson.id : String(parts.number)
    const held = newest.get(key)
    if (held === undefined || (lessonParts(held.id)?.revision ?? 0) < (parts?.revision ?? 0)) newest.set(key, lesson)
  }

  return [...newest.values()].sort((a, b) => b.created.localeCompare(a.created) || (lessonParts(b.id)?.number ?? 0) - (lessonParts(a.id)?.number ?? 0))
}

export const isPracticeEvidence = (e: Evidence): boolean => e.source === PRACTICE_SOURCE && e.provenance === 'synthetic'

// An import records what happened, not why, so only the practice example, whose
// answer is known, has a cause. Everything else asks for a check.
export const diagnosisOf = (e: Evidence): Diagnosis => {
  const known = isPracticeEvidence(e)
    ? PRACTICE_ATTEMPT
    : ({ incident: e.source, family: 'unknown', signature: 'unknown', profile: null, severity: 'minor', run: 'unverified', causes: {} } as const)
  const read = diagnose({ ...known, evidence: e.id, provenance: e.provenance })
  if (!read.ok) throw new Error(`diagnosing ${e.id}: ${JSON.stringify(read.error)}`)

  return read.value
}

const draftBlock = (e: Evidence, diagnosis: Diagnosis, lessons: readonly Lesson[], isFull: boolean): string | null => {
  if (diagnosis.route === 'verify' || diagnosis.cause === 'unknown') return SAYS.unknownCause
  if (diagnosis.route === 'repair') return SAYS.setAside
  if (diagnosis.route === 'hold') return SAYS.notALesson(CAUSE_WORDS[diagnosis.cause])
  if (lessons.some(l => l.state === 'draft' && l.sources.includes(e.id))) return SAYS.hasDraft

  return isFull ? SAYS.full : null
}

// What deleting a piece of evidence would touch, and whether a comparison holds it now.
const deletionOf = (records: AcademyRecords, now: AcademyNow, evidence: Evidence): Pick<AcademyEvidenceRow, 'affects' | 'remove'> => {
  const drawn = records.lessons.filter(l => l.sources.includes(evidence.id)).map(l => l.hash)
  const runs = records.experiments.filter(e => partsOf(records, e).lessons.some(l => l !== undefined && drawn.includes(l.hash)))

  return {
    affects: {
      lessons: currentLessons(records.lessons).filter(l => l.sources.includes(evidence.id) && l.state !== 'rejected').map(l => lessonName(l.id)),
      results: runs.filter(e => e.state === 'finished').length,
      isInUse: now.inUse.status === 'active' && now.inUse.profile?.lessons.some(hash => drawn.includes(hash)) === true,
    },
    remove: can(!runs.some(e => isUnderWay(now, e)) ? null : now.busy?.kind === 'interrupted' ? SAYS.cleanupFirst : SAYS.inARun),
  }
}

export const evidenceRows = (records: AcademyRecords, now: AcademyNow): AcademyEvidenceRow[] => {
  const lessons = currentLessons(records.lessons)

  return [...records.evidence]
    .sort((a, b) => b.created.localeCompare(a.created) || (a.id < b.id ? -1 : 1))
    .map(e => {
      const quest = QUEST.exec(e.source)?.[1] ?? null
      const diagnosis = diagnosisOf(e)

      return {
        id: e.id,
        title: isPracticeEvidence(e) ? PRACTICE_TITLE : quest === null ? e.source : (now.questTitle(quest) ?? `Quest ${quest}`),
        source: e.provenance,
        quest,
        added: e.created,
        diagnosis: {
          cause: diagnosis.cause === 'unknown' ? null : CAUSE_WORDS[diagnosis.cause],
          alternatives: diagnosis.cause === 'unknown' ? [] : diagnosis.alternatives.map(c => CAUSE_WORDS[c]),
          checks: (diagnosis.cause === 'unknown' ? diagnosis.verify : diagnosis.alternatives.slice(0, 1)).map(c => CHECK_WORDS[c]),
        },
        lessons: lessons.filter(l => l.sources.includes(e.id)).map(l => l.id),
        draft: can(draftBlock(e, diagnosis, lessons, now.isFull)),
        ...deletionOf(records, now, e),
      }
    })
}

const whereStopped = (receipt: Receipt | undefined): [number, number] => {
  if (receipt === undefined) return [1, 1]
  const { improved, regressed, tied, invalid } = receipt.pairs
  const done = improved + regressed + tied

  return [Math.min(done + 1, done + invalid), done + invalid]
}

const outcomeSays = (run: Experiment, receipt: Receipt | undefined, busy: AcademyBusy): string => {
  if (run.state === 'pinned') return SAYS.never
  if (run.state === 'running') return busy?.kind === 'elsewhere' || (busy?.kind === 'here' && busy.live.run === run.id) ? SAYS.runningNow : SAYS.left
  if (run.state === 'cancelled') return SAYS.stopped(...whereStopped(receipt))
  if (run.state === 'interrupted') return SAYS.interrupted(...whereStopped(receipt))
  if (receipt === undefined) return SAYS.noReceipt
  switch (receipt.outcome) {
    case 'qualified': return SAYS.qualified
    case 'regressed': return receipt.critical === 'regressed' ? SAYS.worseCritical : SAYS.worse(receipt.pairs.regressed)
    case 'unchanged': return SAYS.unchanged
    case 'inconclusive': return run.provenance === 'synthetic' ? SAYS.practice : SAYS.inconclusive
    case 'invalid': return SAYS.invalid
    case 'contaminated': return SAYS.contaminated
  }
}

// A comparison's records by the hashes that tie them together, never by name.
export const partsOf = (records: AcademyRecords, run: Experiment) => {
  const candidate = records.profiles.find(p => p.hash === run.candidate)
  const receipt = records.receipts.find(r => r.experiment === run.id && r.manifest === run.hash)

  return {
    baseline: records.profiles.find(p => p.hash === run.baseline),
    candidate,
    lessons: (candidate?.lessons ?? []).map(hash => records.lessons.find(l => l.hash === hash)),
    policy: records.policies.find(p => p.hash === run.evaluator.policy),
    receipt,
    scores: receipt === undefined ? undefined : records.scores.find(s => s.receipt === receipt.hash && s.experiment === run.id),
  }
}

export const idsOf = (records: AcademyRecords, run: Experiment): ComparisonIds | null => {
  const { baseline, candidate, lessons, policy, receipt, scores } = partsOf(records, run)
  const found = lessons.filter((l): l is Lesson => l !== undefined)
  if (baseline === undefined || candidate === undefined || receipt === undefined || policy === undefined || scores === undefined || found.length !== lessons.length) return null

  return { experiment: run.id, baseline: baseline.id, candidate: candidate.id, lessons: found.map(l => l.id), policy: policy.id, receipt: receipt.id, scores: scores.id }
}

// A real comparison judged again from its rows, in words. Null for a practice
// run, and for one whose records no longer check out together.
const judgedAgain = (records: AcademyRecords, run: Experiment): { says: string; details: AcademyDetails } | null => {
  const { baseline, candidate, lessons, policy, receipt, scores } = partsOf(records, run)
  if (run.provenance === 'synthetic' || run.state !== 'finished' || policy === undefined || scores === undefined) return null
  const read = reviewComparison(run.realm, { experiment: run, policy, baseline, candidate, lessons, receipt, scores })
  if (!read.ok || read.value.verdict === null || read.value.costs === null) return null
  const { verdict, families, costs, blockers } = read.value
  const passes = (family: string) => {
    const rows = scores.rows.filter(r => r.family === family)
    const scored = rows.filter(r => r.baseline.pass !== null && r.candidate.pass !== null)

    return { of: scored.length, before: scored.filter(r => r.baseline.pass).length, after: scored.filter(r => r.candidate.pass).length, noScore: rows.length - scored.length }
  }

  return {
    says: verdict.reason !== null ? WHY_WORDS[verdict.reason](verdict.templates, policy.minTemplates) : verdict.outcome === 'unchanged' ? SAYS.unchanged : SAYS.goodNumbers,
    details: {
      families: families.map(f => ({ name: f.family, isTarget: f.isTarget, ...passes(f.family) })).sort((a, b) => Number(b.isTarget) - Number(a.isTarget) || (a.name < b.name ? -1 : 1)),
      gain: verdict.gain,
      interval: verdict.interval,
      kinds: verdict.templates,
      kindsNeeded: policy.minTemplates,
      costs: { before: { ms: costs.baseline.ms, tokens: costs.baseline.outputTokens }, after: { ms: costs.candidate.ms, tokens: costs.candidate.outputTokens } },
      blockers: blockers.map(b => BLOCKER_WORDS[b]),
    },
  }
}

const approveBlock = (records: AcademyRecords, now: AcademyNow, run: Experiment, says: string): string | null => {
  if (run.provenance === 'synthetic') return SAYS.practiceResult
  const { receipt, baseline, lessons } = partsOf(records, run)
  if (receipt?.outcome !== 'qualified') return says
  if (run.role !== ROLE) return SAYS.otherRole(run.role)
  if (idsOf(records, run) === null) return SAYS.receiptAside
  if (lessons.some(l => l?.sources.some(id => !records.evidence.some(e => e.id === id)))) return SAYS.evidenceGone
  const current = records.history.at(-1)?.to ?? null
  const isCurrent = current === null ? baseline?.lessons.length === 0 : current === run.baseline

  return isCurrent ? null : SAYS.profileMoved
}

const runRow = (records: AcademyRecords, now: AcademyNow, run: Experiment): AcademyRun => {
  const { baseline, candidate, receipt, scores } = partsOf(records, run)
  const judged = judgedAgain(records, run)
  const says = receipt?.outcome === 'qualified' ? SAYS.qualified : (judged?.says ?? outcomeSays(run, receipt, now.busy))

  return {
    id: run.id,
    state: run.state,
    isPractice: run.provenance === 'synthetic',
    compares: baseline !== undefined && candidate !== undefined && baseline.retrieval !== candidate.retrieval ? 'picking' : 'lesson',
    started: run.created,
    why: now.whys[run.id] ?? null,
    outcome: receipt?.outcome ?? null,
    says,
    pairs: receipt?.pairs ?? null,
    critical: receipt?.critical ?? null,
    model: baseline?.model.name ?? null,
    evaluator: run.evaluator.origin,
    baseline: run.baseline,
    candidate: run.candidate,
    approve: can(approveBlock(records, now, run, says)),
    seen: receipt === undefined || scores === undefined ? null : { receipt: receipt.hash, scores: scores.hash, head: now.inUse.head },
    details: judged?.details ?? null,
  }
}

const busyBlock = (busy: AcademyBusy): string | null => {
  if (busy === null) return null
  if (busy.kind === 'here') return SAYS.running(busy.live.realm)

  return busy.kind === 'elsewhere' ? SAYS.elsewhere : SAYS.cleanupFirst
}

// A lesson stands on its evidence, so one whose evidence was deleted, or no longer reads, can't be used or drafted from.
const isGone = (records: AcademyRecords, lesson: Lesson) => lesson.sources.some(id => !records.evidence.some(e => e.id === id))

const statusOf = (records: AcademyRecords, now: AcademyNow, lesson: Lesson): LessonStatus => {
  if (lesson.state === 'draft' || lesson.state === 'rejected' || lesson.state === 'superseded') return lesson.state
  const isUsed = now.inUse.status !== 'original' && now.inUse.profile?.lessons.includes(lesson.hash) === true
  if (isGone(records, lesson) || (isUsed && now.inUse.status === 'on-hold')) return 'on-hold'

  return isUsed ? 'in-use' : 'reviewed'
}

// One that is starting is still pinned on disk, and locks its lesson all the same.
const isUnderWay = (now: AcademyNow, e: Experiment): boolean =>
  e.state === 'running' || (now.busy?.kind === 'here' && now.busy.live.run === e.id && now.busy.live.key === e.realm)

const RETIRED: readonly LessonStatus[] = ['rejected', 'superseded']

const lessonActions = (records: AcademyRecords, now: AcademyNow, lesson: Lesson, status: LessonStatus): AcademyLesson['can'] => {
  const isRetired = RETIRED.includes(status)
  const isRunning = records.experiments.some(e => isUnderWay(now, e) && partsOf(records, e).lessons.some(l => l?.id === lesson.id))
  const hasDraft = currentLessons(records.lessons).some(l => l.state === 'draft' && l.sources.some(id => lesson.sources.includes(id)))
  const runs = (): string | null => {
    if (status === 'draft') return SAYS.reviewFirst
    if (status === 'on-hold') return SAYS.sourceGone
    if (isRetired) return SAYS.retired
    if (status === 'in-use') return SAYS.alreadyInUse
    if (lesson.provenance !== 'synthetic') return SAYS.noEvaluator

    return busyBlock(now.busy) ?? (now.isFull ? SAYS.full : null)
  }

  return {
    edit: can(status === 'draft' ? (now.isFull ? SAYS.full : null) : SAYS.notDraft),
    review: can(status !== 'draft' ? SAYS.notDraft : isGone(records, lesson) ? SAYS.sourceGone : null),
    reject: can(isRetired ? SAYS.retired : isRunning ? SAYS.locked : now.inUse.status !== 'original' && now.inUse.profile?.lessons.includes(lesson.hash) ? SAYS.inUseReject : null),
    redraft: can(status === 'draft' ? SAYS.draftsOnly : isRetired ? SAYS.retired : isGone(records, lesson) ? SAYS.sourceGone : hasDraft ? SAYS.hasRedraft : now.isFull ? SAYS.full : null),
    run: can(runs()),
  }
}

export const lessonRows = (records: AcademyRecords, now: AcademyNow): AcademyLesson[] =>
  currentLessons(records.lessons).map(lesson => {
    const status = statusOf(records, now, lesson)
    const runs = records.experiments
      .filter(e => e.role === lesson.role && partsOf(records, e).candidate?.lessons.at(-1) === lesson.hash)
      .sort((a, b) => b.created.localeCompare(a.created) || b.id.localeCompare(a.id, 'en', { numeric: true }))

    return {
      id: lesson.id,
      name: lessonName(lesson.id),
      version: versionOf(lesson),
      status,
      source: lesson.provenance,
      role: lesson.role,
      trigger: lesson.trigger,
      form: formOf(lesson),
      text: lesson.text,
      given: taughtText(lesson),
      counterexample: lesson.counterexample,
      reviewWhen: lesson.reviewWhen,
      sources: [...lesson.sources],
      created: lesson.created,
      runs: runs.map(run => runRow(records, now, run)),
      can: lessonActions(records, now, lesson, status),
    }
  })

export const inUseRow = (records: AcademyRecords, inUse: InUse): AcademyInUse => {
  const last = inUse.profile?.lessons.at(-1)
  const lesson = inUse.status === 'original' ? undefined : records.lessons.find(l => l.hash === last)

  return {
    status: inUse.status,
    role: ROLE,
    lesson: lesson === undefined ? null : lessonName(lesson.id),
    since: inUse.status === 'original' ? null : inUse.since,
    profile: inUse.profile?.hash ?? null,
    before: inUse.before,
    head: inUse.head,
  }
}

// What is kept of finished quests. One that was imported as evidence is no longer waiting for a look.
export const learningView = (learning: Learning, isDamaged: boolean, titleOf: (quest: string) => string | null, isImported: (quest: string) => boolean): AcademyLearning => {
  const row = (o: Outcome): AcademyKept => ({ quest: o.quest, title: titleOf(o.quest), finished: o.finished, says: factsLine(o) })

  return {
    isOn: learning.isOn,
    isPaused: learning.isPaused,
    isDamaged,
    sortedAt: learning.sortedAt,
    kept: learning.outcomes.map(row),
    review: learning.outcomes.flatMap(o => (o.state === 'sorted' && o.reason !== null && !isImported(o.quest) ? [{ ...row(o), reason: REASON_WORDS[o.reason] }] : [])),
    fine: learning.outcomes.filter(o => o.state === 'sorted' && o.reason === null).length,
    waiting: learning.outcomes.filter(o => o.state === 'new').length,
  }
}

// Every helper that has something to say, and the families its real comparisons were for.
export const rolesOf = (records: AcademyRecords): Map<string, string[]> => {
  const roles = new Map<string, Set<string>>([[ROLE, new Set()]])
  for (const run of records.experiments.filter(e => e.provenance !== 'synthetic' && e.state === 'finished')) {
    const own = roles.get(run.role) ?? new Set()
    for (const family of partsOf(records, run).policy?.target ?? []) own.add(family)
    roles.set(run.role, own)
  }

  return new Map([...roles].map(([role, families]) => [role, [...families].sort()]))
}

const standingSays = (said: Qualification): string => {
  if (said.state === 'qualified') return SAYS.standing
  if (said.why !== 'on-hold' || said.blockers.length === 0) return said.why === 'on-hold' ? `${UNKNOWN_WORDS['on-hold']}.` : UNKNOWN_WORDS[said.why]

  return `${UNKNOWN_WORDS['on-hold']}: ${said.blockers.map(blockerWord).join('; ')}.`
}

export const standingRows = (role: string, families: readonly string[], said: Qualification): AcademyStanding[] =>
  (families.length === 0 ? [null] : families).map(family => {
    const own = family === null ? said : forFamily(said, family)

    return { role, family, isQualified: own.state === 'qualified', says: standingSays(own), receipt: own.state === 'qualified' ? own.receipt : null, until: own.state === 'qualified' ? own.until : null }
  })

const blockerWord = (code: string): string => (code === 'evidence-missing' ? 'evidence behind it was deleted' : ((BLOCKER_WORDS as Record<string, string>)[code] ?? code))

// A review's blocker as words, for a result the screen thought could be approved.
export const blockerSays = (codes: readonly string[]): string =>
  codes.includes('evidence-missing') ? SAYS.evidenceGone : `This result can't be approved yet: ${codes.map(c => (BLOCKER_WORDS as Record<string, string>)[c] ?? c).join('; ')}.`
