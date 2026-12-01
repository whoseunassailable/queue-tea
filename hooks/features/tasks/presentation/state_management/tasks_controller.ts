import type { Difficulty, HelperId, ProjectRecord, Task } from '../../../../../types'
import type { Ctx } from '../../../../core/env/env'
import { debug } from '../../../../core/logger/logger'
import type { Ports } from '../../../../core/ports/ports'
import { live } from '../../../../core/session/live'
import { once } from '../../../../core/session/once'
import { closeBand, showBand } from '../../../../core/store/band_queue'
import { isStartingFresh, scheduleFresh, writeHandoff } from '../../../../shared/assistant/presentation/state_management/conversation_controller'
import { suggest } from '../../../../shared/backlog/domain/services/ranking'
import { flush } from '../../../../shared/effort/presentation/state_management/effort_controller'
import { gitRepositoryOf } from '../../../../shared/git/git_providers'
import { currentTask } from '../../../../shared/records/domain/services/queue_rules'
import { isoLocal } from '../../../../shared/time/domain/services/time'
import { applySaved, markUnreadable } from '../../../../shared/records/presentation/state_management/records_controller'
import { isHelperId, isQuestHelperId } from '../../../../shared/records/domain/services/helpers'
import { helperFindings, recommendationsOf } from '../../../../shared/records/domain/services/helper_reports'
import { isQuickRoute, routeHelpers, spawnDecision } from '../../../../shared/records/domain/services/helper_policy'
import { nextRound, realmKeyOf, shotsFolder, TASTE_HELPER, withDecisions } from '../../../../shared/records/domain/services/taste_test'
import type { HelperRunSeen } from '../../../../shared/records/domain/services/helper_usage'
import { criteriaAnswer, helperToRemind, recommendationAnswer } from '../../domain/services/task_rules'
import { criteriaSetsOf } from '../../../../shared/backlog/domain/services/families'
import type { Block } from '../../domain/services/task_rules'
import { markRemindedUseCase, noteHelperUseCase, noteReportUseCase } from '../../domain/usecases/helpers_run'
import { finishTaskUseCase } from '../../domain/usecases/finish_task'
import { leaveCodexUseCase } from '../../domain/usecases/leave_codex'
import { putBackUseCase } from '../../domain/usecases/put_back'
import { saveDocsPathUseCase } from '../../domain/usecases/save_docs_path'
import { setReviewUseCase } from '../../domain/usecases/set_review'
import { setTestProfileUseCase } from '../../domain/usecases/set_test_profile'
import { checkTestPick } from '../../../../shared/records/domain/services/test_profile'
import { startTaskUseCase } from '../../domain/usecases/start_task'
import { switchToTaskUseCase } from '../../domain/usecases/switch_to_task'
import { takeRequestUseCase } from '../../domain/usecases/take_request'
import { tasksDepsOf } from '../../tasks_providers'
import { ASKED, BACK_IN_BACKLOG, BLOCKED, CHECKPOINT_FAILED, CLASSIFY_LINE, CRITERIA_LINES, CRITERIA_REFUSED, CRITERIA_SUMMARY, CODEX_TIME_LOST, DIDNT_RUN, HELPER_CONTEXT, HELPER_LINES, SHOTS_LINE, HELPER_NAMES, PROFILE_LINE, PROFILE_NAMES, PROFILE_TEXT, QUICK_LINE, RECOMMENDATION_LINES, RECOMMENDATIONS_REFUSED, RECOMMENDATIONS_SUMMARY, REMIND, SPAWN_DENIED, SAVING_CHECKPOINT, TASK_LINE, WRONG_BRANCH } from '../constants/tasks_text'
import { clearHold } from './hold'
import { gitModeOf } from '../../../../shared/records/domain/services/git_mode'

const DOCS_LOG = 'docs/task_log.md'

export const taskSection = (record: ProjectRecord | null) => {
  const current = record === null ? null : currentTask(record.tasks, live.ctx)
  if (record === null || current === null) return null
  const sets = criteriaSetsOf(current, record.tasks)

  return {
    id: 'queue-tea:task',
    scope: 'session' as const,
    text: [TASK_LINE(current.title, gitModeOf(record), sets.length > 0), ...(sets.length > 0 ? CRITERIA_LINES(sets) : []), ...helperLines(current)].join('\n'),
  }
}

// The brief's helper lines, routed by the quest's profile. Before one is
// picked, the classify step comes first. A Quick change gets its own route
// and the lines of what still runs (Commit Chai-n); every other profile gets
// the line of each helper that is on, in work order.
const helperLines = (t: Task): string[] => {
  const route = routeHelpers(t)
  const isOn = route.run.length + route.skipped.length > 0
  const lines = HELPER_LINES.filter(([id]) => route.run.includes(id)).map(([, line]) => line)
  const shots = route.run.includes(TASTE_HELPER) && live.ctx !== null ? [SHOTS_LINE(nextRound(t), tasteFolder(live.ctx, t))] : []
  const quick = isQuickRoute(t) ? [QUICK_LINE(route.skipped.map(id => HELPER_NAMES[id]))] : []

  return [
    ...(isOn && t.testProfile === undefined ? [CLASSIFY_LINE] : []),
    ...quick,
    ...lines,
    ...shots,
    ...(t.testProfile === undefined ? [] : [PROFILE_LINE(t.testProfile)]),
    ...RECOMMENDATION_LINES(recommendationsOf(t.helperReports)),
  ]
}

// The folder for the screenshots of Tea-cide's next round on the quest.
const tasteFolder = (ctx: { home: string; file: string }, t: Task): string => shotsFolder(ctx.home, realmKeyOf(ctx.file), t.id, nextRound(t))

// The git check, the branch, then a fresh conversation for the task.
export const startTask = (p: Ports, ctx: Ctx, taskId: string): Promise<'started' | 'held' | 'failed'> =>
  once(`start:${taskId}`, () => startOnce(p, ctx, taskId), 'failed')

const startOnce = async (p: Ports, ctx: Ctx, taskId: string): Promise<'started' | 'held' | 'failed'> => {
  const result = await startTaskUseCase(tasksDepsOf(p, ctx), ctx, taskId)
  if (result.kind === 'unreadable') {
    await markUnreadable(p, ctx)

    return 'failed'
  }
  if (result.kind === 'gone') {
    await clearHold(p, taskId)

    return 'failed'
  }
  if (result.kind === 'blocked') {
    await p.set('notice', result.notice)

    return 'failed'
  }
  if (result.kind === 'held') {
    await p.set('hold', { taskId, text: result.text })

    return 'held'
  }
  if (result.kind === 'refused') {
    await p.set('record', result.record)
    await clearHold(p, taskId)
    await p.set('notice', result.notice)

    return 'failed'
  }

  if (result.notice !== null) await p.set('notice', result.notice)
  if (result.kind === 'branch_failed') {
    await applySaved(p, ctx, result.record)
    await p.set('hold', { taskId, text: result.text })

    return 'held'
  }

  await p.set('record', result.record)
  await p.set('hold', null)
  await p.set('isChoosingNext', false)
  await p.set('openRow', null)
  await p.set('drift', [])
  scheduleFresh(p, ctx, result.task)

  return 'started'
}

// The done question, with what Claude says it checked when it says. A task
// with acceptance criteria needs an answer for each, or it is turned back
// with nothing saved. Then a helper that is on and has not run is reminded
// once; after that Rohan is asked.
export const taskLooksDone = async (p: Ports, checked?: unknown, criteria?: unknown, recommendations?: unknown): Promise<string> => {
  const record = await p.get('record')
  const current = record === null ? null : currentTask(record.tasks, live.ctx)
  const answer = record === null || current === null ? null : criteriaAnswer(current, record.tasks, criteria)
  if (answer?.kind === 'refused') return CRITERIA_REFUSED(answer.lines, answer.given, answer.missing)
  const recs = current === null ? null : recommendationAnswer(current, recommendations)
  if (recs?.kind === 'refused') return RECOMMENDATIONS_REFUSED(recs.recs, recs.given, recs.missing)
  const helper = current === null ? null : helperToRemind(current)
  const own = typeof checked === 'string' ? checked.trim().slice(0, 300) : ''
  const summaries = [...(answer?.kind === 'answered' ? [CRITERIA_SUMMARY(answer.total, answer.unmet)] : []), ...(recs?.kind === 'answered' ? [RECOMMENDATIONS_SUMMARY(recs.verdicts)] : [])]
  let line = [...summaries, own].join(' ').trim()
  if (current !== null && helper !== null) {
    const name = HELPER_NAMES[helper]
    if (!current.helpers.reminded && (await markReminded(p, current.id))) return REMIND(name)
    line = `${line} ${DIDNT_RUN(name)}`.trim()
  }
  await p.set('checked', line === '' ? null : line)
  await p.set('isAskingDone', true)
  await saveReview(p, { at: 'now', checked: line === '' ? null : line }, recs?.kind === 'answered' ? recs.verdicts : [])

  return ASKED
}

// The set_test_profile tool: saves Tea-DD's pick on the current task for the
// brief and the quest pane. Returns what Claude reads; it never throws.
export const setTestProfile = async (p: Ports, input: unknown): Promise<string> => {
  const ctx = live.ctx
  const record = await p.get('record')
  const current = record === null || ctx === null ? null : currentTask(record.tasks, ctx)
  if (ctx === null || current === null) return PROFILE_TEXT.noTask
  const pick = checkTestPick(input)
  if (typeof pick === 'string') return PROFILE_TEXT.problems[pick]
  try {
    const set = await setTestProfileUseCase(tasksDepsOf(p, ctx), ctx, current.id, pick)
    if (set.kind === 'rohans') return PROFILE_TEXT.rohans(set.id)
    if (set.kind !== 'saved') return PROFILE_TEXT[set.kind]
    await applySaved(p, ctx, set.record)
    const saved = set.record.tasks.find(t => t.id === current.id)

    return PROFILE_TEXT.saved(pick.id, saved === undefined ? [] : routeHelpers(saved).skipped.map(id => HELPER_NAMES[id]))
  } catch (err) {
    debug(p, 'saving the test profile failed', err)

    return PROFILE_TEXT.failed
  }
}

// True when the mark is saved; a failed write is logged and Rohan is asked instead.
const markReminded = async (p: Ports, taskId: string): Promise<boolean> => {
  const ctx = live.ctx
  if (ctx === null) return false
  try {
    // An unreadable record comes back as null: nothing was saved.
    return (await applySaved(p, ctx, await markRemindedUseCase(tasksDepsOf(p, ctx), taskId))) !== null
  } catch (err) {
    debug(p, 'saving the helper reminder mark failed', err)

    return false
  }
}

// A helper the Agent tool is about to run, and the task current as it starts;
// null for any other agent or with no task current.
export type HelperCall = { helper: HelperId; taskId: string }

export const helperCallOf = async (p: Ports, agent: unknown): Promise<HelperCall | null> => {
  const id = typeof agent === 'string' && agent.startsWith('queue-tea:') ? agent.slice('queue-tea:'.length) : null
  if (!isHelperId(id) || live.ctx === null) return null
  const record = await p.get('record')
  const current = record === null ? null : currentTask(record.tasks, live.ctx)

  return current === null ? null : { helper: id, taskId: current.id }
}

// Why a helper Claude is about to start is turned away, or null when it runs:
// a run of it is still at work on the quest, Rohan turned it off, the quest
// isn't classified yet, or its profile doesn't need it. A helper Rohan named
// in his last message always runs.
export const helperDenial = async (p: Ports, call: HelperCall): Promise<string | null> => {
  const record = await p.get('record')
  const task = record?.tasks.find(t => t.id === call.taskId)
  if (task === undefined) return null
  const isRunning = [...live.runningHelpers].some(id => live.helperAgents[id]?.helper === call.helper && live.helperAgents[id]?.taskId === call.taskId)
  const decision = spawnDecision(task, call.helper, live.typed, isRunning)
  if (decision === 'run') return null
  p.log(`${call.helper} not started on ${call.taskId}: ${decision}`)

  return SPAWN_DENIED[decision](HELPER_NAMES[call.helper], task.testProfile === undefined ? '' : PROFILE_NAMES[task.testProfile.id])
}

// The helper's prompt with the quest's context after it: its part, the quest,
// its criteria and profile, and what the helpers so far reported.
export const helperPrompt = async (p: Ports, call: HelperCall, prompt: string): Promise<string> => {
  const record = await p.get('record')
  const task = record?.tasks.find(t => t.id === call.taskId)
  if (record === null || task === undefined || !isQuestHelperId(call.helper)) return prompt
  const criteria = criteriaSetsOf(task, record.tasks).flatMap(set => set.lines)
  const taste = call.helper === TASTE_HELPER && live.ctx !== null ? { round: nextRound(task), folder: tasteFolder(live.ctx, task) } : undefined
  const context = HELPER_CONTEXT({ helper: call.helper, title: task.title, description: task.description, criteria, profile: task.testProfile, reports: task.helperReports, taste })

  return `${prompt}\n\n${context}`
}

// A helper's report, from its turn's answer, saved on the quest it ran for.
export const noteHelperReport = async (p: Ports, call: HelperCall, answer: string): Promise<void> => {
  const ctx = live.ctx
  if (ctx === null) return
  try {
    const { report: read, problem } = helperFindings(answer, isoLocal(await p.now(), ctx.offsetMinutes))
    if (problem !== null) debug(p, `${call.helper}'s report had no readable findings`, problem)
    const task = call.helper === TASTE_HELPER ? (await p.get('record'))?.tasks.find(t => t.id === call.taskId) : undefined
    const report = task === undefined ? read : withDecisions({ ...read, round: nextRound(task) }, task.helperReports?.[TASTE_HELPER])
    await applySaved(p, ctx, await noteReportUseCase(tasksDepsOf(p, ctx), call.taskId, call.helper, report))
  } catch (err) {
    debug(p, 'saving the helper report failed', err)
  }
}

// Notes how the run went on the task it started on, once the Agent tool has
// answered: its time and tokens, and, unless it failed, that it ran.
export const noteHelperRun = async (p: Ports, call: HelperCall | null, run: HelperRunSeen): Promise<void> => {
  const ctx = live.ctx
  if (call === null || ctx === null) return
  try {
    await applySaved(p, ctx, await noteHelperUseCase(tasksDepsOf(p, ctx), call.taskId, call.helper, run))
  } catch (err) {
    debug(p, 'noting the helper run failed', err)
  }
}

// What the app reads to show Review. The terminal's question stands either
// way, so a failed write is logged and nothing else changes.
const saveReview = async (p: Ports, review: { at: 'now'; checked: string | null } | null, verdicts: readonly { implemented: boolean; evidence: string }[] = []): Promise<void> => {
  const ctx = live.ctx
  const record = await p.get('record')
  const current = record === null ? null : currentTask(record.tasks, live.ctx)
  if (ctx === null || current === null) return
  try {
    const at = isoLocal(await p.now(), ctx.offsetMinutes)
    const stamped = review === null ? null : { at, checked: review.checked }
    await applySaved(p, ctx, await setReviewUseCase(tasksDepsOf(p, ctx), current.id, stamped, verdicts.map(v => ({ ...v, at }))))
  } catch (err) {
    debug(p, 'saving the review mark failed', err)
  }
}

const sayLogFailed = async (p: Ports, path: string | null) => {
  if (path !== null) await p.set('notice', `Couldn't write the task log at ${path}`)
}

// Finishes the task, asking for the docs log's path the first time.
export const finishTask = (p: Ports, ctx: Ctx, taskId: string, actual: Difficulty): Promise<void> =>
  once(`finish:${taskId}`, () => finishOnce(p, ctx, taskId, actual), undefined)

const finishOnce = async (p: Ports, ctx: Ctx, taskId: string, actual: Difficulty): Promise<void> => {
  const result = await finishTaskUseCase(tasksDepsOf(p, ctx), ctx, taskId, actual)
  if (result.kind === 'unreadable') {
    await markUnreadable(p, ctx)

    return
  }
  if (result.kind === 'skipped') return

  await p.set('record', result.record)
  await p.set('isAskingDone', false)
  await p.set('checked', null)
  if (result.isCodexTimeLost) await p.set('notice', CODEX_TIME_LOST)
  if (result.askPath) {
    await showBand(p, { kind: 'docsPath', taskId, suggested: DOCS_LOG })

    return
  }
  await sayLogFailed(p, result.logFailedAt)
  await p.set('isChoosingNext', true)
}

export const finishDocs = (p: Ports, ctx: Ctx, taskId: string, path: string): Promise<void> =>
  once(`docs:${taskId}`, () => docsOnce(p, ctx, taskId, path), undefined)

const docsOnce = async (p: Ports, ctx: Ctx, taskId: string, path: string): Promise<void> => {
  const band = await p.get('band')
  if (band.kind !== 'docsPath' || band.taskId !== taskId) return
  const result = await saveDocsPathUseCase(tasksDepsOf(p, ctx), ctx, taskId, path)
  if (result.kind === 'unreadable') {
    await markUnreadable(p, ctx)

    return
  }

  await p.set('record', result.record)
  await closeBand(p)
  await sayLogFailed(p, result.logFailedAt)
  await p.set('isChoosingNext', true)
}

export const continueTask = async (p: Ports, ctx: Ctx): Promise<void> => {
  const record = await p.get('record')
  const current = record === null ? null : currentTask(record.tasks, live.ctx)
  if (current === null || isStartingFresh()) return
  // Continuing here takes the task back from Codex, with Codex's time so far.
  if (current.codexSince !== null) {
    const deps = tasksDepsOf(p, ctx)
    if (await leaveCodexUseCase(deps, ctx, current.id)) await p.set('notice', CODEX_TIME_LOST)
    if ((await applySaved(p, ctx, await deps.records.read())) === null) return
  }
  // Continue answers the app's begin too, so the task isn't started twice.
  const pending = record?.requests.find(q => q.kind === 'begin' && q.taskId === current.id)
  if (pending !== undefined) await takeRequestUseCase(tasksDepsOf(p, ctx), pending.id)
  scheduleFresh(p, ctx, current)
}

// Switches to the current task's branch, unless something is uncommitted.
export const switchToTask = async (p: Ports, ctx: Ctx): Promise<'switched' | string> => {
  const record = await p.get('record')
  const current = record === null ? null : currentTask(record.tasks, live.ctx)
  if (current?.branch == null) return 'switched'

  const result = await switchToTaskUseCase(tasksDepsOf(p, ctx), current.branch)
  if (result.kind === 'uncommitted') return result.text
  await p.set('notice', null)

  return 'switched'
}

// Puts the current task back in the backlog with a checkpoint. With `block`,
// it goes back blocked.
export const putBack = (p: Ports, ctx: Ctx, block?: Block): Promise<'queued' | 'none'> =>
  once('put-back', () => putBackOnce(p, ctx, block), 'none')

const putBackOnce = async (p: Ports, ctx: Ctx, block: Block | undefined): Promise<'queued' | 'none'> => {
  const record = await p.get('record')
  const current = record === null ? null : currentTask(record.tasks, live.ctx)
  if (current === null || isStartingFresh()) return 'none'

  await p.set('busy', SAVING_CHECKPOINT)
  let isNoted: boolean
  try {
    // Claude Code has nothing to note for a task Codex was working on.
    isNoted = current.codexSince !== null || (await writeHandoff(p, ctx, current.id)) !== null
  } catch (err) {
    p.log(`the handoff note failed: ${err instanceof Error ? err.message : String(err)}`)
    isNoted = false
  } finally {
    await p.set('busy', null)
  }
  const back = await putBackUseCase(tasksDepsOf(p, ctx), ctx, current.id, block)
  const saved = await applySaved(p, ctx, back.saved)
  if (saved === null) return 'none'

  await p.set('isAskingDone', false)
  await p.set('checked', null)
  await p.set('canContinue', false)
  await p.set('mismatch', null)
  await p.set('isChoosingNext', true)
  await p.set('drift', [])
  if (!isNoted) await p.set('notice', CHECKPOINT_FAILED)
  if (back.isCodexTimeLost) await p.set('notice', CODEX_TIME_LOST)
  p.toast(block === undefined ? BACK_IN_BACKLOG(current.title) : BLOCKED(current.title))

  return 'queued'
}

// What has moved under the current task, for the panel.
export const refreshDrift = async (p: Ports, ctx: Ctx): Promise<void> => {
  const record = await p.get('record')
  const current = record === null ? null : currentTask(record.tasks, live.ctx)
  if (current === null) {
    await p.set('drift', [])

    return
  }
  try {
    await p.set('drift', await gitRepositoryOf(p, ctx).drift(current))
  } catch (err) {
    p.log(`reading the drift failed: ${err instanceof Error ? err.message : String(err)}`)
  }
}

// The current task's lines so far, for the panel: what finishing it would
// measure now. Marked with the task, so another task's count never shows.
export const refreshLines = async (p: Ports, ctx: Ctx): Promise<void> => {
  const record = await p.get('record')
  const current = record === null ? null : currentTask(record.tasks, live.ctx)
  if (current === null || current.startCommit === null) {
    await p.set('lines', null)

    return
  }
  try {
    const diff = await gitRepositoryOf(p, ctx).diffSince(current.startCommit)
    await p.set('lines', { taskId: current.id, added: diff.linesAdded, removed: diff.linesRemoved })
  } catch (err) {
    p.log(`measuring the change failed: ${err instanceof Error ? err.message : String(err)}`)
  }
}

// At a session's start with a current task: offer Continue, and Switch when
// another branch is checked out.
export async function checkResume(p: Ports) {
  const ctx = live.ctx
  const record = await p.get('record')
  const current = record === null ? null : currentTask(record.tasks, live.ctx)
  if (ctx === null || current === null) return

  await p.set('canContinue', true)
  if (current.branch === null) return
  const git = await gitRepositoryOf(p, ctx).state()
  if (git.isRepo && git.branch !== current.branch) {
    await p.set('mismatch', WRONG_BRANCH(git.branch, current.branch))
  }
  await refreshDrift(p, ctx)
  await refreshLines(p, ctx)
}

export async function askDone(p: Ports): Promise<boolean> {
  const record = await p.get('record')
  if (record === null || currentTask(record.tasks, live.ctx) === null) return false
  await p.set('isAskingDone', true)

  return true
}

export async function pressStart(p: Ports, taskId: string) {
  if (live.ctx !== null) await startTask(p, live.ctx, taskId)
}

// Start from the backlog, then show the task where its hold or branch shows.
export async function pressStartFromBacklog(p: Ports, taskId: string) {
  await pressStart(p, taskId)
  await p.set('menuView', 'current')
}

// Starts the task marked ★.
export async function pressStartNext(p: Ports) {
  const record = await p.get('record')
  const next = record === null ? null : suggest(record, await p.get('budget'))
  if (next !== null) await pressStart(p, next.id)
}

// Puts the current task back in Up next, its time so far written first.
export async function pressBackToQueue(p: Ports) {
  if (live.ctx === null) return
  await flush(p)
  await putBack(p, live.ctx)
}

export async function pressCheckAgain(p: Ports) {
  const hold = await p.get('hold')
  if (hold !== null && live.ctx !== null) await startTask(p, live.ctx, hold.taskId)
}

export async function pressContinue(p: Ports) {
  await p.set('canContinue', false)
  if (live.ctx !== null) await continueTask(p, live.ctx)
}

export async function pressSwitch(p: Ports) {
  if (live.ctx === null) return
  try {
    const result = await switchToTask(p, live.ctx)
    if (result === 'switched') await p.set('mismatch', null)
    else await p.set('notice', `${result}: commit or stash first, then Switch.`)
  } catch (err) {
    debug(p, 'switching branches failed', err)
    await p.set('notice', "Couldn't switch branches. Try again.")
  }
}

export async function pressDoneYes(p: Ports) {
  const record = await p.get('record')
  const current = record === null ? null : currentTask(record.tasks, live.ctx)
  await p.set('isAskingDone', false)
  await p.set('checked', null)
  await saveReview(p, null)
  if (current !== null) {
    await showBand(p, { kind: 'difficulty', taskId: current.id, picked: current.difficulty.expected })
  }
}

export async function pressDoneNotYet(p: Ports) {
  await p.set('isAskingDone', false)
  await p.set('checked', null)
  await saveReview(p, null)
}

export async function saveDifficulty(p: Ports) {
  const band = await p.get('band')
  if (band.kind !== 'difficulty' || live.ctx === null) return
  await closeBand(p)
  await finishTask(p, live.ctx, band.taskId, band.picked)
}

export async function saveDocsPath(p: Ports, value: string) {
  const band = await p.get('band')
  if (band.kind !== 'docsPath' || live.ctx === null) return
  await finishDocs(p, live.ctx, band.taskId, value.trim() === '' ? band.suggested : value.trim())
}
