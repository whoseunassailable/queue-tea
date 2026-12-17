// The fixed words of imported evidence. They are hashed with the text, so they
// are never translated, and changing one means a new evidence version.

// A quest's parts in the order the text lists them: who wrote each, and the trace slot it can fill.
export const QUEST_PARTS = [
  { part: 'title', label: 'Title', who: 'person', slot: 'input' },
  { part: 'request', label: 'Request', who: 'person', slot: 'input' },
  { part: 'description', label: 'Description', who: 'person', slot: 'input' },
  { part: 'criteria', label: 'Criteria', who: 'person', slot: 'input' },
  { part: 'filesChanged', label: 'Files changed', who: 'queue-tea', slot: null },
  { part: 'filesRead', label: 'Files read', who: 'queue-tea', slot: null },
  { part: 'decisions', label: 'Decisions', who: 'claude', slot: null },
  { part: 'rejected', label: 'Rejected approaches', who: 'claude', slot: null },
] as const

// What a later real failure needs before it counts (docs/tea-ch-architecture.md, "Ground and evidence").
export const TRACE_SLOTS = ['input', 'context', 'profile', 'output', 'verification'] as const

export const WHO = { person: 'filed by the person', 'queue-tea': 'seen by Queue-tea', claude: 'written by Claude' } as const

// A note the person writes can't call itself observed.
export const CURATED_PROVENANCES = ['user-reported', 'synthetic'] as const

export const TRACE_LABEL = 'Trace'
export const OBSERVATION_LABEL = 'Observation'
export const QUEST_SOURCE_PREFIX = 'quest:'
export const EVIDENCE_ID_PREFIX = 'ev-'
// Hex digits of the content hash kept in an imported evidence id.
export const EVIDENCE_ID_DIGITS = 16
export const VALUE_INDENT = '  '
// Every line break JavaScript's ^ or Python's splitlines() sees, so no reader finds a line the indent missed.
export const LINE_BREAK = /\r\n|[\n\v\f\r\x1c-\x1e\x85\u2028\u2029]/
