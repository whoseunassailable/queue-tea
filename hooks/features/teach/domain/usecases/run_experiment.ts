import type { Experiment, Receipt } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import type { EvaluatorGateway } from '../repositories/evaluator_gateway'
import type { LearningStore } from '../repositories/learning_store'
import { readReceipt } from '../services/receipt'
import { transition } from '../services/transitions'

export type RunDeps = { store: LearningStore; evaluator: EvaluatorGateway }
export type Run = { experiment: Experiment; receipt: Receipt }

// Moves a running experiment on, unless a Stop moved it first; either way,
// returns the experiment as the store holds it.
const settle = async (d: RunDeps, running: Experiment, state: 'finished' | 'interrupted'): Promise<Result<Experiment>> => {
  const next: Experiment = { ...running, state }
  if ((await d.store.put(next, 'running')) === 'saved') return { ok: true, value: next }
  const held = await d.store.get(running.realm, 'experiment', running.id)

  return held ?? fail({ code: 'stale', kind: 'experiment', id: running.id })
}

// Starts a pinned experiment, hands it to the evaluator and keeps the receipt
// it reads back. The evaluator runs each inference call under the experiment's
// id, so a Stop cancels them all; a Stop that lands meanwhile wins.
export const runExperimentUseCase = async (d: RunDeps, pinned: Experiment): Promise<Result<Run>> => {
  const started = transition(pinned, 'start')
  if (!started.ok) return started
  const running = started.value
  if ((await d.store.put(running, 'pinned')) === 'stale') return fail({ code: 'stale', kind: 'experiment', id: running.id })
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
  const receipt = readReceipt(reply, settled.value)
  if (!receipt.ok) return receipt
  if ((await d.store.put(receipt.value, null)) === 'stale') return fail({ code: 'stale', kind: 'receipt', id: receipt.value.id })

  return { ok: true, value: { experiment: settled.value, receipt: receipt.value } }
}
