import type { Host } from '../../../hooks/core/host/host'
import { LOCK_RETRY_MS, LOCK_STALE_MS } from './constants'
import type { Logger } from './logger'

// Another writer holds the folder's lock and didn't let go in time.
export class LockBusy extends Error {}

export type LockDeps = { host: Host; log: Logger }

// Folders a caller in this process holds or is taking. It is claimed before
// any disk step, so callers here take turns in memory and never race on disk.
const held = new Set<string>()

const olderThanStale = async (d: LockDeps, path: string): Promise<boolean> => {
  const at = await d.host.modifiedAt(path)

  return at !== null && Date.now() - at > LOCK_STALE_MS
}

const ownerGone = async (d: LockDeps, lock: string): Promise<boolean> => {
  let pid = NaN
  try {
    pid = Number(await d.host.read(`${lock}/pid`))
  } catch {
    // No owner written yet: one still writing it is live, one that crashed there is not, which the age tells.
  }
  if (!Number.isInteger(pid) || pid <= 0) return olderThanStale(d, lock)
  // The caller asking holds this process's claim, so a lock naming us was left by a release that failed.
  if (pid === process.pid) return true
  try {
    process.kill(pid, 0)

    return false
  } catch (err) {
    // EPERM is a live process we may not signal.
    return (err as NodeJS.ErrnoException).code === 'ESRCH'
  }
}

type Take = 'taken' | 'took-over' | 'busy'

const takeOnDisk = async (d: LockDeps, folder: string): Promise<Take> => {
  const lock = `${folder}/operation.lock`
  if ((await d.host.makeDir(lock)).exitCode === 0) return 'taken'
  const recovery = `${folder}/recovery.lock`
  if ((await d.host.makeDir(recovery)).exitCode) {
    // shortcut: two processes clearing the same stranded recovery lock in one instant can both pass it; a lock held by the OS would close that.
    if (await olderThanStale(d, recovery)) await d.host.removeDir(recovery)

    return 'busy'
  }
  try {
    // Re-read under the recovery lock, so two processes never both remove a dead lock and release the other's new one.
    if (!(await ownerGone(d, lock))) return 'busy'
    await d.host.remove(`${lock}/pid`)
    if ((await d.host.removeDir(lock)).exitCode) return 'busy'
  } finally {
    if ((await d.host.removeDir(recovery)).exitCode) d.log.warn(`Could not release the recovery lock in ${folder}`)
  }

  return (await d.host.makeDir(lock)).exitCode === 0 ? 'took-over' : 'busy'
}

const tryTake = async (d: LockDeps, folder: string): Promise<Take> => {
  if (held.has(folder)) return 'busy'
  held.add(folder)
  let got: Take = 'busy'
  try {
    got = await takeOnDisk(d, folder)

    return got
  } finally {
    if (got === 'busy') held.delete(folder)
  }
}

// Runs work while holding the folder's lock, across windows and processes.
// Making a folder is atomic; the owner's pid lets a dead owner's lock be taken
// over. waitMs 0 refuses at once; work is told whether it took a lock over.
export const withFolderLock = async <T>(d: LockDeps, folder: string, waitMs: number, work: (tookOver: boolean) => Promise<T>): Promise<T> => {
  if ((await d.host.makeDirs(folder)).exitCode) throw new Error(`creating ${folder} failed`)
  const until = Date.now() + waitMs
  let got = await tryTake(d, folder)
  while (got === 'busy' && Date.now() < until) {
    await d.host.sleep(LOCK_RETRY_MS)
    got = await tryTake(d, folder)
  }
  if (got === 'busy') throw new LockBusy(`${folder} is locked`)
  const lock = `${folder}/operation.lock`
  try {
    await d.host.write(`${lock}/pid`, String(process.pid))

    return await work(got === 'took-over')
  } finally {
    try {
      const removed = await d.host.remove(`${lock}/pid`)
      const dir = await d.host.removeDir(lock)
      if (removed.exitCode || dir.exitCode) d.log.warn(`Could not release the lock in ${folder}`)
    } finally {
      held.delete(folder)
    }
  }
}
