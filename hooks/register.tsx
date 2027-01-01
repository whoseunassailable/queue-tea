import { beat, endBeat } from './app/session/session_beat'
import { beginActivity, finishNotifiedActivity } from './shared/activity/presentation/state_management/activity_controller'
import { afterClear, afterEachTurn, checkTyped, runErrand, saveBeforeClear, startSession } from './app/session/session_rhythm'
import { errandState } from './features/errands/presentation/state_management/errands_controller'
import { commitGuardState, guardText, proposeCommit } from './features/commit_guard/presentation/state_management/commit_guard_controller'
import { GUARD_TEXT, PROPOSE_TOOL } from './features/commit_guard/presentation/constants/commit_guard_text'
import { gitRepositoryOf } from './shared/git/git_providers'
import { effortState, flush } from './shared/effort/presentation/state_management/effort_controller'
import { onViewChange, portsOf } from './core/ports/claude_ports'
import type { Register } from 'claude-code'

import { DONE_ASKED, DONE_NONE, ERRAND_RUNNING, MENU_OPENED, PROFILE_TEXT, PROFILE_TOOL, STEEP_PICK, STEEP_USAGE } from './features/tasks/presentation/constants/tasks_text'
import { toggleMenu } from './app/menu/menu_controller'
import { askDone, helperCallOf, helperDenial, helperPrompt, noteHelperReport, noteHelperRun, setTestProfile, taskLooksDone, taskSection } from './features/tasks/presentation/state_management/tasks_controller'
import { isQuestHelperId } from './shared/records/domain/services/helpers'
import { helperRunOf } from './shared/records/domain/services/helper_usage'
import { fileFromCommand } from './features/tasks/presentation/state_management/filing_controller'
import { runFeature } from './features/tasks/presentation/state_management/queue_controller'
import { MENU, menuClosed, openMenu } from './core/store/menu'
import { commandRun } from './shared/checkpoints/domain/services/checkpoints'
import { ERRANDS, isErrandTurn } from './features/errands/domain/services/errands'
import { shouldCheck } from './features/message_check/domain/services/check_prompt'
import { isCommitOrPush } from './features/commit_guard/domain/services/commit_guard'
import { live } from './core/session/live'
import { debug } from './core/logger/logger'
import { getView } from './core/store/view_store'
import { refreshStatus } from './features/tea_cup/presentation/state_management/tea_cup_controller'
import { readOptions } from './core/session/options'
import { renderBand } from './app/band/band_host'
import { renderMenu } from './app/menu/menu_frame'
import { isoLocal } from './shared/time/domain/services/time'
import { readAllowance } from './features/conversation/domain/services/allowance'

const HELD_TEXT = 'Queue-tea: held for the band above the prompt'

export const register: Register = (on, options) => {
  live.opts = readOptions(options as Record<string, unknown>)
  onViewChange(refreshStatus)

  on('session.start', async ($, e, next) => {
    await startSession($)

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    effortState.tracker?.activity(await $.clock.now())
    // The engine stamps the origin, so typed text can't pass for a notification.
    if (e.origin.kind === 'task-notification') await finishNotifiedActivity(portsOf($), e.text)
    if (e.origin.kind === 'composer') live.typed = e.text
    if (!shouldCheck(e)) return next(e)

    return (await checkTyped($, e.text)) === 'pass' ? next(e) : { drop: HELD_TEXT }
  })

  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    const section = taskSection(await getView($, 'record'))

    return section === null ? composed : { sections: [...composed.sections, section] }
  })

  on('tool.call', { tool: 'mcp__queue-tea__task_looks_done' }, async ($, e) => {
    if (errandState.errand?.isRunning === true) {
      return { result: ERRAND_RUNNING }
    }

    // A registered tool's result is what the model reads: a string, not a record.
    return { result: await taskLooksDone(portsOf($), e.checked, e.criteria, (e as { recommendations?: unknown }).recommendations) }
  })

  on('tool.call', { tool: `mcp__queue-tea__${PROPOSE_TOOL.name}` }, async ($, e) => ({ result: await proposeCommit(portsOf($), e) }))

  on('tool.call', { tool: `mcp__queue-tea__${PROFILE_TOOL.name}` }, async ($, e) =>
    ({ result: errandState.errand?.isRunning === true ? PROFILE_TEXT.errand : await setTestProfile(portsOf($), e) }))

  // Each helper Claude runs, noted on the task once the Agent tool answers:
  // how long it took, its tokens where the answer gives them, and whether it
  // ran or failed. A /brew or /tea errand is outside the task.
  // A helper the quest doesn't need is turned away before it starts, and
  // isn't counted as a run.
  on('tool.call', { tool: 'Agent' }, async ($, e, next) => {
    const call = errandState.errand?.isRunning === true ? null : await helperCallOf(portsOf($), (e as { subagent_type?: unknown }).subagent_type)
    if (call === null) return next(e)
    const denial = await helperDenial(portsOf($), call)
    if (denial !== null) return { deny: denial }
    const started = await $.clock.now()
    try {
      const result = await next(e)
      await noteHelperRun(portsOf($), call, helperRunOf(result, (await $.clock.now()) - started))

      return result
    } catch (err) {
      await noteHelperRun(portsOf($), call, helperRunOf({ isError: true }, (await $.clock.now()) - started))
      throw err
    }
  }).catch(async ($, e, next) => {
    // A failed check must not turn a helper away: it runs as if the quest needed it.
    // Once the helper ran, next replays its answer, or its failure.
    debug(portsOf($), 'the Agent tool hook for a quest helper failed', next.error)

    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    effortState.tracker?.activity(await $.clock.now())
    effortState.tracker?.toolCall(String(e.tool), e as unknown as Record<string, unknown>)

    const finish = errandState.errand?.isRunning === true && e.tool !== 'GetTask' ? null : await beginActivity(portsOf($), String(e.tool), e as unknown as Record<string, unknown>)
    try {
      const result = await next(e)
      await finish?.(result)

      return result
    } catch (err) {
      await finish?.({ isError: true })
      throw err
    }
  })

  // Each shell command Claude ran, and whether it passed, for the checkpoint.
  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const result = await next(e)
    if (result.deny === undefined && effortState.tracker !== null && live.ctx !== null) {
      const out = result.result as { stdout?: string; stderr?: string; interrupted?: boolean; backgroundTaskId?: string; exitCode?: number; exit_code?: number } | string | undefined
      const text = typeof out === 'string' ? out : `${out?.stdout ?? ''}\n${out?.stderr ?? ''}`
      const isOk = result.isError !== true && !(typeof out === 'object' && (out?.interrupted === true || (out?.exitCode ?? out?.exit_code ?? 0) !== 0))
      // A background launch is not a completed check.
      if (!(typeof out === 'object' && out?.backgroundTaskId !== undefined)) {
        effortState.tracker.command(commandRun(e.command, isOk, text, isoLocal(await $.clock.now(), live.ctx.offsetMinutes)))
      }
    }

    return result
  })

  // A quest helper starts with the quest's context in its prompt, and is
  // remembered by its agent id so its report lands on the quest.
  on('agent.spawn', async ($, e, next) => {
    const call = errandState.errand?.isRunning === true ? null : await helperCallOf(portsOf($), e.subagentType)
    if (call === null || !isQuestHelperId(call.helper)) return next(e)
    const started = await next({ ...e, prompt: await helperPrompt(portsOf($), call, e.prompt) })
    if (started.agentId !== undefined) {
      live.helperAgents[started.agentId] = call
      live.runningHelpers.add(started.agentId)
    }

    return started
  }).catch(async ($, e, next) => {
    // A failed context read must not stop the helper: it starts with Claude's prompt as given.
    debug(portsOf($), 'adding the quest context to a helper failed', next.error)

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    const allowance = readAllowance(e.rateLimits)
    if (allowance !== null) await portsOf($).set('allowance', allowance)

    return next(e)
  })

  // The commit a turn starts on, to name any commit that appears during it,
  // and whether the turn is an errand's.
  on('turn.start', async ($, e, next) => {
    if (isErrandTurn(e, errandState.errand)) errandState.errand = { ...errandState.errand!, isRunning: true }
    // A helper resumed by a message is at work again.
    if (e.agentId !== undefined && live.helperAgents[e.agentId] !== undefined) live.runningHelpers.add(e.agentId)
    if (e.agentId === undefined) {
      live.isTurnRunning = true
      // At once, so the app's dragon steams for a short turn too.
      await beat(portsOf($))
    }
    if (e.agentId === undefined && live.ctx !== null) {
      try {
        commitGuardState.turnHead = await gitRepositoryOf(portsOf($), live.ctx).head()
      } catch (err) {
        debug(portsOf($), 'reading the commit at the turn start failed', err)
        commitGuardState.turnHead = null
      }
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    // A subagent's end is not the main conversation's turn. A quest helper's
    // answer is its report, whether it ran in the background or not.
    if (e.agentId !== undefined) {
      const call = live.helperAgents[e.agentId]
      // An aborted run ends here too, so a stopped helper never blocks the next.
      live.runningHelpers.delete(e.agentId)
      if (call !== undefined && e.reason === 'answer') await noteHelperReport(portsOf($), call, e.answer)

      return next(e)
    }
    await afterEachTurn($)

    return next(e)
  })

  on('session.end', async ($, e, next) => {
    await flush(portsOf($))
    await endBeat(portsOf($))

    return next(e)
  })

  // A /clear goes on under a new session id with the view's values started
  // over and no session.start, so the record is read again here.
  on('classic.SessionStart', async ($, e, next) => {
    if (e.source === 'clear') await afterClear(portsOf($))

    return next(e)
  })

  // A /clear Rohan types during a task saves a checkpoint first.
  on('command.run', { command: 'clear' }, async ($, e, next) => {
    if (e.origin.kind === 'composer') {
      try {
        await saveBeforeClear(portsOf($))
      } catch (err) {
        debug(portsOf($), 'the checkpoint before the clear failed', err)
      }
    }

    return next(e)
  })

  on('command.run', { command: 'queue-tea' }, async $ => {
    await openMenu(portsOf($))

    return { text: MENU_OPENED }
  })

  on('command.run', { command: 'done' }, async $ => {
    const isAsked = await askDone(portsOf($))
    await openMenu(portsOf($), 'current')

    return { text: isAsked ? DONE_ASKED : DONE_NONE }
  })

  on('command.run', { command: 'queue-tea-done' }, async $ => {
    const isAsked = await askDone(portsOf($))
    await openMenu(portsOf($), 'current')

    return { text: isAsked ? DONE_ASKED : DONE_NONE }
  })

  on('command.run', { command: 'steep' }, async ($, e) => {
    const text = (e.args ?? '').trim()
    if (text === '') return { text: STEEP_USAGE('steep') }
    await fileFromCommand(portsOf($), text)

    return { text: STEEP_PICK }
  })

  on('command.run', { command: 'queue-tea-steep' }, async ($, e) => {
    const text = (e.args ?? '').trim()
    if (text === '') return { text: STEEP_USAGE('queue-tea-steep') }
    await fileFromCommand(portsOf($), text)

    return { text: STEEP_PICK }
  })

  for (const command of ['feature', 'queue-tea-feature']) {
    on('command.run', { command }, async ($, e) => ({ text: await runFeature(portsOf($), e.args ?? '') }))
  }

  for (const [name, kind] of Object.entries(ERRANDS)) {
    for (const command of [name, `queue-tea-${name}`]) {
      on('command.run', { command }, ($, e) => runErrand($, kind, command, e.args ?? ''))
    }
  }

  on('ui.render', { component: 'Pane', requestId: MENU }, ($, e) => renderMenu($, e))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => (await renderBand($, e)) ?? next(e))

  // The menu closed, by Esc, its close mark or the cup: nothing else changes.
  on('ui.close', async ($, e, next) => {
    if (e.id === MENU) await menuClosed(portsOf($))

    return next(e)
  })

  // A click on the tea cup opens or closes the menu.
  on('ui.message', async ($, e, next) => {
    const data = e.data as { kind?: unknown } | null
    if (e.element === 'cup' && typeof data === 'object' && data?.kind === 'press') await toggleMenu(portsOf($))

    return next(e)
  })

  // The cup's surface module failed: from now on it is drawn still.
  on('ui.fault', async ($, e, next) => {
    if (e.element === 'cup') {
      debug(portsOf($), `the tea cup failed (${e.phase})`, e.reason)
      await portsOf($).set('isCupStill', true)
    }

    return next(e)
  })

  // A guard: when it fails it refuses rather than lets the command through.
  // The record only picks the refusal's wording; every mode refuses.
  on('tool.call', { tool: 'Bash' }, async ($, e, next) =>
    isCommitOrPush(e.command) ? { deny: guardText(await getView($, 'record')) } : next(e),
  ).catch(($, e, next) => (next.called ? next(e) : { deny: GUARD_TEXT.manual }))

  on('tool.call', { tool: 'PowerShell' }, async ($, e, next) =>
    isCommitOrPush(e.command, 'PowerShell') ? { deny: guardText(await getView($, 'record')) } : next(e),
  ).catch(($, e, next) => (next.called ? next(e) : { deny: GUARD_TEXT.manual }))

  on('tool.call', { tool: 'Monitor' }, async ($, e, next) =>
    e.command !== undefined && isCommitOrPush(e.command) ? { deny: guardText(await getView($, 'record')) } : next(e),
  ).catch(($, e, next) => (next.called ? next(e) : { deny: GUARD_TEXT.manual }))
}
