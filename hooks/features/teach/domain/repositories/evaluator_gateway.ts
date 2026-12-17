import type { Experiment } from '../entities/records'

// The independent evaluator. Its replies are untrusted: the use case reads each one with readReceipt.
export type EvaluatorGateway = {
  // The configured evaluator this gateway reaches, as an experiment names it in
  // evaluator.origin. Trust comes from this, never from what a reply says.
  origin: string
  submit: (experiment: Experiment) => Promise<unknown>
  receipts: (realm: string, experimentId: string) => Promise<unknown[]>
}
