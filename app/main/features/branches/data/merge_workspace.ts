import { copyFile, lstat, realpath } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { dirname, join, relative, resolve, sep } from 'node:path'
import type { ConflictFile, MergeOperation, MergeWorkspace } from '../../../../shared/branches'
import { Refusal } from '../../../core/reply'
import type { TasksDeps } from '../../tasks/api/scope'
import { BRANCH_LIMITS, BRANCH_TEXT } from '../domain/constants'
import { checksPassed, discoverChecks, readChecks } from './checks_source'
import { isFile } from '../domain/git_rules'
import { ancestor, digest, gitIn, headOf } from './branch_source'
import { operationPath } from './operation_store'

export const workspacePath = (d: TasksDeps, op: MergeOperation) => join(operationPath(d, op.key, op.id), 'worktree')
type StageEntry = { mode: string; oid: string; stage: number; path: string }
export const conflictEntries = (text: string): StageEntry[] => text.split('\0').filter(Boolean).map(line => {
  const tab = line.indexOf('\t'); const [mode = '', oid = '', stage = ''] = line.slice(0, tab).split(' ')
  return { mode, oid, stage: Number(stage), path: line.slice(tab + 1) }
})
// Never follow a symlink (including a symlink in an ancestor folder) when
// writing a resolution. Git blobs can still be selected safely via the index.
export const safeResolutionPath = async (folder: string, path: string) => {
  if (!isFile(path)) throw new Refusal(BRANCH_TEXT.unsafePath)
  const root = await realpath(folder); const file = resolve(root, path)
  if (relative(root, file).startsWith('..')) throw new Refusal(BRANCH_TEXT.unsafePath)
  const parent = await realpath(dirname(file))
  if (parent !== root && !parent.startsWith(root + sep)) throw new Refusal(BRANCH_TEXT.unsafePath)
  try { if (!(await lstat(file)).isFile()) throw new Refusal(BRANCH_TEXT.unsafePath) } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err
  }
  return join(parent, file.slice(file.lastIndexOf('/') + 1))
}
// The files resolved in this merge that can go back to their conflict. Git
// keeps each one's sides in the index (resolve-undo) until the commit, so the
// conflict can be put back. Without that list nothing is offered, and the
// merge still reads.
const resolvedIn = async (d: TasksDeps, path: string, conflicts: ConflictFile[]): Promise<string[]> => {
  try {
    const names = conflictEntries(await gitIn(d, path)(['ls-files', '--resolve-undo', '-z'])).map(e => e.path)
    return [...new Set(names)].filter(name => isFile(name) && !conflicts.some(f => f.path === name)).sort()
  } catch (err) {
    d.log.warn(`Resolved files unavailable: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}`)
    return []
  }
}
// The files a merge of `source` into `target` would conflict in, worked out
// without touching a folder: [] when it merges clean, null when this git can't
// tell (merge-tree --write-tree needs git 2.38) or the merge can't be worked out.
// The answer for two commits never changes, and a review rereads every second,
// so each pair is worked out once.
const previews = new Map<string, string[]>()
export const mergePreview = async (d: TasksDeps, root: string, target: string, source: string): Promise<string[] | null> => {
  const key = `${root}\0${target}\0${source}`
  const known = previews.get(key)
  if (known !== undefined) return known
  try {
    const r = await d.host.run(['git', '--no-optional-locks', 'merge-tree', '-z', '--write-tree', '--name-only', '--no-messages', target, source], root)
    if (r.exitCode !== 0 && r.exitCode !== 1) { d.log.warn(`Merge preview unavailable (${r.exitCode}): ${r.stderr}`); return null }
    const files = r.exitCode === 0 ? [] : [...new Set(r.stdout.split('\0').slice(1).filter(Boolean))].filter(isFile)
    if (previews.size >= BRANCH_LIMITS.previews) previews.delete(previews.keys().next().value!)
    previews.set(key, files)
    return files
  } catch (err) {
    d.log.warn(`Merge preview unavailable: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}`)
    return null
  }
}
// The folder a file goes back into, checked the way safeResolutionPath checks
// one: inside the merge folder, through no symlink. A file git removed may have
// taken its folder with it, so the nearest folder that still exists is checked.
export const safeRestorePath = async (folder: string, path: string) => {
  try {
    return await safeResolutionPath(folder, path)
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err
  }
  const root = await realpath(folder)
  for (let dir = dirname(resolve(root, path)); dir !== root && dir.startsWith(root + sep); dir = dirname(dir)) {
    const stat = await lstat(dir).catch((err: NodeJS.ErrnoException) => { if (err.code === 'ENOENT') return null; throw err })
    if (stat === null) continue
    // A symlink or a file where the folder was: never write through it.
    if (!stat.isDirectory()) throw new Refusal(BRANCH_TEXT.unsafePath)
    const real = await realpath(dir)
    if (real !== root && !real.startsWith(root + sep)) throw new Refusal(BRANCH_TEXT.unsafePath)
    break
  }
  return resolve(root, path)
}
export const workspaceOf = async (d: TasksDeps, root: string, saved: MergeOperation): Promise<MergeWorkspace> => {
  const op = { ...saved }; const path = workspacePath(d, op)
  if (!(await d.host.exists(path)) || op.stage === 'abandoned') return { operation: op, conflicts: [], diff: '', truncated: false, approval: null }
  const git = gitIn(d, path)
  const head = (await git(['rev-parse', 'HEAD'])).trim()
  // Recover a committed result before issuing another commit. A user hook may
  // amend the merge, so verify its parents, not an assumed commit identifier.
  if (['committing', 'applying', 'merged'].includes(op.stage) && head !== op.targetHead) {
    const parents = (await git(['show', '-s', '--format=%P', head])).trim().split(' ')
    if (parents[0] !== op.targetHead || parents[1] !== op.sourceHead || parents.length !== 2) throw new Refusal(BRANCH_TEXT.stale)
    op.commit = head
    op.message = (await git(['show', '-s', '--format=%B', head])).trimEnd()
    op.stage = await ancestor(d, root, head, await headOf(d, root, op.target)) ? 'merged' : 'applying'
  }
  const entries = conflictEntries(await git(['ls-files', '-u', '-z']))
  const conflicts: ConflictFile[] = []
  for (const name of [...new Set(entries.map(e => e.path))]) {
    const parts = entries.filter(e => e.path === name)
    let editable = parts.every(p => p.mode === '100644' || p.mode === '100755')
    const texts = await Promise.all([1, 2, 3].map(async stage => {
      const entry = parts.find(p => p.stage === stage)
      if (!entry) return null
      const size = Number(await git(['cat-file', '-s', entry.oid]))
      if (size > BRANCH_LIMITS.conflict) { editable = false; return null }
      const text = await git(['cat-file', 'blob', entry.oid])
      if (text.includes('\0') || text.includes('\ufffd')) { editable = false; return null }
      return text
    }))
    let result: string | null = null
    if (editable) {
      try { result = await d.host.read(await safeResolutionPath(path, name)) } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') { editable = false; d.log.warn(`Conflict result unavailable: ${String(err)}`) }
      }
      if ((result?.length ?? 0) > BRANCH_LIMITS.conflict) { editable = false; result = null }
    }
    conflicts.push({ path: name, base: texts[0] ?? null, target: texts[1] ?? null, source: texts[2] ?? null, result, editable })
  }
  if (['preparing', 'conflicts', 'ready', 'committing'].includes(op.stage) && !op.commit) {
    const mergeHead = await d.host.run(['git', 'rev-parse', '-q', '--verify', 'MERGE_HEAD'], path)
    if (mergeHead.exitCode === 0 && mergeHead.stdout.trim() === op.sourceHead) op.stage = conflicts.length ? 'conflicts' : 'ready'
    else op.stage = 'failed'
  }
  const resolved = ['conflicts', 'ready'].includes(op.stage) && !op.commit ? await resolvedIn(d, path, conflicts) : []
  const diff = await git(['diff', '--no-ext-diff', '--no-textconv', op.targetHead, '--'])
  const unstaged = await git(['diff', '--no-ext-diff', '--no-textconv', '--'])
  let untracked = (await git(['ls-files', '--others', '--exclude-standard', '--directory', '-z'])).split('\0').filter(Boolean)
  // An explicitly prepared local installation is check input, not a source
  // edit. Tracked changes still invalidate approval; shared links do not get
  // this exception. Every run verifies the installation against the lock.
  for (const name of [...untracked]) {
    if (!/(^|\/)node_modules\/$/.test(name) || !isFile(name.slice(0, -1))) continue
    const file = resolve(path, name)
    if ((await lstat(file)).isDirectory() && (await realpath(file)).startsWith((await realpath(path)) + sep)) untracked = untracked.filter(p => p !== name)
  }
  const metadata = `${operationPath(d, op.key, op.id)}/dependencies.json`
  if (await d.host.exists(metadata)) {
    const links = JSON.parse(await d.host.read(metadata)) as { path: string; target: string }[]
    for (const link of links) {
      if (!isFile(link.path) || link.path.split('/').at(-1) !== 'node_modules' || !untracked.includes(link.path)) continue
      const file = resolve(path, link.path)
      if ((await lstat(file)).isSymbolicLink() && await realpath(file) === link.target) untracked = untracked.filter(p => p !== link.path)
    }
  }
  let tree: string | null = null
  if (!conflicts.length) {
    // write-tree refreshes the index cache. Use a private copy so simultaneous
    // UI reads cannot take the real index lock from a commit or another read.
    const original = (await git(['rev-parse', '--path-format=absolute', '--git-path', 'index'])).trim()
    const temporary = `${operationPath(d, op.key, op.id)}/index-${randomUUID()}`
    try {
      await copyFile(original, temporary)
      const result = await d.host.run(['env', `GIT_INDEX_FILE=${temporary}`, 'git', 'write-tree'], path)
      if (result.exitCode) throw new Error(`Reading prepared tree failed: ${result.stderr}`)
      tree = result.stdout.trim()
    } finally {
      for (const file of [temporary, temporary + '.lock']) {
        if ((await d.host.remove(file)).exitCode) d.log.warn('Could not remove a temporary review index')
      }
    }
  }
  const committedTree = op.commit ? (await git(['rev-parse', `${op.commit}^{tree}`])).trim() : null
  op.tree = tree
  const availableChecks = tree ? await discoverChecks(d, path, tree) : []
  const checks = await readChecks(d, op)
  const checksCurrent = tree !== null && checksPassed(checks, tree, availableChecks)
  return { availableChecks, checks, checksCurrent, operation: op, conflicts, resolved, diff: diff.slice(0, BRANCH_LIMITS.diff), truncated: diff.length > BRANCH_LIMITS.diff,
    approval: (op.stage === 'ready' || op.stage === 'applying') && tree && !unstaged && !untracked.length && (!committedTree || committedTree === tree) ? digest(op.id + op.sourceHead + op.targetHead + tree + (op.commit ?? '')) : null }
}
