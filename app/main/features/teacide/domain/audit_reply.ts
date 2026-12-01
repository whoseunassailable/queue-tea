import type { Alternative, AuditMode, Finding, FindingKind, Perspective, Verification } from '../../../../shared/teacide'
import { CATEGORIES, CONFIDENCES, DIFFICULTIES, FINDING_KINDS, fingerprintOf, isConfirmed, PERSPECTIVES, POINTS, PRIORITIES, SEVERITIES, TEACIDE_BLOCK, TEACIDE_LIMITS, VERIFICATIONS } from '../../../../shared/teacide'
import { evidenceLabel, findingLimitOf } from './audit_brief'

// Tea-cide's answer, checked field by field before anything is kept. A finding
// that doesn't check out is left out with its reason; one that claims more
// than its evidence shows is marked down, never kept as it claims.

type Raw = Record<string, unknown>
const isRaw = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value)
const text = (value: unknown, limit: number): string => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, limit) : '')
const texts = (value: unknown, count: number, limit: number): string[] => {
  if (!Array.isArray(value)) return []
  const kept: string[] = []
  for (const one of value.map(line => text(line, limit))) if (one !== '' && !kept.includes(one)) kept.push(one)

  return kept.slice(0, count)
}
const oneOf = <T extends string>(list: readonly T[], value: unknown): T | null => (list.includes(value as T) ? (value as T) : null)

export type ReplyContext = {
  auditId: string
  mode: AuditMode
  // The evidence ids in the order the brief labelled them E1, E2, …
  evidence: readonly string[]
  // Fingerprints of the findings Rohan dismissed or rejected.
  held: ReadonlySet<string>
  newId: () => string
}

export type Dropped = { title: string; why: string }
export type AuditRead =
  | { kind: 'read'; summary: string; findings: Finding[]; held: number; dropped: Dropped[] }
  | { kind: 'unreadable'; why: 'no-block' | 'bad-json' | 'not-an-audit' }

// The last block tagged for Tea-cide in the reply, as JSON.
export const auditBlockOf = (reply: string): { kind: 'found'; value: unknown } | { kind: 'unreadable'; why: 'no-block' | 'bad-json' } => {
  const blocks = [...reply.matchAll(new RegExp(`\`\`\`${TEACIDE_BLOCK}[^\\n]*\\n([\\s\\S]*?)\\n\`\`\``, 'g'))]
  const last = blocks.at(-1)?.[1]
  if (last === undefined) return { kind: 'unreadable', why: 'no-block' }
  try {
    return { kind: 'found', value: JSON.parse(last) }
  } catch {
    // Written as a block but not as JSON: the audit is reported as failed.
    return { kind: 'unreadable', why: 'bad-json' }
  }
}

const alternativesOf = (value: unknown): Alternative[] =>
  (Array.isArray(value) ? value : [])
    .filter(isRaw)
    .map(a => ({ text: text(a.text, TEACIDE_LIMITS.shortChars), tradeoff: text(a.tradeoff, TEACIDE_LIMITS.shortChars) }))
    .filter(a => a.text !== '')
    .slice(0, TEACIDE_LIMITS.alternatives)

const perspectivesOf = (value: unknown): Perspective[] => (Array.isArray(value) ? PERSPECTIVES.filter(p => value.includes(p)) : [])

// What the finding may claim, given the screenshots it points to.
const honestOf = (kind: FindingKind, verification: Verification, evidence: string[]): { kind: FindingKind; verification: Verification } => {
  if (evidence.length > 0) return { kind, verification: verification === 'unseen' && isConfirmed(kind) ? 'partly' : verification }
  if (verification === 'code') return { kind, verification }

  return { kind: 'hypothesis', verification: 'unseen' }
}

type Checked = { ok: true; finding: Finding } | { ok: false; why: string }

export const findingOf = (raw: unknown, ctx: ReplyContext): Checked => {
  if (!isRaw(raw)) return { ok: false, why: 'not an object' }
  const title = text(raw.title, TEACIDE_LIMITS.shortChars)
  const place = text(raw.place, TEACIDE_LIMITS.shortChars)
  const wrong = text(raw.wrong, TEACIDE_LIMITS.textChars)
  const matters = text(raw.matters, TEACIDE_LIMITS.textChars)
  const change = text(raw.change, TEACIDE_LIMITS.textChars)
  const required = { title, place, wrong, matters, change } as const
  for (const [field, value] of Object.entries(required)) if (value === '') return { ok: false, why: `${field} is missing` }
  const category = oneOf(CATEGORIES, raw.category)
  const kind = oneOf(FINDING_KINDS, raw.kind)
  const severity = oneOf(SEVERITIES, raw.severity)
  const confidence = oneOf(CONFIDENCES, raw.confidence)
  const verification = oneOf(VERIFICATIONS, raw.verification)
  const enums = { category, kind, severity, confidence, verification } as const
  for (const [field, value] of Object.entries(enums)) if (value === null) return { ok: false, why: `${field} is ${JSON.stringify(raw[field] ?? null)}` }
  // Only labels the brief gave count; anything else points at nothing.
  const labels = new Map(ctx.evidence.map((id, i) => [evidenceLabel(i), id]))
  const evidence = [...new Set(texts(raw.evidence, TEACIDE_LIMITS.evidence, 8).map(label => labels.get(label.toUpperCase())).filter((id): id is string => id !== undefined))]
  const honest = honestOf(kind!, verification!, evidence)
  const points = POINTS.find(p => p === raw.points) ?? 2

  return {
    ok: true,
    finding: {
      id: ctx.newId(),
      auditId: ctx.auditId,
      title,
      place,
      category: category!,
      kind: honest.kind,
      severity: severity!,
      priority: oneOf(PRIORITIES, raw.priority) ?? 'mid',
      confidence: confidence!,
      verification: honest.verification,
      wrong,
      expected: text(raw.expected, TEACIDE_LIMITS.textChars),
      matters,
      why: text(raw.why, TEACIDE_LIMITS.textChars),
      change,
      because: text(raw.because, TEACIDE_LIMITS.textChars),
      alternatives: alternativesOf(raw.alternatives),
      evidence,
      steps: texts(raw.steps, TEACIDE_LIMITS.listItems, TEACIDE_LIMITS.shortChars),
      sources: texts(raw.sources, TEACIDE_LIMITS.listItems, TEACIDE_LIMITS.shortChars),
      cause: text(raw.cause, TEACIDE_LIMITS.textChars) || null,
      difficulty: oneOf(DIFFICULTIES, raw.difficulty) ?? 'medium',
      points,
      risks: texts(raw.risks, TEACIDE_LIMITS.listItems, TEACIDE_LIMITS.shortChars),
      criteria: texts(raw.criteria, TEACIDE_LIMITS.listItems, TEACIDE_LIMITS.shortChars),
      // A test is for a confirmed defect only; a preference or a guess gets none.
      test: isConfirmed(honest.kind) ? text(raw.test, TEACIDE_LIMITS.textChars) || null : null,
      perspectives: perspectivesOf(raw.perspectives),
      status: 'open',
      decided: null,
      note: null,
    },
  }
}

export const auditOfReply = (reply: string, ctx: ReplyContext): AuditRead => {
  const block = auditBlockOf(reply)
  if (block.kind === 'unreadable') return block
  const value = block.value
  if (!isRaw(value) || !Array.isArray(value.findings)) return { kind: 'unreadable', why: 'not-an-audit' }
  const findings: Finding[] = []
  const dropped: Dropped[] = []
  const seen = new Set<string>()
  let held = 0
  for (const raw of value.findings) {
    const checked = findingOf(raw, ctx)
    if (!checked.ok) {
      dropped.push({ title: isRaw(raw) ? text(raw.title, TEACIDE_LIMITS.shortChars) || 'untitled' : 'untitled', why: checked.why })
      continue
    }
    const print = fingerprintOf(checked.finding)
    // A finding marked down for made-up evidence is still the one Rohan held
    // back under the kind Tea-cide gave it.
    const kind = isRaw(raw) ? oneOf(FINDING_KINDS, raw.kind) : null
    const claimed = kind === null ? print : fingerprintOf({ ...checked.finding, kind })
    if (ctx.held.has(print) || ctx.held.has(claimed)) held += 1
    else if (seen.has(print)) dropped.push({ title: checked.finding.title, why: 'reported twice' })
    else {
      seen.add(print)
      findings.push(checked.finding)
    }
  }
  const limit = findingLimitOf(ctx.mode)
  for (const extra of findings.slice(limit)) dropped.push({ title: extra.title, why: `past the ${limit}-finding limit` })

  return { kind: 'read', summary: text(value.summary, TEACIDE_LIMITS.textChars), findings: findings.slice(0, limit), held, dropped }
}
