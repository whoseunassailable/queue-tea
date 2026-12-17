import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { access, mkdir, mkdtemp, readFile, realpath, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { Host } from '../../../hooks/core/host/host'
import { Refusal } from './reply'
import { BRANCH_TEXT, operationsFolder } from '../features/branches/domain/constants'
import { withBranchLock } from '../features/branches/data/operation_store'
import type { TasksDeps } from '../features/tasks/api/scope'
import { LOCK_STALE_MS } from './constants'
import { LockBusy, withFolderLock, type LockDeps } from './folder_lock'
import { createLogger } from './logger'
import { nodeHost } from './node_host'

// Real folders in a disposable home. The host only counts its sleeps, so a
// test can tell "refused at once" from "waited, then refused".
let home: string; let folder: string; let d: LockDeps; let sleeps: number; let logged: string[]

const lock = () => join(folder, 'operation.lock')
const recovery = () => join(folder, 'recovery.lock')
const isThere = (path: string) => access(path).then(() => true, () => false)
const deadPid = async () => { const child = spawn(process.execPath, ['-e', '']); await once(child, 'exit'); return child.pid! }
// A lock left by an owner: its folder, and its pid when it got that far.
const leave = async (pid: number | null) => { await mkdir(lock(), { recursive: true }); if (pid !== null) await writeFile(join(lock(), 'pid'), String(pid)) }
const age = (path: string, ms: number) => { const at = new Date(Date.now() - ms); return utimes(path, at, at) }
const took = (waitMs = 0) => withFolderLock(d, folder, waitMs, async tookOver => tookOver)

beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-lock-')))
  folder = join(home, 'locked')
  sleeps = 0; logged = []
  const log = createLogger('dev', line => logged.push(line))
  const real = nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' }))
  const host: Host = { ...real, sleep: async ms => { sleeps += 1; await real.sleep(ms) } }
  d = { host, log }
})
afterEach(() => rm(home, { recursive: true, force: true }))

describe('taking a free folder', () => {
  it('runs the work, says nothing was taken over and lets go afterwards', async () => {
    expect(await took()).toBe(false)
    expect(await isThere(lock())).toBe(false)
  })

  it('writes this process as the owner while the work runs', async () => {
    const owner = await withFolderLock(d, folder, 0, () => readFile(join(lock(), 'pid'), 'utf8'))
    expect(owner).toBe(String(process.pid))
  })

  it('lets go when the work throws, and passes the error on', async () => {
    await expect(withFolderLock(d, folder, 0, async () => { throw new Error('work failed') })).rejects.toThrow('work failed')
    expect(await isThere(lock())).toBe(false)
    expect(await took()).toBe(false)
  })
})

describe('a live owner', () => {
  it('refuses at once when the caller does not wait', async () => {
    await leave(process.ppid)
    await expect(took(0)).rejects.toBeInstanceOf(LockBusy)
    expect(sleeps).toBe(0)
    expect(await readFile(join(lock(), 'pid'), 'utf8')).toBe(String(process.ppid))
  })

  it('waits as long as asked, then refuses and leaves the owner its lock', async () => {
    await leave(process.ppid)
    const started = Date.now()
    await expect(took(200)).rejects.toBeInstanceOf(LockBusy)
    expect(Date.now() - started).toBeGreaterThanOrEqual(200)
    expect(sleeps).toBeGreaterThan(0)
    expect(await readFile(join(lock(), 'pid'), 'utf8')).toBe(String(process.ppid))
  })

  it('gets the folder once the owner lets go within the wait', async () => {
    await leave(process.ppid)
    setTimeout(() => void rm(lock(), { recursive: true, force: true }), 100)
    expect(await took(2_000)).toBe(false)
  })
})

describe('a lock its owner left behind', () => {
  it('is taken over when its owner has exited', async () => {
    await leave(await deadPid())
    expect(await took()).toBe(true)
    expect(await isThere(lock())).toBe(false)
    expect(await isThere(recovery())).toBe(false)
  })

  it('is taken over when it names this process but this process does not hold it', async () => {
    await leave(process.pid)
    expect(await took()).toBe(true)
  })

  it('is taken over when it has no owner and has not changed for longer than the stale time', async () => {
    await leave(null)
    await age(lock(), LOCK_STALE_MS + 5_000)
    expect(await took()).toBe(true)
  })

  it('is busy when it has no owner but changed within the stale time, as an owner may still be writing its pid', async () => {
    await leave(null)
    await age(lock(), LOCK_STALE_MS - 5_000)
    await expect(took()).rejects.toBeInstanceOf(LockBusy)
    expect(await isThere(lock())).toBe(true)
  })

  it('is taken over when its pid file was left empty and it has not changed for longer than the stale time', async () => {
    await leave(null)
    await writeFile(join(lock(), 'pid'), '')
    await age(lock(), LOCK_STALE_MS + 5_000)
    expect(await took()).toBe(true)
  })

  it('is busy when its pid file holds no number and is still fresh', async () => {
    await leave(null)
    await writeFile(join(lock(), 'pid'), 'not a pid')
    await expect(took()).rejects.toBeInstanceOf(LockBusy)
  })
})

describe('a recovery lock left behind', () => {
  it('is cleared once older than the stale time; that caller is still refused and the next one takes over', async () => {
    await leave(await deadPid())
    await mkdir(recovery())
    await age(recovery(), LOCK_STALE_MS + 5_000)
    await expect(took()).rejects.toBeInstanceOf(LockBusy)
    expect(await isThere(recovery())).toBe(false)
    expect(await took()).toBe(true)
  })

  it('is cleared within one waiting call, which then takes the dead lock over', async () => {
    await leave(await deadPid())
    await mkdir(recovery())
    await age(recovery(), LOCK_STALE_MS + 5_000)
    expect(await took(1_000)).toBe(true)
  })

  it('is kept while younger than the stale time, as another process may be recovering', async () => {
    await leave(await deadPid())
    await mkdir(recovery())
    await expect(took()).rejects.toBeInstanceOf(LockBusy)
    expect(await isThere(recovery())).toBe(true)
    expect(await isThere(lock())).toBe(true)
  })
})

describe('callers in the same process', () => {
  it('refuses a second caller at once while the first holds the folder', async () => {
    await withFolderLock(d, folder, 0, async () => {
      await expect(took(0)).rejects.toBeInstanceOf(LockBusy)
    })
    expect(await took()).toBe(false)
  })

  it('runs waiting callers one after another, never two at once', async () => {
    let inside = 0; let most = 0; const order: number[] = []
    const work = (n: number) => withFolderLock(d, folder, 5_000, async () => {
      inside += 1; most = Math.max(most, inside)
      await new Promise(done => setTimeout(done, 20))
      order.push(n); inside -= 1
    })
    await Promise.all([1, 2, 3, 4, 5].map(work))
    expect(most).toBe(1)
    expect(order.sort()).toEqual([1, 2, 3, 4, 5])
    expect(await isThere(lock())).toBe(false)
  })

  // B reads A's pid, A lets go, and C takes the folder before B acts on what it read.
  it('never takes over a lock that another caller here took while it read the owner', async () => {
    const gate = () => { let open!: () => void; const shut = new Promise<void>(done => { open = done }); return { open, shut } }
    const soon = (shut: Promise<void>) => Promise.race([shut, new Promise(done => setTimeout(done, 300))])
    const aInside = gate(); const aGo = gate(); const bRead = gate(); const bGo = gate(); const cInside = gate()
    let step = ''
    const real = d.host
    d = { ...d, host: { ...real,
      read: async path => { const text = await real.read(path); if (step === 'b reads') { step = ''; bRead.open(); await bGo.shut } return text },
      remove: async path => { if (step === 'b removes') { step = ''; await soon(cInside.shut) } return real.remove(path) },
    } }
    let inside = 0; let most = 0
    const hold = (entered = () => {}, until: Promise<unknown> = new Promise(done => setTimeout(done, 50))) => async () => {
      inside += 1; most = Math.max(most, inside); entered(); await until; inside -= 1
    }
    const a = withFolderLock(d, folder, 0, hold(aInside.open, aGo.shut))
    await aInside.shut
    step = 'b reads'
    const b = withFolderLock(d, folder, 5_000, hold())
    await soon(bRead.shut)
    aGo.open(); await a
    step = 'b removes'; bGo.open()
    const c = withFolderLock(d, folder, 5_000, hold(cInside.open))
    await Promise.all([b, c])
    expect(most).toBe(1)
  })
})

describe('the branch lock built on it', () => {
  const KEY = 'demo-abc123'
  const deps = () => ({ ...d, home }) as unknown as TasksDeps
  const branchLock = () => join(operationsFolder(home, KEY), 'operation.lock')

  it('refuses with the busy message while another process holds it', async () => {
    await mkdir(branchLock(), { recursive: true }); await writeFile(join(branchLock(), 'pid'), String(process.ppid))
    const answer = withBranchLock(deps(), KEY, async () => 'ran')
    await expect(answer).rejects.toBeInstanceOf(Refusal)
    await expect(answer).rejects.toThrow(BRANCH_TEXT.busy)
  })

  it('refuses a second branch operation in the same process with the busy message', async () => {
    const inner = await withBranchLock(deps(), KEY, () => withBranchLock(deps(), KEY, async () => 'ran').catch((err: Error) => err.message))
    expect(inner).toBe(BRANCH_TEXT.busy)
  })

  it('takes over a lock whose owner has exited and runs the operation', async () => {
    await mkdir(branchLock(), { recursive: true }); await writeFile(join(branchLock(), 'pid'), String(await deadPid()))
    expect(await withBranchLock(deps(), KEY, async () => 'ran')).toBe('ran')
    expect(await isThere(branchLock())).toBe(false)
  })

  it('passes an operation error on unchanged and lets go', async () => {
    await expect(withBranchLock(deps(), KEY, async () => { throw new Error('git failed') })).rejects.toThrow('git failed')
    expect(await isThere(branchLock())).toBe(false)
  })
})
