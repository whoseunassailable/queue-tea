import type { CommitProposal, TaskStep } from '../../types'

// 'open' is a session that is open and idle; 'paused' is a quest in hand with no session open.
export type BranchState = 'queued' | 'working' | 'needsYou' | 'review' | 'open' | 'paused' | 'unobserved' | 'merged'
export type BranchTip = { id: string; title: string; branch: string; base: string | null; head: string | null; fork: string | null; merged: boolean; state: BranchState; latest: string | null; seenAt: number | null; changed: number | null; commits: number | null }
export type GraphCommit = { id: string; parents: string[]; message: string }
// `noRepository` says the realm's folder isn't a git repository, so there is nothing to draw.
export type BranchGraph = { at: number; integration: string; heads: { branch: string; head: string }[]; commits: GraphCommit[]; tasks: BranchTip[]; limited: boolean; noRepository?: true }
export type ChangedFile = { path: string; previous: string | null; status: string }
export type MergeEvent = { at: number; command: string; status: 'running' | 'succeeded' | 'failed'; output: string; finished?: number; exitCode?: number; truncated?: boolean }
export type MergeStage = 'preparing' | 'conflicts' | 'ready' | 'committing' | 'applying' | 'merged' | 'abandoned' | 'failed'
export type MergeOperation = {
  version: 1; id: string; key: string; taskId: string; source: string; target: string; sourceHead: string; targetHead: string;
  created: number; stage: MergeStage; tree: string | null; commit: string | null; message: string | null; events: MergeEvent[];
  published: { remote: string; at: number; commit: string } | null;
}
export type ConflictFile = { path: string; base: string | null; target: string | null; source: string | null; result: string | null; editable: boolean }
export type CheckChoice = { id: string; name: string; folder: string; command: string }
export type CheckRun = { id: string; checkId: string; name: string; command: string; tree: string; at: number; finished: number | null; owner: number; status: 'running' | 'succeeded' | 'failed' | 'cancelled' | 'interrupted' | 'setupRequired'; output: string; exitCode: number | null; truncated: boolean }
export type CommitProgress = { command: string; message: string; at: number; finished: number | null; status: 'running' | 'succeeded' | 'failed' | 'interrupted'; output: string; exitCode: number | null; truncated: boolean }
export type RunChecksRequest = { operationId: string; approval: string; checkIds: string[] }
// `resolved` is the files resolved in this merge that can still go back to
// their conflict, until the merge is committed.
export type MergeWorkspace = { availableChecks?: CheckChoice[]; checks?: CheckRun[]; checksCurrent?: boolean; operation: MergeOperation; conflicts: ConflictFile[]; resolved?: string[]; diff: string; truncated: boolean; approval: string | null }
// `step` is what the task is on now, or did last. `checks` are the latest run
// of each check from the in-app check runner, on the prepared merge.
export type BranchReview = {
  taskId: string; source: string; target: string; targets: string[]; sourceHead: string; targetHead: string; fingerprint: string;
  files: ChangedFile[]; diff: string; truncated: boolean; commits: GraphCommit[]; step: TaskStep | null; checks: CheckRun[];
  commitProgress?: CommitProgress | null; proposal?: CommitProposal | null; state: BranchState; blocked: string | null; merged: boolean; operation: MergeOperation | null; remotes: string[];
  // The files a merge into `target` would conflict in, worked out before one is
  // prepared: [] merges clean, null when it couldn't be worked out.
  preview?: string[] | null;
}
export type MergeRequest = { taskId: string; target: string; fingerprint: string; idleConfirmed: boolean }
export type CommitRequest = MergeRequest & { files: string[]; message: string }
export type ResolveRequest = { operationId: string; path: string; choice: 'base' | 'target' | 'source' | 'edited'; text?: string }
export type RestoreRequest = { operationId: string; path: string }
export type CompleteRequest = { operationId: string; approval: string; message: string; idleConfirmed: boolean }
export type PushPreview = { operationId: string; remote: string; branch: string; head: string; remoteHead: string | null; commits: GraphCommit[]; fingerprint: string }
// A quest's own folder on the Free space sheet. `held` names who is working
// there, and such a folder is never touched. Sizes are in bytes.
export type TaskFolder = {
  taskId: string; title: string; branch: string; path: string; bytes: number; freeable: number; folders: string[];
  held: 'current' | 'session' | null; merged: boolean; changed: ChangedFile[]; removable: boolean;
}
export type FolderSpace = { at: number; folders: TaskFolder[] }
