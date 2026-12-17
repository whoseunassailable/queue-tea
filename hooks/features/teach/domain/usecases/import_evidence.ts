import { EVIDENCE_ID_DIGITS, EVIDENCE_ID_PREFIX } from '../constants/evidence_text'
import type { Evidence } from '../entities/records'
import type { Result } from '../entities/teach_error'
import type { EvidenceRepo } from '../repositories/evidence_repo'
import { recordHash } from '../services/canonical'
import { previewImport, type Selection } from '../services/evidence_import'
import { seal } from '../services/parse'

export type ImportDeps = { evidence: EvidenceRepo; now: () => number }

// Imports one selection into a Realm exactly as previewImport shows it. The id
// comes from the content hash and the import time goes only into created, so
// the same selection again returns the record already stored, with its first
// id and created. Callers use the returned id. Never reads or changes the
// quest's record; store failures throw.
export const importEvidenceUseCase = async (d: ImportDeps, realm: string, selection: Selection): Promise<Result<Evidence>> => {
  const preview = previewImport(selection)
  if (!preview.ok) return preview
  const { provenance, source, text } = preview.value
  const fields = { version: 1, kind: 'evidence', realm, provenance, created: new Date(d.now()).toISOString(), source, text } as const
  // id and created are left out of the hash, so this is the hash seal gives.
  const hash = recordHash(fields)
  if (!hash.ok) return hash
  const id = EVIDENCE_ID_PREFIX + hash.value.slice('sha256:'.length, 'sha256:'.length + EVIDENCE_ID_DIGITS)
  const evidence = seal<'evidence'>({ ...fields, id })

  return evidence.ok ? d.evidence.add(evidence.value) : evidence
}
