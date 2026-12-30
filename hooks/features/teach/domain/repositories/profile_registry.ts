import type { Activation, Hash, Profile } from '../entities/records'
import type { Result } from '../entities/teach_error'

// The approvals and rollbacks of each Realm and role, which say what profile
// is in use. Entries are only ever added. Infrastructure failures throw; a
// refusal, or a stored record that no longer reads, comes back as an error.
export type ProfileRegistry = {
  // Oldest first; empty when nothing was ever approved.
  history: (realm: string, role: string) => Promise<Result<Activation[]>>
  // Holds the Realm's lock while decide reads the history and answers with the
  // next entry, then saves it in one write. A refusal saves nothing.
  append: (realm: string, role: string, decide: (history: readonly Activation[]) => Promise<Result<Activation>>) => Promise<Result<Activation>>
  // The stored profile with this content hash.
  profile: (realm: string, hash: Hash) => Promise<Result<Profile> | null>
}
