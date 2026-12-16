import type { Evidence } from '../entities/records'
import type { Result } from '../entities/teach_error'

// Imports, deduplicates and fetches explicitly selected evidence in one Realm.
// Infrastructure failures throw; a refusal, or a stored record that no longer reads, comes back as an error.
export type EvidenceRepo = {
  // The same Realm and hash returns the record already stored.
  add: (evidence: Evidence) => Promise<Result<Evidence>>
  get: (realm: string, id: string) => Promise<Result<Evidence> | null>
}
