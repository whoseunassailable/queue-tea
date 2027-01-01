import { isAbsolute, relative } from 'node:path'

import type { HelperId } from '../../../../../types'
import { isCommitOrPush } from '../../../../../hooks/features/commit_guard/domain/services/commit_guard'
import { HELPER_IDS, isHelperId } from '../../../../../hooks/shared/records/domain/services/helpers'
import { currentTask } from '../../../../../hooks/shared/records/domain/services/queue_rules'
import type { HelperAnswer, HelperJob, Reply } from '../../../../shared/engine_api'
import { MESSAGES } from '../../../core/messages'
import { Refusal, reply } from '../../../core/reply'
import type { ProcessLine, streamProcess } from '../../../core/stream_process'
import { loadOperation } from '../../branches/data/operation_store'
import { workspacePath } from '../../branches/data/merge_workspace'
import { checkPath } from '../../branches/domain/constants'
import { scopeOf } from '../../tasks/api/scope'
import type { TasksDeps } from '../../tasks/api/scope'
import { concileSides } from '../data/concile_sides'
import { CONCILE_HELPER, CONCILE_ONLY, concileBrief } from '../domain/concile_brief'
import { HELPER_LIMITS, lineReader, orderOf } from '../domain/helper_stream'
import type { Seen } from '../domain/helper_stream'
import { answerLine, heardIn, keptLine, saidLine, unknownLine } from '../domain/helper_talk'
import type { Given, Heard } from '../domain/helper_talk'

export type HelpersDeps = TasksDeps & { stream: typeof streamProcess; tell: (jobs: HelperJob[]) => void }
// A session to go on with, and the folder it worked in.
export type HelperSession = { session: string; folder: string }

type Live = {
  stop: AbortController
  line: ProcessLine | null
  // Its input is closed: what is said now waits for the next run.
  isClosed: boolean
  isLate: boolean
  // What each question was about, as Claude Code sent it.
  asked: Map<string, Given>
  edits: Map<string, string>
  later: string[]
  closing: ReturnType<typeof setTimeout> | null
  // The time it may still work. It doesn't run while a person is asked.
  left: number
  since: number
  clock: ReturnType<typeof setTimeout> | null
}
type Order = { realm: string; folder: string; order: string; merge: string | null; resume?: { session: string; whole: string } }

const STEPS_KEPT = 40
// Long enough for a session to begin on words that came in as it finished.
const UNREAD_MS = 5_000
const isSession = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9][\w-]{0,99}$/.test(value)

const answerOf = (value: unknown): HelperAnswer => {
  const { kind, answers } = (value ?? {}) as { kind?: unknown; answers?: unknown }
  if (kind === 'allow' || kind === 'deny') return { kind }
  if (kind !== 'said' || !Array.isArray(answers) || !answers.every((one): one is string => typeof one === 'string' && one.trim() !== '' && one.length <= HELPER_LIMITS.orderChars)) throw new Refusal(MESSAGES.badValue)

  return { kind, answers: answers.map(one => one.trim()) }
}

// The realm's helpers, each one a Claude Code session run as that helper and
// talked with while it works. It lives in the realm's folder, or the worktree
// of the quest under way, and the window hears every change to what it does.
// What Claude Code won't do by itself is asked of the person here.
export const helpersApi = (d: HelpersDeps) => {
  const jobs = new Map<HelperId, HelperJob>()
  const lives = new Map<HelperId, Live>()
  const list = (): HelperJob[] => HELPER_IDS.flatMap(id => jobs.get(id) ?? [])
  const update = (helper: HelperId, change: Partial<HelperJob>) => {
    const job = jobs.get(helper)
    if (job === undefined) return
    jobs.set(helper, { ...job, ...change })
    d.tell(list())
  }

  const pause = (live: Live) => {
    if (live.clock === null) return
    clearTimeout(live.clock)
    live.clock = null
    live.left -= Date.now() - live.since
  }
  const work = (live: Live) => {
    if (live.clock !== null) return
    live.since = Date.now()
    live.clock = setTimeout(() => {
      live.isLate = true
      live.stop.abort()
    }, Math.max(0, live.left))
  }
  const close = (live: Live) => {
    live.isClosed = true
    live.line?.end()
  }

  const hear = (helper: HelperId, folder: string, live: Live, heard: Heard) => {
    const job = jobs.get(helper)
    if (job === undefined) return
    if (live.closing !== null) {
      clearTimeout(live.closing)
      live.closing = null
    }
    switch (heard.kind) {
      case 'session': return update(helper, { session: heard.id })
      case 'took': return update(helper, { unread: Math.max(0, job.unread - 1) })
      case 'says': return update(helper, { said: heard.text })
      case 'doing': {
        if (heard.doing.kind === 'thinking') return update(helper, { doing: heard.doing })

        return update(helper, { doing: heard.doing, steps: job.steps + 1, did: [...job.did, heard.doing].slice(-STEPS_KEPT) })
      }
      case 'changes': {
        const inside = relative(folder, heard.path)
        live.edits.set(heard.id, (inside === '' || inside.startsWith('..') || isAbsolute(inside) ? heard.path : inside).replaceAll('\\', '/'))

        return undefined
      }
      case 'ended': {
        const path = live.edits.get(heard.id)
        live.edits.delete(heard.id)
        if (path !== undefined && heard.isOk && !job.changed.includes(path)) update(helper, { changed: [...job.changed, path] })

        return undefined
      }
      case 'asks': {
        const { command } = heard.input
        if (heard.ask.kind === 'permission' && typeof command === 'string' && isCommitOrPush(command, heard.ask.tool === 'PowerShell' ? 'PowerShell' : 'Bash')) return live.line?.write(keptLine(heard.ask.id))
        pause(live)
        live.asked.set(heard.ask.id, heard.input)

        return update(helper, { asks: [...job.asks, heard.ask] })
      }
      case 'takesBack': return drop(helper, live, heard.id)
      case 'unknown': return live.line?.write(unknownLine(heard.id))
      // Each answer it gives. Words it hasn't read yet get theirs too.
      case 'done': {
        update(helper, { reply: [job.reply ?? '', heard.reply].filter(part => part !== '').join('\n\n') })
        if (job.unread === 0) close(live)
        else live.closing = setTimeout(() => close(live), UNREAD_MS)

        return undefined
      }
      case 'failed': return close(live)
      case 'missing': return live.stop.abort()
    }
  }
  const drop = (helper: HelperId, live: Live, id: string) => {
    live.asked.delete(id)
    update(helper, { asks: (jobs.get(helper)?.asks ?? []).filter(ask => ask.id !== id) })
    if (live.asked.size === 0) work(live)
  }

  const run = async (job: HelperJob, live: Live, ask: Order) => {
    const agent = `queue-tea:${job.helper}`
    let isMissing = false
    let last: Seen | null = null
    const read = lineReader(line => {
      for (const heard of heardIn(line, agent)) {
        if (heard.kind === 'missing') isMissing = true
        if (heard.kind === 'done' || heard.kind === 'failed') last = heard
        hear(job.helper, job.folder, live, heard)
      }
    })
    d.log.debug(`helper ${job.helper} ${ask.resume === undefined ? 'starts' : 'goes on'} in ${job.folder}`)
    const attempt = (words: string, resume: string | null) =>
      d.stream(
        d.log,
        {
          // Claude Code decides by itself what is safe, and asks here for the rest.
          argv: ['claude', '-p', '--agent', agent, '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--replay-user-messages', '--permission-prompt-tool', 'stdio', '--permission-mode', 'auto', ...(resume === null ? [] : ['--resume', resume])],
          cwd: job.folder,
          signal: live.stop.signal,
          env: { PATH: checkPath(d.home, process.env.PATH) },
          talk: line => {
            live.line = line
            line.write(saidLine(words))
          },
        },
        read,
      )
    work(live)
    let ran = await attempt(ask.order, ask.resume?.session ?? null)
    if (ask.resume !== undefined && /No conversation found/i.test(ran.stderr) && !live.stop.signal.aborted) {
      last = null
      live.isClosed = false
      update(job.helper, { session: null, unread: 1 })
      ran = await attempt(ask.resume.whole, null)
    }
    pause(live)
    if (live.closing !== null) clearTimeout(live.closing)
    lives.delete(job.helper)
    const ended = last as Seen | null
    const over = { doing: null, asks: [], unread: 0, finished: d.now() }
    d.log.debug(`helper ${job.helper} ended with exit ${ran.exitCode}`)
    if (isMissing) return update(job.helper, { ...over, status: 'failed', error: MESSAGES.helperMissing })
    if (live.stop.signal.aborted && !live.isLate) return update(job.helper, { ...over, status: 'stopped' })
    if (ended?.kind === 'done' && !live.isLate) {
      update(job.helper, { ...over, status: 'done' })
      const session = jobs.get(job.helper)?.session ?? null
      // It was told more while it was leaving.
      if (live.later.length > 0 && session !== null) await start(job.helper, { realm: ask.realm, folder: ask.folder, merge: ask.merge, order: live.later.join('\n\n'), resume: { session, whole: live.later.join('\n\n') } })

      return undefined
    }
    d.log.warn(`helper ${job.helper} failed: ${ended?.kind === 'failed' ? ended.detail : ran.stderr.slice(-2_000)}`)
    const error = /ENOENT/.test(ran.stderr) ? MESSAGES.helperNoClaude : live.isLate || ran.exitCode === 130 ? MESSAGES.helperTimedOut(HELPER_LIMITS.runMinutes) : MESSAGES.helperFailed

    return update(job.helper, { ...over, status: 'failed', error })
  }

  const wordsIn = (input: unknown): string => {
    const order = orderOf(input)
    if (!order.ok) throw new Refusal(order.why === 'empty' ? MESSAGES.helperOrderEmpty : MESSAGES.helperOrderLong(HELPER_LIMITS.orderChars))

    return order.order
  }
  const workerOf = (helper: unknown): HelperId => {
    if (!isHelperId(helper)) throw new Refusal(MESSAGES.badValue)
    // Tea-cide works only from its audit workspace, where its tools are held to reading.
    if (helper === 'tea-cide') throw new Refusal(MESSAGES.helperTeacideOrder)

    return helper
  }

  const readHelpers = (): Promise<Reply<HelperJob[]>> => reply(d.log, MESSAGES.readHelpers, async () => list())

  const sendHelper = (key: unknown, helper: unknown, input: unknown): Promise<Reply<HelperJob>> =>
    reply(d.log, MESSAGES.sendHelper, async () => {
      const who = workerOf(helper)
      const order = wordsIn(input)
      const scope = await scopeOf(d, key)

      return start(who, { realm: scope.key, folder: currentTask(scope.record.tasks)?.worktreePath ?? scope.ctx.cwd, order, merge: null })
    })

  // Goes on with a session that ended, in the folder it worked in. whole is
  // what it is told when Claude Code no longer has that session.
  const carryOn = (key: unknown, helper: unknown, from: HelperSession, input: unknown, whole: string): Promise<Reply<HelperJob>> =>
    reply(d.log, MESSAGES.sendHelper, async () => {
      const who = workerOf(helper)
      const order = wordsIn(input)
      if (!isSession(from.session)) throw new Refusal(MESSAGES.badValue)
      const scope = await scopeOf(d, key)
      if (![scope.ctx.cwd, scope.ctx.projectPath, ...scope.record.tasks.map(task => task.worktreePath)].includes(from.folder)) throw new Refusal(MESSAGES.folderGone(from.folder))

      return start(who, { realm: scope.key, folder: from.folder, order, merge: null, resume: { session: from.session, whole } })
    })

  // More words for a helper at work. It reads them after the step it is at;
  // they never answer what it asks leave for.
  const tellHelper = (key: unknown, helper: unknown, input: unknown): Promise<Reply<HelperJob>> =>
    reply(d.log, MESSAGES.sendHelper, async () => {
      const who = workerOf(helper)
      const words = wordsIn(input)
      const [job, live] = [jobs.get(who), lives.get(who)]
      if (job?.status !== 'working' || job.realm !== key || live === undefined) throw new Refusal(MESSAGES.helperNotAtWork)
      if (live.isClosed || live.line === null) live.later.push(words)
      else {
        update(who, { unread: job.unread + 1 })
        live.line.write(saidLine(words))
      }

      return jobs.get(who) ?? job
    })

  const answerHelper = (helper: unknown, id: unknown, value: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.answerHelper, async () => {
      if (!isHelperId(helper) || typeof id !== 'string') throw new Refusal(MESSAGES.badValue)
      const answer = answerOf(value)
      const live = lives.get(helper)
      const input = live?.asked.get(id)
      const ask = jobs.get(helper)?.asks.find(one => one.id === id)
      if (live === undefined || input === undefined || ask === undefined) throw new Refusal(MESSAGES.helperAskGone)
      // Leave is given with Allow, and a question is answered with words.
      const fits = answer.kind === 'deny' || (ask.kind === 'permission' ? answer.kind === 'allow' && !ask.isCut : answer.kind === 'said' && answer.answers.length === ask.questions.length)
      if (!fits) throw new Refusal(MESSAGES.badValue)
      drop(helper, live, id)
      live.line?.write(answerLine(id, input, answer))

      return null
    })

  // Tea-Concile sent to a prepared merge: it runs in that merge's own folder,
  // which only the merge uses, with what both quests were for, and stages what
  // it resolves for Rohan to approve. Only Tea-Concile reconciles merges.
  const concileMerge = (key: unknown, helper: unknown, operationId: unknown): Promise<Reply<HelperJob>> =>
    reply(d.log, MESSAGES.concileMerge, async () => {
      if (!isHelperId(helper)) throw new Refusal(MESSAGES.badValue)
      if (helper !== CONCILE_HELPER) throw new Refusal(CONCILE_ONLY)
      const scope = await scopeOf(d, key)
      const op = await loadOperation(d, scope.key, operationId)
      if (op.stage !== 'conflicts') throw new Refusal(MESSAGES.helperNoConflicts)
      const brief = concileBrief(await concileSides(d, scope, op))

      return start(helper, { realm: scope.key, folder: workspacePath(d, op), order: `${MESSAGES.concileOrder(op.source, op.target)}\n\n${brief}`, merge: op.id })
    })

  const start = async (helper: HelperId, ask: Order): Promise<HelperJob> => {
    const { realm, folder, order, merge } = ask
    if (!(await d.host.exists(folder))) throw new Refusal(MESSAGES.folderGone(folder))
    // After the last await, so two quick sends can't both pass.
    if (jobs.get(helper)?.status === 'working') throw new Refusal(MESSAGES.helperBusy)
    const job: HelperJob = { helper, realm, folder, order, merge, status: 'working', doing: null, steps: 0, did: [], changed: [], said: null, asks: [], unread: 1, session: ask.resume?.session ?? null, reply: null, error: null, started: d.now(), finished: null }
    const live: Live = { stop: new AbortController(), line: null, isClosed: false, isLate: false, asked: new Map(), edits: new Map(), later: [], closing: null, left: HELPER_LIMITS.runMinutes * 60_000, since: 0, clock: null }
    jobs.set(helper, job)
    lives.set(helper, live)
    d.tell(list())
    run(job, live, ask).catch(err => {
      d.log.error(`helper ${helper} broke off`, err)
      if (lives.get(helper) === live) lives.delete(helper)
      pause(live)
      // Another order may have taken its place by now.
      if (lives.has(helper)) return
      update(helper, { status: 'failed', error: MESSAGES.helperFailed, doing: null, asks: [], unread: 0, finished: d.now() })
    })

    return job
  }

  const stopHelper = (helper: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.stopHelper, async () => {
      if (!isHelperId(helper)) throw new Refusal(MESSAGES.badValue)
      lives.get(helper)?.stop.abort()

      return null
    })

  const isBusy = (): boolean => [...jobs.values()].some(job => job.status === 'working')

  return { readHelpers, sendHelper, carryOn, tellHelper, answerHelper, concileMerge, stopHelper, isBusy }
}

export type HelpersApi = ReturnType<typeof helpersApi>
