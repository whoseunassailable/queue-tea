import type { Difficulty, HelperId, Task } from '../../../../../types'
import { criteriaSetsOf } from '../../../../shared/backlog/domain/services/families'
import { routeHelpers } from '../../../../shared/records/domain/services/helper_policy'
import { recommendationsOf } from '../../../../shared/records/domain/services/helper_reports'
import type { Recommendation } from '../../../../shared/records/domain/services/helper_reports'

export const DIFFICULTIES: readonly Difficulty[] = ['light', 'medium', 'hard']

export type Block = { waitFor: string } | { reason: string }

export const withBlock = (t: Task, block: Block | undefined): Task =>
  block === undefined
    ? t
    : 'waitFor' in block
      ? { ...t, blockedBy: t.blockedBy.includes(block.waitFor) ? t.blockedBy : [...t.blockedBy, block.waitFor] }
      : { ...t, blockedReason: block.reason }

// The file a task log path names, or null when it would leave the project. One
// project's log never lands in another, however the path is written. A realm
// on a drive or a network share takes Windows rules; any other, POSIX rules.
export const logFileIn = (projectPath: string, logPath: string): string | null =>
  WINDOWS_ROOT.test(projectPath) ? windowsLogFileIn(projectPath, logPath) : posixLogFileIn(projectPath, logPath)

const posixLogFileIn = (projectPath: string, logPath: string): string | null => {
  const root = projectPath.replace(/\/+$/, '')
  const parts: string[] = []
  for (const part of (logPath.startsWith('/') ? logPath : `${root}/${logPath}`).split('/')) {
    if (part === '..') parts.pop()
    else if (part !== '' && part !== '.') parts.push(part)
  }
  const file = `/${parts.join('/')}`

  return file.startsWith(`${root}/`) ? file : null
}

// A drive (D:\, D:/) or a UNC share (\\).
const WINDOWS_ROOT = /^[a-z]:[\\/]|^\\\\/i
const WINDOWS_ABSOLUTE = /^[a-z]:[\\/]|^[\\/]{2}/i
const SEPARATORS = /[\\/]+/

// A Windows path's anchor (its drive, or its server and share) and what follows
// it; null for a device path (\\?\, \\.\) or a share missing a part.
const anchored = (path: string): { anchor: string; rest: string } | null => {
  if (/^[a-z]:[\\/]/i.test(path)) return { anchor: path.slice(0, 2), rest: path.slice(3) }
  const [server = '', share = '', ...rest] = path.slice(2).split(SEPARATORS)
  if (server === '' || share === '' || server === '?' || server === '.') return null

  return { anchor: `\\\\${server}\\${share}`, rest: rest.join('\\') }
}

// Folds a path's names onto folders. A `..` above the anchor, a colon (a
// drive-relative path or a stream) or a name Windows would trim (a trailing dot
// or space) gives null, since the file written would not be the file checked.
const walk = (folders: string[], rest: string): string[] | null => {
  const names = [...folders]
  for (const name of rest.split(SEPARATORS)) {
    if (name === '..') {
      if (names.pop() === undefined) return null
    } else if (name !== '' && name !== '.') {
      if (name.includes(':') || /[. ]$/.test(name)) return null
      names.push(name)
    }
  }

  return names
}

// Windows paths take either separator and ignore case, as NTFS does. The file
// keeps the realm's own spelling and is joined with backslashes.
const windowsLogFileIn = (projectPath: string, logPath: string): string | null => {
  const root = anchored(projectPath)
  const folders = root === null ? null : walk([], root.rest)
  if (root === null || folders === null) return null
  const absolute = WINDOWS_ABSOLUTE.test(logPath)
  const at = absolute ? anchored(logPath) : { anchor: root.anchor, rest: logPath }
  if (at === null || at.anchor.toLowerCase() !== root.anchor.toLowerCase()) return null
  const names = walk(absolute || /^[\\/]/.test(logPath) ? [] : folders, at.rest)
  const inside =
    names !== null && names.length > folders.length && folders.every((folder, i) => folder.toLowerCase() === names[i]?.toLowerCase())

  return inside ? [root.anchor, ...folders, ...names.slice(folders.length)].join('\\') : null
}

// The helper Claude must run before asking Rohan: Tea-DD first, then Commit
// Chai-n, of those the quest's route runs. A Quick change skips Tea-DD, since
// Claude runs its checks itself.
export const helperToRemind = (t: Task): HelperId | null => {
  const { run } = routeHelpers(t)

  return (['tea-dd', 'commit-chai-n'] as const).find(id => run.includes(id) && !t.helpers.ran.includes(id)) ?? null
}

// Claude's account of the acceptance criteria at the done question: one entry
// per criterion, in the brief's order, each saying whether it is met and what
// shows it. Writing the code is not evidence, so a call that leaves one out is
// turned back every time. The count must match too: answers are matched by
// position, so a stale list would shift every answer onto the wrong criterion.
export type CriteriaAnswer =
  | { kind: 'none' }
  | { kind: 'refused'; lines: string[]; given: number; missing: number[] }
  | { kind: 'answered'; total: number; unmet: { n: number; why: string }[] }

export const criteriaAnswer = (task: Task, tasks: Task[], answers: unknown): CriteriaAnswer => {
  const lines = criteriaSetsOf(task, tasks).flatMap(set => set.lines)
  if (lines.length === 0) return { kind: 'none' }
  const given = Array.isArray(answers) ? (answers as unknown[]) : []
  const read = lines.map((_, i) => entryOf(given[i]))
  const missing = read.flatMap((entry, i) => (entry === null ? [i + 1] : []))
  if (missing.length > 0 || given.length !== lines.length) return { kind: 'refused', lines, given: given.length, missing }

  return { kind: 'answered', total: lines.length, unmet: read.flatMap((entry, i) => (entry === null || entry.met ? [] : [{ n: i + 1, why: entry.evidence }])) }
}

// Claude's account of the helpers' recommendations at the done question: one
// entry per recommendation, in the brief's order, saying whether it was carried
// out and what shows it, or why not. Matched by position, like the criteria.
export type RecommendationAnswer =
  | { kind: 'none' }
  | { kind: 'refused'; recs: Recommendation[]; given: number; missing: number[] }
  | { kind: 'answered'; total: number; verdicts: { implemented: boolean; evidence: string }[] }

export const recommendationAnswer = (task: Task, answers: unknown): RecommendationAnswer => {
  const recs = recommendationsOf(task.helperReports)
  if (recs.length === 0) return { kind: 'none' }
  const given = Array.isArray(answers) ? (answers as unknown[]) : []
  const read = recs.map((_, i) => verdictEntryOf(given[i]))
  const missing = read.flatMap((entry, i) => (entry === null ? [i + 1] : []))
  if (missing.length > 0 || given.length !== recs.length) return { kind: 'refused', recs, given: given.length, missing }

  return { kind: 'answered', total: recs.length, verdicts: read.filter(entry => entry !== null) }
}

const verdictEntryOf = (value: unknown): { implemented: boolean; evidence: string } | null => {
  if (typeof value !== 'object' || value === null) return null
  const { implemented, evidence } = value as Record<string, unknown>

  return typeof implemented === 'boolean' && typeof evidence === 'string' && evidence.trim() !== '' ? { implemented, evidence: evidence.trim() } : null
}

const entryOf = (value: unknown): { met: boolean; evidence: string } | null => {
  if (typeof value !== 'object' || value === null) return null
  const { met, evidence } = value as Record<string, unknown>

  return typeof met === 'boolean' && typeof evidence === 'string' && evidence.trim() !== '' ? { met, evidence: evidence.trim() } : null
}
