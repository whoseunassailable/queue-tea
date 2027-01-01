// The files of a realm's folder, or of the folder a quest works in. Every path
// is relative to that folder, with / between its parts, on every computer.

export type Place = { realm: string; questId: string | null }
export type FileEntry = { name: string; kind: 'folder' | 'file'; isIgnored: boolean }
export type FolderRead = { entries: FileEntry[]; isCut: boolean }

// stamp stands for the file's bytes as they were read: a save sends it back,
// so a file that changed meanwhile is never written over unseen.
export type FileRead =
  | { kind: 'text'; text: string; stamp: string; isReadOnly: boolean }
  | { kind: 'bytes'; data: string; bytes: number; stamp: string }
  | { kind: 'tooBig'; bytes: number; stamp: string }
export type FileSave =
  | { kind: 'saved'; stamp: string }
  // text is null for a file that is gone, and for one that is there but no text.
  | { kind: 'changed'; text: string | null; stamp: string | null; isGone: boolean }

export type SearchHit = { path: string; line: number; column: number; text: string }
export type SearchAsk = { text: string; isRegex: boolean; isCaseSensitive: boolean; isWholeWord: boolean }
export type SearchFound = { hits: SearchHit[]; isCut: boolean }

export type ChangeKind = 'added' | 'changed' | 'removed' | 'moved'
export type FileChange = { path: string; from: string | null; kind: ChangeKind; added: number | null; removed: number | null }
// base is what the changes are counted from: a quest's own base branch, or the
// last commit when the folder belongs to no quest.
export type PlaceChanges = { branch: string | null; base: string | null; files: FileChange[] }
export type FileSides = { before: string | null; after: string | null; isBinary: boolean }

// Picked lines of a file and what someone wants of them; the answer is the new
// lines and who wrote them. Nothing is written by asking.
export type RewriteAsk = { path: string; before: string; picked: string; after: string; wish: string }
export type Rewrite = { text: string; by: string }

// The folder the workspace is in, and whether a session is writing there now.
export type PlaceView = { folder: string; branch: string | null; isRepo: boolean; working: string | null }

export const FILE_LIMITS = { textBytes: 5_000_000, showBytes: 40_000_000, folderEntries: 5_000, names: 50_000, searchChars: 400 } as const
