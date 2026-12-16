import type { Budget, ModelPin, Profile } from '../entities/records'

export type RunResult = { text: string; ms: number } | { stopped: 'timeout' | 'cancelled' | 'failed' }

// Probes the installed local model and runs bounded, cancellable inference. No tools, no downloads.
export type RuntimeGateway = {
  probe: () => Promise<ModelPin[]>
  run: (runId: string, profile: Profile, input: string, budget: Budget) => Promise<RunResult>
  // unconfirmed means cleanup wasn't verified, which blocks further heavy work.
  cancel: (runId: string) => Promise<'stopped' | 'unconfirmed'>
}
