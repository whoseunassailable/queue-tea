import type { Audit, Evidence, Finding } from '../../../shared/teacide'

// Tea-cide's shapes for tests, filled with plain values a test overrides.

export const evidence = (over: Partial<Evidence> = {}): Evidence => ({
  id: 'e-test0001',
  path: `attachments/${'a'.repeat(64)}.png`,
  label: 'Notes page',
  source: 'file',
  added: '2026-12-01T10:00:00.000Z',
  ...over,
})

export const finding = (over: Partial<Finding> = {}): Finding => ({
  id: 'f-test0001',
  auditId: 'a-test0001',
  title: 'Save button reads as disabled',
  place: 'Notes, note editor toolbar',
  category: 'visual',
  kind: 'usability',
  severity: 'medium',
  priority: 'mid',
  confidence: 'medium',
  verification: 'seen',
  wrong: 'The Save button is grey on grey.',
  expected: 'A primary action that looks pressable.',
  matters: 'People wait for an autosave that never comes.',
  why: 'Low contrast reads as disabled.',
  change: 'Give Save the primary colour.',
  because: 'It is the main action on the screen.',
  alternatives: [{ text: 'Drop the button and autosave', tradeoff: 'Needs a saved indicator' }],
  evidence: ['e-test0001'],
  steps: [],
  sources: [],
  cause: null,
  difficulty: 'easy',
  points: 1,
  risks: [],
  criteria: ['Save uses the primary colour in day and night themes.'],
  test: null,
  perspectives: ['first-time'],
  status: 'open',
  decided: null,
  note: null,
  ...over,
})

export const audit = (over: Partial<Audit> = {}): Audit => ({
  id: 'a-test0001',
  mode: 'quick',
  area: 'The notes editor',
  perspectives: ['first-time'],
  evidence: [evidence()],
  started: '2026-12-01T10:00:00.000Z',
  finished: '2026-12-01T10:02:00.000Z',
  outcome: 'done',
  error: null,
  summary: 'One thing would slow a newcomer down.',
  findings: [finding()],
  held: 0,
  dropped: 0,
  ...over,
})
