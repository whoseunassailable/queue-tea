import { createHash } from 'node:crypto'
import type { Budget, Experiment, Lesson, Profile, Receipt, Row, Side } from '../../../../../hooks/features/teach/domain/entities/records'
import type { Result } from '../../../../../hooks/features/teach/domain/entities/teach_error'
import { checkRunLessons } from '../../../../../hooks/features/teach/domain/services/candidate'
import { parseRecord, seal } from '../../../../../hooks/features/teach/domain/services/parse'
import { pairsOf } from '../../../../../hooks/features/teach/domain/services/qualify'
import { readReceipt } from '../../../../../hooks/features/teach/domain/services/receipt'
import { lessonsFor } from '../../../../../hooks/features/teach/domain/services/retrieval'
import { withFolderLock } from '../../../core/folder_lock'
import { type Exam, examRecords, type ExamSource, NO_SCORE } from './exam'
import { batchA, batchB, pilotEvaluator, PilotFailure, type LocalPilot } from './local_pilot'
import { examOllama, pairedOllama } from './ollama'
import { openTeachStore, type TeachStoreDeps } from './teach_store'

// Trusted in-process text fixture only. The evaluator supplies each verdict.
export type Fixture = {
  mode: 'synthetic-text'
  tasks: string[]
  trial: (request: {
    profile: Profile; input: string; budget: Budget; signal: AbortSignal; seed: string | null; index: number
  }) => Promise<{ output: string; tokens: number; promptTokens?: number; passed: boolean }>
  stop: () => Promise<'stopped' | 'unconfirmed'>
}
type Runner = Pick<Fixture, 'tasks' | 'stop'> & {
  trial: (...request: Parameters<Fixture['trial']>) => Promise<{ output: string; tokens: number; promptTokens?: number; ms?: number; passed: boolean | null }>
  // Which lessons a question needs, for a profile that picks them. A null output is an answer that was cut off or empty.
  pick?: (...request: Parameters<Fixture['trial']>) => Promise<{ output: string | null; tokens: number; ms: number }>
}
type Source = Fixture | LocalPilot | ExamSource | { mode: 'import'; origin: string; receipt: unknown }
type Measurement = { task: number; arm: 'baseline' | 'candidate'; ms: number; promptTokens: number; tokens: number; passed: boolean }
// Told before each model call: the task it is on, whose turn it is and the calls made so far.
export type Progress = { task: number; arm: 'baseline' | 'candidate'; calls: number }
type Options = { signal?: AbortSignal; resume?: boolean; settle?: boolean; onProgress?: (at: Progress) => void }
type Checkpoint = {
  key: string
  started: number
  pairs: Receipt['pairs']
  measurements?: Measurement[]
  // An exam's marks, one row a finished pair.
  rows?: Row[]
  pending: boolean
  terminal?: { state: 'finished' | 'cancelled' | 'interrupted'; receipt: Receipt }
}

// An exam's checkpoint carries a row for every pair, up to MAX_PAIRS of them.
const EXAM_CHECKPOINT = 1_048_576

const digest = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex')
const unwrap = <T>(result: Result<T>): T => {
  if (!result.ok) throw new Error(result.error.code)
  return result.value
}

const checkpointFile = (home: string) => home + '/.queue-tea/teach/active.json'
const checkpointKey = (run: Experiment, tasks: string[], rest: unknown[] = [undefined, undefined]) =>
  digest([run.realm, run.id, run.created, run.hash, tasks, ...rest])

// Whether a comparison left a checkpoint behind, and if so whether it belongs to this fixture run.
export const hasCheckpoint = (d: TeachStoreDeps) => d.host.exists(checkpointFile(d.home))
export const ownsCheckpoint = async (d: TeachStoreDeps, run: Experiment, tasks: string[]): Promise<boolean> => {
  let saved: { data?: { key?: unknown } } | null
  try {
    saved = JSON.parse(await d.host.read(checkpointFile(d.home))) as typeof saved
  } catch (err) {
    // It could be any run's, a live one's included, so it is nobody's to clear.
    d.log.error(`Tea-ch can't read ${checkpointFile(d.home)}`, err)

    return false
  }

  return saved?.data?.key === checkpointKey(run, tasks)
}

class Late extends Error {}
class TooLong extends Error {}

async function bounded<T>(work: () => Promise<T>, ms: number, signal?: AbortSignal): Promise<T> {
  if (signal?.aborted || ms <= 0) throw new Error('stopped')
  let timer: ReturnType<typeof setTimeout> | undefined
  let abort: () => void = () => {}
  try {
    const deadline = new Promise<never>((_, reject) => {
      abort = () => reject(new Error('stopped'))
      timer = setTimeout(() => reject(new Late('stopped')), ms)
      signal?.addEventListener('abort', abort, { once: true })
    })
    return await Promise.race([deadline, work()])
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

export async function orchestrate(d: TeachStoreDeps, pinned: Experiment, source: Source, options: Options = {}): Promise<Receipt> {
  const run = structuredClone(unwrap(parseRecord(pinned, pinned.realm, 'experiment')))
  const { budget, realm, id } = run
  const store = openTeachStore(d, realm).learning
  if (run.state !== 'pinned') throw new Error('expected pinned experiment')
  const live = source.mode === 'local-text'
  if (source.mode === 'synthetic-text' && ['local-text-v1', pilotEvaluator.suite, batchA, batchB].includes(run.evaluator.suite)) {
    throw new Error('Reserved pilot suite')
  }
  const exam: Exam | null = source.mode === 'exam' ? examOllama(run, source) : null
  const fixture: Runner | null = exam ?? (source.mode === 'local-text' ? pairedOllama(run, source) : source.mode === 'synthetic-text' ? { ...source } : null)
  const imported = source.mode === 'import' ? structuredClone(unwrap(readReceipt(source.receipt, run, source.origin))) : null
  if (fixture && (!Array.isArray(fixture.tasks) || fixture.tasks.length * 2 > budget.calls)) throw new Error('call budget')
  const tasks = fixture ? [...fixture.tasks] : []
  if (fixture && ((run.provenance !== 'synthetic' && exam === null) || !tasks.length ||
    new Set(tasks).size !== tasks.length || tasks.some(t => typeof t !== 'string' || !t || Buffer.byteLength(t) > budget.inputBytes))) {
    throw new Error('invalid fixture or budget')
  }
  if (!fixture && !imported) throw new Error('import only')
  const key = checkpointKey(run, tasks, [imported?.hash, imported?.id, ...(live || exam ? [source.mode] : [])])
  const folder = d.home + '/.queue-tea/teach'
  const path = checkpointFile(d.home)
  return withFolderLock(d, folder, 0, async () => {
    const exists = await d.host.exists(path)
    if (exists !== !!options.resume) throw new Error('checkpoint requires explicit recovery')
    let cp: Checkpoint = { key, started: d.now(), pending: false, pairs: { improved: 0, regressed: 0, tied: 0, invalid: 0 } }
    if (exists) {
      const saved = JSON.parse(await d.host.read(path))
      if (saved.data.key !== key || saved.checksum !== digest(saved.data)) throw new Error('checkpoint mismatch')
      cp = saved.data
    }
    const save = async () => {
      const text = JSON.stringify({ data: cp, checksum: digest(cp) })
      if (Buffer.byteLength(text) > (exam ? EXAM_CHECKPOINT : 32768)) throw new Error('checkpoint too large')
      await d.host.write(path + '.tmp', text)
      await d.flush?.(path + '.tmp')
      if ((await d.host.move(path + '.tmp', path)).exitCode) throw new Error('checkpoint failed')
    }
    const clear = async () => {
      if ((await d.host.remove(path)).exitCode) throw new Error('checkpoint removal failed')
    }
    const held = await store.get(realm, 'experiment', id)
    if (!held?.ok || held.value.hash !== run.hash || held.value.created !== run.created) throw new Error('missing pin')
    let state = held.value.state
    const running = { ...run, state: 'running' } as const
    const finish = async (terminal: NonNullable<Checkpoint['terminal']>) => {
      const receipt = unwrap(readReceipt(terminal.receipt, run, run.evaluator.origin))
      if (state === 'running') unwrap(await store.put({ ...run, state: terminal.state }, 'running'))
      else if (state !== terminal.state) throw new Error('stale settlement')
      const prior = await store.get(realm, 'receipt', receipt.id)
      if (!prior) unwrap(await store.put(receipt, null))
      else if (!prior.ok || prior.value.hash !== receipt.hash) throw new Error('receipt conflict')
      if (exam && terminal.state === 'finished') {
        const { scores } = examRecords(run, exam.policy, cp.rows ?? [])
        const kept = await store.get(realm, 'scores', scores.id)
        if (!kept) unwrap(await store.put(scores, null))
        else if (!kept.ok || kept.value.hash !== scores.hash) throw new Error('scores conflict')
      }
      await clear()
      return receipt
    }
    const stopped = async () => fixture && await bounded(() => fixture.stop(), 5000).catch(() => 'unconfirmed') === 'stopped'
    if (cp.terminal) {
      if (cp.pending && !await stopped()) throw new Error('cleanup unconfirmed')
      return finish(cp.terminal)
    }
    if (exists && state === 'running') {
      unwrap(await store.put({ ...run, state: 'interrupted' }, 'running'))
      state = 'interrupted'
    }
    if (state !== 'pinned' && state !== 'interrupted' || !exists && state !== 'pinned') throw new Error('duplicate')
    if (await store.get(realm, 'receipt', imported?.id ?? id)) throw new Error('receipt conflict')
    const profiles: Profile[] = []
    const lessons = new Map<string, Lesson>()
    if (!exists) await save()
    const start = await store.start(running, records => {
      const checked = checkRunLessons(run, records)
      if (!checked.ok) return checked
      for (const record of records) {
        if (record.kind === 'lesson') lessons.set(record.hash, structuredClone(record))
        else profiles.push(structuredClone(record))
      }
      return checked
    }, state)
    if (!start.ok) {
      if (!cp.pending) await clear()
      throw new Error(start.error.code)
    }
    state = 'running'
    const settle = async (status: NonNullable<Checkpoint['terminal']>['state'], receipt: Receipt) => {
      cp.terminal = { state: status, receipt }
      await save()
      if (cp.pending) {
        unwrap(await store.put({ ...run, state: 'interrupted' }, 'running'))
        throw new Error('cleanup unconfirmed')
      }
      return finish(cp.terminal)
    }
    if (imported) return settle('finished', imported)
    if (!fixture) throw new Error('import only')
    const { pairs } = cp
    const completed = () => cp.rows?.length ?? pairs.improved + pairs.regressed + pairs.tied
    const remaining = () => {
      const elapsed = d.now() - cp.started
      return elapsed < 0 ? 0 : budget.totalMs - elapsed
    }
    let failedCall: Pick<Measurement, 'task' | 'arm'> & NonNullable<PilotFailure['counters']> | undefined
    const report = (reason: string | null) => unwrap(seal<'receipt'>({
      kind: 'receipt', version: 1, id, realm, created: run.created, provenance: exam ? 'observed' : 'synthetic',
      experiment: id, manifest: run.hash, pairs, critical: 'unknown',
      reason: exam ? reason : live ? JSON.stringify({ suite: run.evaluator.suite, reason, calls: cp.measurements ?? [], failedCall }) : reason ?? 'synthetic: fixture only',
      outcome: reason ? 'invalid' : pairs.regressed ? 'regressed' : pairs.improved ? 'inconclusive' : 'unchanged',
    }))
    let controller = new AbortController()
    const interrupt = async (reason: string) => {
      controller.abort()
      if (cp.pending) cp.pending = !await stopped()
      pairs.invalid = tasks.length - pairs.improved - pairs.regressed - pairs.tied
      return settle(!cp.pending && options.signal?.aborted ? 'cancelled' : 'interrupted', report(reason))
    }
    // An unknown in-flight result cannot be replayed against the call cap. settle ends a run left behind rather than going on with it.
    if (cp.pending || options.settle) return interrupt('interrupted trial')
    for (let i = completed(); i < tasks.length; i++) {
      const order = [run.baseline, run.candidate]
      if ((i % 2 === 1) !== (live && run.evaluator.suite === batchB)) order.reverse()
      const scores = new Map<string, boolean | null>()
      const sides = new Map<string, Side>()
      cp.pending = true
      await save()
      for (const hash of order) {
        const profile = profiles.find(p => p.hash === hash)!
        const ms = Math.min(budget.callMs, remaining())
        const before = d.now()
        options.onProgress?.({ task: i, arm: hash === run.baseline ? 'baseline' : 'candidate', calls: i * 2 + scores.size })
        try {
          const { signal } = controller
          const sent = (input: string, outputTokens: number) => {
            if (Buffer.byteLength(input) > Math.min(budget.inputBytes, budget.contextTokens - budget.outputTokens)) throw new TooLong()
            return { profile: structuredClone(profile), input, budget: { ...budget, callMs: ms, outputTokens }, signal, seed: run.seed, index: i }
          }
          const result = await bounded(async () => {
            // Picking has the same time and tokens as the answer to share, and its cost counts for the side that picks.
            const spent = { tokens: 0, ms: 0 }
            const ask = async (question: string) => {
              if (!fixture.pick) throw new PilotFailure('No model to pick lessons with')
              const said = await fixture.pick(sent(question, Math.floor(budget.outputTokens / 2)))
              Object.assign(spent, { tokens: said.tokens, ms: said.ms })
              return said.output
            }
            // The runner names no tags: a question's family is the evaluator's to know.
            const shelf = profile.lessons.map(h => ({ lesson: lessons.get(h)!, tags: [] }))
            const { picked } = unwrap(await lessonsFor(profile.retrieval, { realm, role: run.role, text: tasks[i]! }, shelf, ask))
            const input = [profile.prompt, ...picked.map(p => p.text), tasks[i]].join('\n')
            signal.throwIfAborted()
            const answer = await fixture.trial(sent(input, budget.outputTokens - spent.tokens))
            return { ...answer, tokens: answer.tokens + spent.tokens, ...(answer.ms !== undefined && { ms: answer.ms + spent.ms }) }
          }, ms, options.signal)
          if (options.signal?.aborted || remaining() <= 0 || d.now() - before >= ms ||
            !(typeof result.passed === 'boolean' || (exam && result.passed === null)) || typeof result.output !== 'string' ||
            Buffer.byteLength(result.output) > budget.outputBytes || !Number.isInteger(result.tokens) ||
            result.tokens < 0 || result.tokens > budget.outputTokens) return interrupt('trial budget or invalid result')
          scores.set(hash, result.passed)
          if (result.ms !== undefined) sides.set(hash, { pass: result.passed, ms: Math.round(result.ms), outputTokens: result.tokens })
          if (live && result.promptTokens !== undefined) {
            const measurements = cp.measurements ??= []
            measurements.push({ task: i, arm: hash === run.baseline ? 'baseline' : 'candidate',
              ms: Math.round(d.now() - before), promptTokens: result.promptTokens, tokens: result.tokens, passed: result.passed === true })
          }
        } catch (error) {
          if (options.signal?.aborted) return interrupt('cancelled')
          if (error instanceof TooLong) return interrupt('input budget')
          // An exam goes on after a call that ran out of time, once the model has let go. The pair just has no score.
          if (exam && error instanceof Late && remaining() > 0) {
            controller.abort()
            if (!await stopped()) return interrupt('timeout or worker exit')
            controller = new AbortController()
            scores.set(hash, null)
            sides.set(hash, NO_SCORE)
            continue
          }
          if (live && error instanceof PilotFailure && error.counters) {
            failedCall = { task: i, arm: hash === run.baseline ? 'baseline' : 'candidate', ...error.counters }
          }
          return interrupt((live || exam) && error instanceof PilotFailure ? error.message : 'timeout or worker exit')
        }
      }
      if (exam) {
        const rows = cp.rows ??= []
        rows.push({ ...exam.sheet[i]!, baseline: sides.get(run.baseline) ?? NO_SCORE, candidate: sides.get(run.candidate) ?? NO_SCORE })
        Object.assign(pairs, pairsOf(rows))
      } else {
        const base = scores.get(run.baseline)
        pairs[base === scores.get(run.candidate) ? 'tied' : base ? 'regressed' : 'improved']++
      }
      cp.pending = false
      await save()
    }
    if (options.signal?.aborted || remaining() <= 0) return interrupt('cancelled or expired')
    return settle('finished', exam ? examRecords(run, exam.policy, cp.rows ?? []).receipt : report(null))
  })
}
