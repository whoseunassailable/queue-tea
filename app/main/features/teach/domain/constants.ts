// One Realm's Tea-ch records, under the home folder.
export const teachFolder = (home: string, realm: string): string => `${home}/.queue-tea/teach/${realm}`

// How long a write waits for another writer, in this process or another, before giving up.
export const LOCK_WAIT_MS = 2_000

export const AUDIT_FILE = /^(\d{8})\.json$/
export const auditName = (seq: number): string => `${String(seq).padStart(8, '0')}.json`
