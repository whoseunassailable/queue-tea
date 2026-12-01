import type { Audit, AuditMode, Evidence, Finding, Perspective } from '../../../../shared/teacide'
import { TEACIDE_BLOCK, TEACIDE_LIMITS } from '../../../../shared/teacide'

// The order Tea-cide gets: what to look at, the screenshots it must read, the
// project's own files, and what Rohan already decided. Its agent file says how
// to judge and how to answer; this says what this audit is.

export const AUDIT_BRIEF_LIMITS = { held: 20, investigate: 8, files: 12 } as const

// Files that explain a project, read before judging when they exist.
export const TEACIDE_CONTEXT_FILES = ['CLAUDE.md', 'README.md', 'docs/spec.md', 'docs/workspace-app-design.md', 'docs/architecture.md'] as const

const MODES: Record<AuditMode, string> = {
  quick: 'Quick Audit: look for the obvious problems on these screens, the ones a person would trip on today. Stay light: no deep code reading, and at most {n} findings.',
  critique: 'Design Critique: judge the visual design and interaction: hierarchy, spacing, alignment, type, colour, consistency with the rest of the app, affordances and feedback. At most {n} findings.',
}

const PERSPECTIVE_LINES: Record<Perspective, string> = {
  'first-time': 'first-time: someone who has never used the app, with no instructions',
  everyday: 'everyday: someone doing the common thing, wanting it to be reliable and easy',
  power: 'power: someone doing it for the hundredth time, wanting speed, keys and no needless steps',
  designer: 'designer: a UI and UX designer judging consistency, hierarchy and interaction',
  product: 'product: a product manager asking whether each feature earns its place',
  accessibility: 'accessibility: a reviewer looking for barriers to people with different abilities',
  explorer: 'explorer: a tester trying unexpected but realistic things',
}

export type AuditBriefInput = {
  realm: { name: string; path: string }
  mode: AuditMode
  area: string
  perspectives: Perspective[]
  // Each screenshot with the absolute path Claude Code reads it from.
  evidence: (Evidence & { file: string })[]
  files: string[]
  history: readonly Audit[]
}

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim()
// Rohan's words and file names can't close the tag they sit in.
const inTag = (text: string) => text.replace(/<\/?(area|screens|decided|look-again)>/gi, '')

export const findingLimitOf = (mode: AuditMode): number => (mode === 'quick' ? TEACIDE_LIMITS.quickFindings : TEACIDE_LIMITS.findings)

// The label Tea-cide uses for each screenshot, E1 to E8, in the order given.
export const evidenceLabel = (index: number): string => `E${index + 1}`

const heldOf = (history: readonly Audit[]): Finding[] => history.flatMap(audit => audit.findings).filter(f => f.status === 'dismissed' || f.status === 'rejected').slice(0, AUDIT_BRIEF_LIMITS.held)
const lookAgainOf = (history: readonly Audit[]): Finding[] => history.flatMap(audit => audit.findings).filter(f => f.status === 'investigate').slice(0, AUDIT_BRIEF_LIMITS.investigate)

export const auditBriefOf = (input: AuditBriefInput): string => {
  const n = findingLimitOf(input.mode)
  const held = heldOf(input.history)
  const lookAgain = lookAgainOf(input.history)
  const lines = [
    `Audit the screens below for Rohan, in the realm "${oneLine(input.realm.name)}" (${input.realm.path}).`,
    '',
    `Mode: ${MODES[input.mode].replace('{n}', String(n))}`,
    '',
    '<area>',
    inTag(input.area.trim()) || 'The whole of what the screens show.',
    '</area>',
    '',
    'Perspectives to take:',
    ...(input.perspectives.length === 0 ? ['- everyday: someone doing the common thing'] : input.perspectives.map(p => `- ${PERSPECTIVE_LINES[p]}`)),
    '',
    'Read every screenshot with the Read tool before you judge. They are the only evidence: cite them by label.',
    '<screens>',
    ...input.evidence.map((e, i) => `${evidenceLabel(i)} | ${e.file} | ${inTag(oneLine(e.label)) || 'no label'} | ${e.source === 'capture' ? 'captured from the app' : e.source === 'paste' ? 'pasted by Rohan' : 'picked by Rohan'}`),
    '</screens>',
  ]
  if (input.files.length > 0) lines.push('', `The project explains itself in: ${input.files.slice(0, AUDIT_BRIEF_LIMITS.files).join(', ')}. Read what you need of them to know who the app is for and its conventions.`)
  if (held.length > 0) {
    lines.push('', 'Rohan already dismissed or rejected these. Report one again only if a screenshot shows something new about it, and say what is new.', '<decided>', ...held.map(f => `- ${inTag(oneLine(f.title))} (${f.kind}, ${inTag(oneLine(f.place))}, ${f.status})`), '</decided>')
  }
  if (lookAgain.length > 0) {
    lines.push('', 'Rohan asked for a closer look at these. Confirm each with evidence from these screenshots, or leave it out and say in your summary why.', '<look-again>', ...lookAgain.map(f => `- ${inTag(oneLine(f.title))} (${f.kind}, ${inTag(oneLine(f.place))}): ${inTag(oneLine(f.wrong))}`), '</look-again>')
  }
  lines.push('', `Answer as your instructions say, ending with the \`${TEACIDE_BLOCK}\` block, at most ${n} findings, most important first. Change nothing.`)

  return lines.join('\n')
}
