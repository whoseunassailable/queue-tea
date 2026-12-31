// How a verdict's interval is worked out. A policy names METHOD, so changing
// anything here needs a new METHOD, and older policies stop reading.
export const METHOD = 'paired-template-bootstrap-95/1'
export const RESAMPLES = 10_000
export const INTERVAL = { low: 0.025, high: 0.975 } as const

// The loosest policy whose result may be activated. Shares are from 0 to 1.
// Rohan set all four values on 2026-12-29.
export const POLICY_FLOOR = { minTemplates: 20, minGain: 0.1, maxFamilyLoss: 0.05, maxInvalid: 0.05 } as const

// How long a result says anything about the model it was run with, counted from
// the run and not from its approval. Rohan's number, 2026-12-30.
export const QUALIFIED_DAYS = 90
