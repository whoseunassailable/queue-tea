import { attachmentMarkdown } from '../../../../shared/note_attachments'
import type { Evidence, Finding, FindingKind } from '../../../../shared/teacide'

// The note approved findings become, for BrewQuest to draft quests from. Each
// finding is one unticked line, so even BrewQuest's checklist fallback files
// one quest per finding, with what Rohan needs under it.

const KIND_WORDS: Record<FindingKind, string> = {
  'functional-defect': 'confirmed functional defect',
  'visual-defect': 'confirmed visual defect',
  usability: 'usability observation',
  product: 'product recommendation',
  preference: 'subjective preference',
  hypothesis: 'unverified hypothesis',
}

const line = (text: string) => text.replace(/\s+/g, ' ').trim()

// Notes refuse a few characters in a title; a realm's name may hold them.
export const brewNoteTitle = (realm: string, at: Date): string => `Tea-cide findings for ${realm.replace(/[[\]|#\r\n]/g, ' ').trim()}, ${at.toISOString().slice(0, 16).replace('T', ' ')}`
export const BREW_NOTE_FOLDER = 'Tea-cide'

// A finding's checklist line in the note. BrewQuest keeps the line it filed a
// quest from, which is how a sent finding finds the quest it became.
export const findingLineOf = (f: Pick<Finding, 'title' | 'place' | 'kind' | 'severity' | 'priority' | 'difficulty' | 'points'>): string =>
  `${line(f.title)} (${f.place}; ${KIND_WORDS[f.kind]}, ${f.severity} severity, ${f.priority} priority, ${f.difficulty}, ${f.points} points)`

export const brewNoteBody = (findings: readonly Finding[], evidence: ReadonlyMap<string, Evidence>): string => {
  const parts = [
    `Rohan approved these ${findings.length === 1 ? 'finding' : `${findings.length} findings`} in Tea-cide. Each unticked line is one finding; draft a quest for each, group related ones under one parent, and keep their acceptance criteria. Tea-cide reported them from screenshots; nothing here has been changed in the code yet.`,
    '',
  ]
  for (const f of findings) {
    parts.push(`- [ ] ${findingLineOf(f)}`)
    parts.push(`    - What's wrong: ${line(f.wrong)}`)
    parts.push(`    - Why it matters: ${line(f.matters)}`)
    parts.push(`    - What should change: ${line(f.change)}`)
    if (f.because !== '') parts.push(`    - Why this way: ${line(f.because)}`)
    for (const c of f.criteria) parts.push(`    - Acceptance: ${line(c)}`)
    if (f.test !== null) parts.push(`    - Targeted test for Tea-DD: ${line(f.test)}`)
    if (f.sources.length > 0) parts.push(`    - Code: ${f.sources.join(', ')}`)
    parts.push(`    - Tea-cide finding ${f.id}, audit ${f.auditId}`)
    const shots = f.evidence.map(id => evidence.get(id)).filter((e): e is Evidence => e !== undefined)
    for (const shot of shots) parts.push(`    - ${attachmentMarkdown({ path: shot.path, kind: 'image' }, shot.label || 'screenshot')}`)
  }

  return `${parts.join('\n')}\n`
}
