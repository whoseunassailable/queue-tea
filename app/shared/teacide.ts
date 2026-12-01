import type { HelperDoing } from './engine_api'

// Tea-cide's audits and findings, as the engine keeps them and the window shows
// them. docs/tea-cide.md says what each field is for.

export const AUDIT_MODES = ['quick', 'critique'] as const
export type AuditMode = (typeof AUDIT_MODES)[number]

export const PERSPECTIVES = ['first-time', 'everyday', 'power', 'designer', 'product', 'accessibility', 'explorer'] as const
export type Perspective = (typeof PERSPECTIVES)[number]

export const CATEGORIES = ['visual', 'interaction', 'usability', 'product', 'accessibility', 'responsive'] as const
export type FindingCategory = (typeof CATEGORIES)[number]

// Confirmed defects first, then what is a matter of judgement, then a guess.
export const FINDING_KINDS = ['functional-defect', 'visual-defect', 'usability', 'product', 'preference', 'hypothesis'] as const
export type FindingKind = (typeof FINDING_KINDS)[number]
export const CONFIRMED_KINDS: readonly FindingKind[] = ['functional-defect', 'visual-defect']

export const SEVERITIES = ['critical', 'high', 'medium', 'low'] as const
export type Severity = (typeof SEVERITIES)[number]
export const PRIORITIES = ['high', 'mid', 'low'] as const
export type FindingPriority = (typeof PRIORITIES)[number]
export const CONFIDENCES = ['high', 'medium', 'low'] as const
export type Confidence = (typeof CONFIDENCES)[number]
// Seen in a screenshot, partly seen, not seen, or read from the code.
export const VERIFICATIONS = ['seen', 'partly', 'unseen', 'code'] as const
export type Verification = (typeof VERIFICATIONS)[number]
export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const
export type Difficulty = (typeof DIFFICULTIES)[number]
export const POINTS = [1, 2, 3, 5, 8] as const

// Rohan's decision on a finding. Sent is set only by sending it to BrewQuest.
export const FINDING_STATUSES = ['open', 'approved', 'rejected', 'deferred', 'dismissed', 'investigate', 'sent'] as const
export type FindingStatus = (typeof FINDING_STATUSES)[number]
export type FindingDecision = Exclude<FindingStatus, 'sent'>
export const FINDING_DECISIONS: readonly FindingDecision[] = FINDING_STATUSES.filter((s): s is FindingDecision => s !== 'sent')

// Where a screenshot came from. Phase 2's interaction adapter adds its own.
export type EvidenceSource = 'file' | 'paste' | 'capture'

// One screenshot, kept once by its content in the realm's notes vault.
export type Evidence = { id: string; path: string; label: string; source: EvidenceSource; added: string }

export type Alternative = { text: string; tradeoff: string }

export type Finding = {
  id: string
  auditId: string
  title: string
  place: string
  category: FindingCategory
  kind: FindingKind
  severity: Severity
  priority: FindingPriority
  confidence: Confidence
  verification: Verification
  wrong: string
  expected: string
  matters: string
  why: string
  change: string
  because: string
  alternatives: Alternative[]
  evidence: string[]
  steps: string[]
  sources: string[]
  cause: string | null
  difficulty: Difficulty
  points: number
  risks: string[]
  criteria: string[]
  test: string | null
  perspectives: Perspective[]
  status: FindingStatus
  decided: string | null
  note: { id: string; title: string } | null
}

export type AuditOutcome = 'done' | 'failed' | 'stopped'

export type Audit = {
  id: string
  mode: AuditMode
  area: string
  perspectives: Perspective[]
  evidence: Evidence[]
  started: string
  finished: string
  outcome: AuditOutcome
  error: string | null
  summary: string
  findings: Finding[]
  // Findings Tea-cide reported that matched one Rohan dismissed or rejected before.
  held: number
  // Findings whose answer didn't check out, left out with the reason logged.
  dropped: number
}

export type AuditSetup = { mode: AuditMode; area: string; perspectives: Perspective[]; evidence: string[] }

// What Tea-cide is doing in a realm's audit, for every window.
export type AuditProgress = { key: string; doing: HelperDoing | null; steps: number; done: boolean }

// A quest BrewQuest filed from a sent finding, as the realm's queue has it now.
export type FiledQuest = { id: string; title: string; state: 'queued' | 'current' | 'done' | 'removed' }

// filed: the quests each sent finding became, by finding id; a sent finding
// with none hasn't been filed yet.
export type TeacideView = { tray: Evidence[]; audits: Audit[]; running: boolean; setAside: string | null; filed: Record<string, FiledQuest[]> }

export const TEACIDE_LIMITS = {
  minutes: 10,
  evidence: 8,
  tray: 24,
  findings: 12,
  quickFindings: 6,
  audits: 30,
  areaChars: 600,
  labelChars: 80,
  textChars: 600,
  shortChars: 160,
  listItems: 6,
  alternatives: 3,
} as const

export const TEACIDE_BLOCK = 'tea-cide-audit'
export const TEACIDE_AGENT = 'queue-tea:tea-cide'
// The screenshot formats Claude Code reads as pictures.
export const TEACIDE_IMAGE_TYPES = ['png', 'jpg', 'gif', 'webp'] as const

export const isFindingDecision = (value: unknown): value is FindingDecision => FINDING_DECISIONS.includes(value as FindingDecision)
export const isConfirmed = (kind: FindingKind): boolean => CONFIRMED_KINDS.includes(kind)

// Two findings are the same when their kind and place match and their titles
// match once case, punctuation and spacing are set aside.
export const fingerprintOf = (f: Pick<Finding, 'kind' | 'place' | 'title'>): string => {
  const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

  return `${f.kind}|${plain(f.place)}|${plain(f.title)}`
}

export const approvedOf = (audits: readonly Audit[]): Finding[] => audits.flatMap(audit => audit.findings.filter(f => f.status === 'approved'))
