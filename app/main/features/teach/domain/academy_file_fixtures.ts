import { EVIDENCE_ID_PREFIX } from '../../../../../hooks/features/teach/domain/constants/evidence_text'
import type { TeachRecord, Unsealed } from '../../../../../hooks/features/teach/domain/entities/records'
import { recordHash } from '../../../../../hooks/features/teach/domain/services/canonical'
import { seal } from '../../../../../hooks/features/teach/domain/services/parse'
import { type Change, comparison } from '../../../../../tests/unit/teach/comparison'
import { EVIDENCE, EXPERIMENT, must, REALM } from '../../../../../tests/unit/teach/fixtures'
import { academyText, idOf } from './academy_file'

export const evidenceOf = (text = 'It gave a woodlouse twelve legs.', realm = REALM) => {
  const { id: _, ...words }: Unsealed<'evidence'> = { ...EVIDENCE, realm, provenance: 'observed', text }

  return must(seal<'evidence'>({ ...words, id: idOf(EVIDENCE_ID_PREFIX, must(recordHash(words))) }))
}
// What a run with an examiner leaves: good numbers it may not call qualified.
export const real = (change: Change = {}, evidence = evidenceOf()) => ({
  ...comparison({
    ...change, baseline: { realm: evidence.realm, ...change.baseline }, candidate: { realm: evidence.realm, ...change.candidate }, policy: { realm: evidence.realm, ...change.policy }, lesson: { realm: evidence.realm, sources: [evidence.id], ...change.lesson },
    experiment: { realm: evidence.realm, budget: { ...EXPERIMENT.budget, calls: 200 }, ...change.experiment },
    receipt: { realm: evidence.realm, provenance: 'observed', outcome: 'inconclusive', reason: 'evaluator-not-protected', ...change.receipt }, scores: { realm: evidence.realm, provenance: 'observed', ...change.scores },
  }),
  evidence,
})
export const recordsOf = ({ evidence, lessons, baseline, candidate, policy, experiment, receipt, scores }: ReturnType<typeof real>): TeachRecord[] => [evidence, ...lessons, baseline, candidate, policy, experiment, receipt, scores]
export const textOf = (records: readonly TeachRecord[], realm: string = REALM) => academyText({ realm, name: 'demo', exported: '2026-12-30T00:00:00Z', damaged: 0, reasons: {} }, records)
