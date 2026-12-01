import type { Audit, Evidence, Finding, FindingStatus } from '../../../../shared/teacide'
import { AUDIT_MODES, CATEGORIES, CONFIDENCES, DIFFICULTIES, FINDING_KINDS, FINDING_STATUSES, PERSPECTIVES, PRIORITIES, SEVERITIES, TEACIDE_LIMITS, VERIFICATIONS } from '../../../../shared/teacide'

// Reading a realm's Tea-cide file back. Each audit and each finding is checked
// on its own: one that doesn't read is left out and the rest still load.

export type TeacideStore = { format: 1; tray: Evidence[]; audits: Audit[] }
export const emptyStore = (): TeacideStore => ({ format: 1, tray: [], audits: [] })

type Raw = Record<string, unknown>
const isRaw = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value)
const str = (value: unknown): value is string => typeof value === 'string'
const strs = (value: unknown): value is string[] => Array.isArray(value) && value.every(str)
const isIn = <T extends string>(list: readonly T[], value: unknown): value is T => list.includes(value as T)
const ID = /^[a-z]-[a-z0-9]{6,16}$/

export const isEvidence = (value: unknown): value is Evidence =>
  isRaw(value) && str(value.id) && ID.test(value.id) && str(value.path) && /^attachments\/[a-f0-9]{64}\.(png|jpg|gif|webp)$/.test(value.path) && str(value.label) && isIn(['file', 'paste', 'capture'] as const, value.source) && str(value.added)

export const isFinding = (value: unknown): value is Finding => {
  if (!isRaw(value)) return false
  const v = value
  const note = v.note === null || (isRaw(v.note) && str(v.note.id) && str(v.note.title))

  return (
    str(v.id) && ID.test(v.id) && str(v.auditId) && str(v.title) && v.title !== '' && str(v.place) &&
    isIn(CATEGORIES, v.category) && isIn(FINDING_KINDS, v.kind) && isIn(SEVERITIES, v.severity) && isIn(PRIORITIES, v.priority) &&
    isIn(CONFIDENCES, v.confidence) && isIn(VERIFICATIONS, v.verification) && isIn(DIFFICULTIES, v.difficulty) && isIn(FINDING_STATUSES, v.status) &&
    str(v.wrong) && str(v.expected) && str(v.matters) && str(v.why) && str(v.change) && str(v.because) &&
    Array.isArray(v.alternatives) && v.alternatives.every(a => isRaw(a) && str(a.text) && str(a.tradeoff)) &&
    strs(v.evidence) && strs(v.steps) && strs(v.sources) && strs(v.risks) && strs(v.criteria) &&
    (v.cause === null || str(v.cause)) && (v.test === null || str(v.test)) && typeof v.points === 'number' &&
    Array.isArray(v.perspectives) && v.perspectives.every(p => isIn(PERSPECTIVES, p)) &&
    (v.decided === null || str(v.decided)) && note
  )
}

const auditOf = (value: unknown): Audit | null => {
  if (!isRaw(value)) return null
  const v = value
  const isAudit =
    str(v.id) && ID.test(v.id) && isIn(AUDIT_MODES, v.mode) && str(v.area) && Array.isArray(v.perspectives) && v.perspectives.every(p => isIn(PERSPECTIVES, p)) &&
    Array.isArray(v.evidence) && str(v.started) && str(v.finished) && isIn(['done', 'failed', 'stopped'] as const, v.outcome) &&
    (v.error === null || str(v.error)) && str(v.summary) && Array.isArray(v.findings) && typeof v.held === 'number' && typeof v.dropped === 'number'
  if (!isAudit) return null

  return { ...(v as unknown as Audit), evidence: (v.evidence as unknown[]).filter(isEvidence), findings: (v.findings as unknown[]).filter(isFinding) }
}

// Throws when the file isn't a Tea-cide store at all, so it can be set aside.
export const storeOf = (value: unknown): TeacideStore => {
  if (!isRaw(value) || value.format !== 1 || !Array.isArray(value.tray) || !Array.isArray(value.audits)) throw new Error('not a Tea-cide store')

  return {
    format: 1,
    tray: value.tray.filter(isEvidence).slice(0, TEACIDE_LIMITS.tray),
    audits: value.audits.map(auditOf).filter((a): a is Audit => a !== null).slice(0, TEACIDE_LIMITS.audits),
  }
}

// One finding's status changed, the audits otherwise as they were.
export const withStatus = (audits: readonly Audit[], findingId: string, status: FindingStatus, at: string, note: Finding['note'] = null): { audits: Audit[]; finding: Finding | null } => {
  let changed: Finding | null = null
  const next = audits.map(audit => ({
    ...audit,
    findings: audit.findings.map(f => {
      if (f.id !== findingId) return f
      changed = { ...f, status, decided: status === 'open' ? null : at, note: status === 'sent' ? note : f.note }

      return changed
    }),
  }))

  return { audits: next, finding: changed }
}
