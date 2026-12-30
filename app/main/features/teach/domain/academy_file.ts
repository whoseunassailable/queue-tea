import { EVIDENCE_ID_DIGITS, EVIDENCE_ID_PREFIX } from '../../../../../hooks/features/teach/domain/constants/evidence_text'
import type { Evidence, Experiment, Hash, Kind, Lesson, Policy, Profile, Receipt, RecordOf, Scores, TeachRecord } from '../../../../../hooks/features/teach/domain/entities/records'
import { parseRecord } from '../../../../../hooks/features/teach/domain/services/parse'
import { reviewComparison } from '../../../../../hooks/features/teach/domain/services/review'
import { looksSecret } from './secrets'

const FORMAT = 'queue-tea-academy'

export type AcademyFileAbout = { realm: string; name: string; exported: string; damaged: number; reasons: Record<string, string> }

// One realm's records in one file, one record to a line.
export const academyText = (about: AcademyFileAbout, records: readonly TeachRecord[]): string =>
  `${JSON.stringify({ format: FORMAT, version: 1, ...about }).slice(0, -1)},"records":[\n${records.map(r => JSON.stringify(r)).join(',\n')}\n]}\n`

// One finished real comparison and everything it stands on.
export type FiledComparison = {
  evidence: Evidence[]
  lessons: Lesson[]
  baseline: Profile
  candidate: Profile
  policy: Policy
  experiment: Experiment
  receipt: Receipt
  scores: Scores
}
export type FileProblem = 'not-academy' | 'other-realm' | 'damaged' | 'secret' | 'none'

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
export const idOf = (prefix: string, hash: Hash): string => prefix + hash.slice('sha256:'.length, 'sha256:'.length + EVIDENCE_ID_DIGITS)

// Finds the finished real comparisons in an Academy's file. Each one is read
// again from nothing, as an approval would read it, so a changed number, a
// missing part or a run for another realm is refused and the whole file with
// it. Practice runs and anything no real comparison needs are left out.
export const comparisonsIn = (text: string, realm: string): { ok: true; value: FiledComparison[] } | { ok: false; problem: FileProblem } => {
  const no = (problem: FileProblem) => ({ ok: false, problem }) as const
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    // Any file at all can be picked.
    return no('not-academy')
  }
  if (!isObject(file) || file.format !== FORMAT || file.version !== 1 || !Array.isArray(file.records)) return no('not-academy')
  if (file.realm !== realm) return no('other-realm')
  const records: unknown[] = file.records
  const all = <K extends Kind>(kind: K): RecordOf<K>[] | null => {
    const read = records.filter(r => isObject(r) && r.kind === kind).map(r => parseRecord(r, realm, kind))

    return read.every(r => r.ok) ? read.map(r => r.value) : null
  }
  const [evidence, lessons, profiles, policies, experiments, receipts, scores] =
    [all('evidence'), all('lesson'), all('profile'), all('policy'), all('experiment'), all('receipt'), all('scores')]
  if (!evidence || !lessons || !profiles || !policies || !experiments || !receipts || !scores) return no('damaged')

  const found: FiledComparison[] = []
  for (const experiment of experiments.filter(e => e.provenance !== 'synthetic' && e.state === 'finished')) {
    const baseline = profiles.find(p => p.hash === experiment.baseline)
    const candidate = profiles.find(p => p.hash === experiment.candidate)
    const policy = policies.find(p => p.hash === experiment.evaluator.policy)
    const receipt = receipts.find(r => r.experiment === experiment.id && r.manifest === experiment.hash)
    const sheet = scores.find(s => s.receipt === receipt?.hash)
    if (!baseline || !candidate || !policy || !receipt || !sheet) return no('damaged')
    const taught = candidate.lessons.map(hash => lessons.find(l => l.hash === hash))
    const own = taught.filter((l): l is Lesson => l !== undefined)
    const sources = [...new Set(own.flatMap(l => l.sources))].map(id => evidence.find(e => e.id === id))
    const cited = sources.filter((e): e is Evidence => e !== undefined)
    // An evidence id is worked out from its text, so a lesson can't come to cite something else here.
    if (own.length !== taught.length || cited.length !== sources.length || cited.some(e => e.id !== idOf(EVIDENCE_ID_PREFIX, e.hash))) return no('damaged')
    const review = reviewComparison(realm, { experiment, policy, baseline, candidate, lessons: own, receipt, scores: sheet })
    // A receipt that claims more than its own rows, or its evaluator, can show is not one a run leaves.
    if (!review.ok || review.value.outcome !== receipt.outcome) return no('damaged')
    if (cited.some(e => looksSecret(e.text)) || own.some(l => looksSecret([l.trigger, l.text, l.counterexample, l.reviewWhen].join('\n')))) return no('secret')
    found.push({ evidence: cited, lessons: own, baseline, candidate, policy, experiment, receipt, scores: sheet })
  }

  return found.length === 0 ? no('none') : { ok: true, value: found }
}
