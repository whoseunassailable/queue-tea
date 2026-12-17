// Tea-ch's fixed diagnosis rules: docs/tea-ch-architecture.md, "Diagnosis and ranking (TCH-08)".

// Every cause a miss can have, in the order the table tries them: the two that
// set an attempt aside first, then the cheapest testable change. The order is
// also the cost estimate that breaks ties between equally ranked gaps.
export const CAUSES = [
  'resource-runtime',
  'benchmark-defect',
  'ambiguous-requirement',
  'missing-context',
  'missed-workflow-step',
  'tool-misuse',
  'missing-knowledge',
  'model-limitation',
] as const

// repair: set aside, never learned from or ranked. lesson: a lesson can address
// it. hold: kept, but no lesson fixes it. verify (no cause): ask for a check.
export const ROUTES = {
  'resource-runtime': 'repair',
  'benchmark-defect': 'repair',
  'ambiguous-requirement': 'lesson',
  'missing-context': 'lesson',
  'missed-workflow-step': 'lesson',
  'tool-misuse': 'lesson',
  'missing-knowledge': 'lesson',
  'model-limitation': 'hold',
} as const satisfies Record<(typeof CAUSES)[number], 'repair' | 'lesson' | 'hold'>

// What the evidence says about one cause. unknown is never a guess.
export const FACTS = ['yes', 'no', 'unknown'] as const

// graded: an independent check established the miss. invalid: the run itself
// failed. unverified: nothing independent checked it.
export const RUNS = ['graded', 'invalid', 'unverified'] as const

// Lowest first, as are the next two.
export const SEVERITIES = ['minor', 'major', 'critical'] as const
export const EVIDENCE_QUALITY = ['synthetic', 'user-reported', 'observed'] as const
