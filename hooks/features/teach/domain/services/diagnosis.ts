import { CAUSES, EVIDENCE_QUALITY, FACTS, ROUTES, RUNS, SEVERITIES } from '../constants/diagnosis'
import { BYTES, HASH_PATTERN, ID_PATTERN } from '../constants/limits'
import { type Hash, PROVENANCES, type Provenance } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import { utf8 } from './sha256'

export type Cause = (typeof CAUSES)[number]
export type Fact = (typeof FACTS)[number]
export type Severity = (typeof SEVERITIES)[number]
export type Route = (typeof ROUTES)[Cause] | 'verify'

// What one attempt's evidence establishes about a miss. A cause left out is unknown.
export type Attempt = {
  // The evidence record's id.
  evidence: string
  provenance: Provenance
  // A retry names the incident of the attempt it repeats, so it never counts as a new one.
  incident: string
  // The comparable task family, and the assertion missed in the rubric's words.
  family: string
  signature: string
  // null: the profile wasn't pinned.
  profile: Hash | null
  severity: Severity
  run: (typeof RUNS)[number]
  causes: Partial<Record<Cause, Fact>>
}

export type Diagnosis = Omit<Attempt, 'causes'> & {
  cause: Cause | 'unknown'
  // The other causes the evidence supports, then those it leaves open.
  alternatives: Cause[]
  route: Route
  // What a verification request asks to settle; empty unless the route is verify.
  verify: (Cause | 'verification')[]
}

// One recurring gap: lesson-route diagnoses of one family, signature and profile.
export type Cluster = {
  family: string
  signature: string
  profile: Hash | null
  causes: Cause[]
  alternatives: Cause[]
  // The rank keys: severity, incidents, quality, then cost. Each incident counts
  // at its weakest attempt, so a retry can lower them but never raise them.
  severity: Severity
  // Distinct incidents; attempts include retries.
  incidents: number
  attempts: number
  // The best provenance among the incidents.
  quality: Provenance
  // The cheapest cause among the incidents.
  cost: Cause
  evidence: string[]
}

const has = (list: readonly unknown[], v: unknown): boolean => list.includes(v)
const isName = (v: unknown): boolean => typeof v === 'string' && v.trim() !== '' && utf8(v).length <= BYTES.name

// An attempt comes from a person's review, never from a teacher, and every field is checked.
const CHECKS: Record<Exclude<keyof Attempt, 'causes'>, (v: unknown) => boolean> = {
  evidence: v => typeof v === 'string' && ID_PATTERN.test(v),
  provenance: v => has(PROVENANCES, v),
  incident: isName,
  family: isName,
  signature: isName,
  profile: v => v === null || (typeof v === 'string' && HASH_PATTERN.test(v)),
  severity: v => has(SEVERITIES, v),
  run: v => has(RUNS, v),
}
const isCauses = (v: unknown): v is Attempt['causes'] =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && Object.entries(v).every(([k, f]) => has(CAUSES, k) && has(FACTS, f))

const REPAIR = CAUSES.filter(c => ROUTES[c] === 'repair')

// The fixed decision table. A failed run, or a broken or unrelated check, is set
// aside whatever else is said. A miss is learned from only when an independent
// check established it and both of those are ruled out; then the first cause
// the evidence supports leads. Anything less is unknown and asks for a check.
export const diagnose = (attempt: Attempt): Result<Diagnosis> => {
  if (typeof attempt !== 'object' || attempt === null || Array.isArray(attempt)) return fail({ code: 'invalid_field', field: '$' })
  for (const [field, check] of Object.entries(CHECKS)) {
    if (!check(attempt[field as keyof typeof CHECKS])) return fail({ code: 'invalid_field', field })
  }
  if (!isCauses(attempt.causes)) return fail({ code: 'invalid_field', field: 'causes' })

  const { evidence, provenance, incident, family, signature, profile, severity, run, causes } = attempt
  const said = (c: Cause): Fact => causes[c] ?? 'unknown'
  const supported = CAUSES.filter(c => said(c) === 'yes')
  const open = CAUSES.filter(c => said(c) === 'unknown')
  // A run that failed with neither repair cause named is taken as the first one not ruled out.
  const repair = supported.find(c => ROUTES[c] === 'repair') ?? (run === 'invalid' ? REPAIR.find(c => said(c) !== 'no') : undefined)
  const lead = repair ?? (run === 'graded' && !open.some(c => ROUTES[c] === 'repair') ? supported[0] : undefined)

  return {
    ok: true,
    value: {
      evidence,
      provenance,
      incident,
      family,
      signature,
      profile,
      severity,
      run,
      cause: lead ?? 'unknown',
      alternatives: [...supported, ...open].filter(c => c !== lead),
      route: lead === undefined ? 'verify' : ROUTES[lead],
      // A graded miss with every cause ruled out still needs a general check.
      verify: lead !== undefined ? [] : run === 'graded' && open.length > 0 ? open : ['verification', ...open],
    },
  }
}

const severityRank = (s: Severity) => SEVERITIES.indexOf(s)
const qualityRank = (p: Provenance) => (EVIDENCE_QUALITY as readonly Provenance[]).indexOf(p)
const keyOf = (d: Pick<Diagnosis, 'family' | 'signature' | 'profile'>) => JSON.stringify([d.family, d.signature, d.profile])

// Groups lesson-route diagnoses by family, signature and profile, and ranks the
// groups by severity, distinct incidents and evidence quality, then the cheaper
// cause. Set-aside, unknown and held diagnoses never rank, and a retry or the
// same evidence twice never raises a rank. The input's order doesn't matter.
export const rankGaps = (diagnoses: readonly Diagnosis[]): Cluster[] => {
  const groups = new Map<string, Diagnosis[]>()
  for (const d of diagnoses) {
    if (d.route === 'lesson') groups.set(keyOf(d), [...(groups.get(keyOf(d)) ?? []), d])
  }
  const clusters = [...groups.values()].map((members): Cluster => {
    // A group is never empty.
    const { family, signature, profile } = members[0] as Diagnosis
    const causes = CAUSES.filter(c => members.some(m => m.cause === c))
    const byIncident = new Map<string, Diagnosis[]>()
    for (const m of members) byIncident.set(m.incident, [...(byIncident.get(m.incident) ?? []), m])
    // The best incident, each scored at its weakest attempt.
    const best = (score: (d: Diagnosis) => number) => Math.max(...[...byIncident.values()].map(ms => Math.min(...ms.map(score))))

    return {
      family,
      signature,
      profile,
      causes,
      alternatives: CAUSES.filter(c => !causes.includes(c) && members.some(m => m.alternatives.includes(c))),
      severity: SEVERITIES[best(m => severityRank(m.severity))] as Severity,
      incidents: byIncident.size,
      attempts: new Set(members.map(m => m.evidence)).size,
      quality: EVIDENCE_QUALITY[best(m => qualityRank(m.provenance))] as Provenance,
      // Cheaper scores higher, so the index is negated.
      cost: CAUSES[-best(m => -CAUSES.indexOf(m.cause as Cause))] as Cause,
      evidence: [...new Set(members.map(m => m.evidence))].sort(),
    }
  })

  return clusters.sort(
    (a, b) =>
      severityRank(b.severity) - severityRank(a.severity) ||
      b.incidents - a.incidents ||
      qualityRank(b.quality) - qualityRank(a.quality) ||
      CAUSES.indexOf(a.cost) - CAUSES.indexOf(b.cost) ||
      (keyOf(a) < keyOf(b) ? -1 : 1),
  )
}
