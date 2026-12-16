import type { Experiment } from '../entities/records'

// The independent evaluator. Its replies are untrusted: the use case reads each one with parseRecord.
export type EvaluatorGateway = {
  submit: (experiment: Experiment) => Promise<unknown>
  receipts: (realm: string, experimentId: string) => Promise<unknown[]>
}
