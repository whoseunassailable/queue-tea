import type { Audit, Evidence, Finding, FindingDecision, FindingStatus, Perspective } from '../../../../shared/teacide'
import { approvedOf, FINDING_STATUSES, PERSPECTIVES, PRIORITIES, SEVERITIES, TEACIDE_LIMITS } from '../../../../shared/teacide'
import { t } from '../../../l10n/en'

// What the audit form checks before anything goes to Tea-cide, and how the
// workspace orders and walks through what came back.

export const areaError = (area: string): string | undefined => (area.trim().length > TEACIDE_LIMITS.areaChars ? t.teacide.areaLong(TEACIDE_LIMITS.areaChars) : undefined)

export const evidenceError = (picked: number): string | undefined => {
  if (picked === 0) return t.teacide.evidenceRequired
  if (picked > TEACIDE_LIMITS.evidence) return t.teacide.evidenceTooMany(TEACIDE_LIMITS.evidence)

  return undefined
}

// Perspectives stay in their fixed order, whatever order they were picked in.
export const toggled = (picked: readonly Perspective[], one: Perspective): Perspective[] => PERSPECTIVES.filter(p => (p === one ? !picked.includes(p) : picked.includes(p)))

// Most severe first, then most pressing; Tea-cide's own order breaks ties.
export const orderedOf = (findings: readonly Finding[]): Finding[] =>
  findings
    .map((finding, at) => ({ finding, at }))
    .sort((a, b) => SEVERITIES.indexOf(a.finding.severity) - SEVERITIES.indexOf(b.finding.severity) || PRIORITIES.indexOf(a.finding.priority) - PRIORITIES.indexOf(b.finding.priority) || a.at - b.at)
    .map(one => one.finding)

// The finding ↑ or ↓ moves to, staying put at either end.
export const steppedOf = (findings: readonly Finding[], id: string | null, by: 1 | -1): string | null => {
  if (findings.length === 0) return null
  const at = findings.findIndex(f => f.id === id)
  if (at === -1) return findings[0]!.id

  return findings[Math.min(findings.length - 1, Math.max(0, at + by))]!.id
}

// How many of an audit's findings sit in each status, in the statuses' own order.
export const statusCountsOf = (findings: readonly Finding[]): { status: FindingStatus; count: number }[] =>
  FINDING_STATUSES.map(status => ({ status, count: findings.filter(f => f.status === status).length })).filter(one => one.count > 0)

// The choices a finding offers: an open one can go any way, a decided one back
// to deciding, and a sent one is BrewQuest's now.
export const choicesOf = (finding: Finding): FindingDecision[] => (finding.status === 'open' ? ['approved', 'rejected', 'deferred', 'dismissed', 'investigate'] : finding.status === 'sent' ? [] : ['open'])

// The decision a key press asks for, when the finding offers it.
export const decisionOfKey = (finding: Finding, key: string): FindingDecision | null => choicesOf(finding).find(choice => t.teacide.decisionKeys[choice] === key.toLowerCase()) ?? null

export const approvedCount = (audits: readonly Audit[]): number => approvedOf(audits).length

// A finding's screenshots with the labels the brief gave them, E1 to E8.
export const shotsOf = (finding: Finding, audit: Audit): { shot: Evidence; label: string }[] =>
  finding.evidence.flatMap(id => {
    const at = audit.evidence.findIndex(e => e.id === id)

    return at === -1 ? [] : [{ shot: audit.evidence[at]!, label: `E${at + 1}` }]
  })
