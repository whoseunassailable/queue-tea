import { setTimeout as delay } from 'node:timers/promises'

import type { Budget, Experiment, Policy, Profile, Receipt, Row, Scores, Side } from '../../../../../hooks/features/teach/domain/entities/records'
import { parseRecord, seal } from '../../../../../hooks/features/teach/domain/services/parse'
import { judge } from '../../../../../hooks/features/teach/domain/services/qualify'
import type { Examiner } from './examiner'
import { PilotFailure } from './local_pilot'
import type { PilotRuntime } from './ollama'

// Supplied by the trusted owner of a disposable loopback server, never by IPC
// or an experiment record. confirmIdle says whether its workers are gone.
export type ExamSource = {
  mode: 'exam'
  examiner: Omit<Examiner, 'close'>
  policy: Policy
  confirmIdle: (signal: AbortSignal) => Promise<boolean>
}
type Asked = { profile: Profile; input: string; budget: Budget; signal: AbortSignal; index: number }
export type Exam = {
  mode: 'exam'
  policy: Policy
  sheet: Omit<Row, 'baseline' | 'candidate'>[]
  tasks: string[]
  trial: (request: Asked) => Promise<{ output: string; tokens: number; promptTokens?: number; ms: number; passed: boolean | null }>
  pick: (request: Asked) => Promise<{ output: string | null; tokens: number; ms: number }>
  stop: () => Promise<'stopped' | 'unconfirmed'>
}

const IDLE_MS = 15_000

// A real comparison: an installed model answers, and an examiner outside
// Tea-ch marks. The experiment must name this examiner, this paper and this
// policy, so none of them can change after it was pinned.
export const exam = (run: Experiment, source: ExamSource, runtime: Pick<PilotRuntime, 'unloaded' | 'ask'>): Exam => {
  const { examiner, confirmIdle } = source
  const { origin, scorer, suite, split, policy } = run.evaluator
  const rules = parseRecord(source.policy, run.realm, 'policy')
  if (run.provenance !== 'observed' || !rules.ok || rules.value.hash !== policy || examiner.origin !== origin || examiner.scorer !== scorer ||
    examiner.suite !== suite || examiner.split !== split || run.budget.calls !== examiner.tasks.length * 2 ||
    !run.seed || !/^(0|[1-9][0-9]{0,8})$/.test(run.seed)) throw new Error('This exam is not the one the experiment pinned')
  const waitForIdle = async (parent?: AbortSignal) => {
    const signal = AbortSignal.any([AbortSignal.timeout(IDLE_MS), ...(parent ? [parent] : [])])
    // A worker can appear after the first empty model list while the last one ends.
    try {
      for (let clean = 0; clean < 3;) {
        clean = await confirmIdle(signal) === true && await runtime.unloaded(signal) ? clean + 1 : 0
        if (clean < 3) await delay(150, undefined, { signal })
      }
    } catch {
      throw new PilotFailure('Server idle state unconfirmed')
    }
  }

  // Each question has its own seed, the same for both profiles and for picking.
  const ask = async ({ profile, input, budget, signal, index }: Asked, think: 'low' | 'medium') => {
    await waitForIdle(signal)
    const said = await runtime.ask(profile, input, Number(run.seed) + index, budget, signal, think)
    await waitForIdle(signal)

    return said
  }

  return {
    mode: 'exam',
    policy: rules.value,
    sheet: examiner.tasks.map(({ task, family, template, critical }) => ({ task, family, template, critical })),
    tasks: examiner.tasks.map(t => t.text),
    async trial(request) {
      const { output, tokens, promptTokens, ms } = await ask(request, 'medium')
      // An answer cut off at its limit, or with nothing in it, is a miss: the model had its room.
      const passed = output === null ? false : await examiner.mark(examiner.tasks[request.index]!.task, output)

      return { output: output ?? '', tokens, promptTokens, ms, passed }
    },
    // A small step before the answer, so the model thinks less about it.
    pick: request => ask(request, 'low'),
    async stop() {
      await waitForIdle()

      return 'stopped'
    },
  }
}

// A call that never ended: no score, and its cost isn't known either.
export const NO_SCORE: Side = { pass: null, ms: null, outputTokens: null }

// The receipt and the rows behind it, from the marks alone. Only a protected
// evaluator may say qualified, so numbers that good are still inconclusive here.
export const examRecords = (run: Experiment, policy: Policy, rows: readonly Row[]): { receipt: Receipt; scores: Scores } => {
  const { outcome, reason, pairs, critical } = judge(rows, policy, false)
  const envelope = { version: 1, id: run.id, realm: run.realm, created: run.created, provenance: 'observed', experiment: run.id, manifest: run.hash } as const
  const receipt = seal<'receipt'>({
    ...envelope, kind: 'receipt', pairs, critical, ...(outcome === 'qualified' ? { outcome: 'inconclusive', reason: 'evaluator-not-protected' } : { outcome, reason }),
  })
  if (!receipt.ok) throw new Error(`sealing the receipt: ${JSON.stringify(receipt.error)}`)
  const scores = seal<'scores'>({ ...envelope, kind: 'scores', receipt: receipt.value.hash, contaminated: false, rows: [...rows] })
  if (!scores.ok) throw new Error(`sealing the scores: ${JSON.stringify(scores.error)}`)

  return { receipt: receipt.value, scores: scores.value }
}
