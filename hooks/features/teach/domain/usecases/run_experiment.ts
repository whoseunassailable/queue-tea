import type { Experiment, Receipt } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import type { EvaluatorGateway } from '../repositories/evaluator_gateway'
import type { LearningStore } from '../repositories/learning_store'
import { readReceipt } from '../services/receipt'
import { transition } from '../services/transitions'
import { checkRunLessons } from '../services/candidate'
import { parseRecord } from '../services/parse'

export type RunDeps = { store: LearningStore; evaluator: EvaluatorGateway }
export type Run = { experiment: Experiment; receipt: Receipt }

// Moves a running experiment on, unless a Stop moved it first; either way,
// returns the experiment as the store holds it.
const settle = async (d: RunDeps, running: Experiment, state: 'finished' | 'interrupted'): Promise<Result<Experiment>> => {
  const saved = await d.store.put({ ...running, state }, 'running')
  if (saved.ok || saved.error.code !== 'stale') return saved

  return (await d.store.get(running.realm, 'experiment', running.id)) ?? saved
}

// Starts a pinned experiment, hands it to the evaluator and keeps the receipt
// it reads back. The evaluator runs each inference call under the experiment's
// id, so a Stop cancels them all; a Stop that lands meanwhile wins.
export const runExperimentUseCase = async (d: RunDeps, pinned: Experiment): Promise<Result<Run>> => {
  // Refused before it starts, so another evaluator never runs inference under this experiment.
  if (d.evaluator.origin !== pinned.evaluator.origin) return fail({ code: 'invalid_field', field: 'evaluator.origin' })
  const verified = parseRecord(pinned, pinned.realm, 'experiment')
  if (!verified.ok) return verified
  const started = transition(verified.value, 'start')
  if (!started.ok) return started
  const running = started.value
  const saved = await d.store.start(running, records => checkRunLessons(running, records))
  if (!saved.ok) return saved
  let reply: unknown
  try {
    reply = await d.evaluator.submit(running)
  } catch (error) {
    // Never leave it running; the caller logs the error.
    await settle(d, running, 'interrupted')
    throw error
  }
  const settled = await settle(d, running, 'finished')
  if (!settled.ok) return settled
  const receipt = readReceipt(reply, settled.value, d.evaluator.origin)
  if (!receipt.ok) return receipt
  const kept = await d.store.put(receipt.value, null)
  if (!kept.ok) return kept

  return { ok: true, value: { experiment: settled.value, receipt: receipt.value } }
}
