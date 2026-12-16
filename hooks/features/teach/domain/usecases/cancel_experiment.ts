import type { Experiment } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import type { LearningStore } from '../repositories/learning_store'
import type { RuntimeGateway } from '../repositories/runtime_gateway'
import { transition } from '../services/transitions'

export type CancelDeps = { store: LearningStore; runtime: RuntimeGateway }

// Stop: cancels the experiment's inference calls. When the runtime can't
// confirm its cleanup, the experiment is recorded interrupted instead, which
// blocks further heavy work until cleanup is verified.
export const cancelExperimentUseCase = async (d: CancelDeps, experiment: Experiment): Promise<Result<Experiment>> => {
  const cancelled = transition(experiment, 'cancel')
  if (!cancelled.ok) return cancelled
  const next = (await d.runtime.cancel(experiment.id)) === 'stopped' ? cancelled : transition(experiment, 'interrupt')
  if (!next.ok) return next
  if ((await d.store.put(next.value, experiment.state)) === 'stale') return fail({ code: 'stale', kind: 'experiment', id: experiment.id })

  return next
}
