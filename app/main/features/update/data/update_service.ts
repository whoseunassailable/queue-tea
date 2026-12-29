import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { AppIdentity, AppUpdate, UpdateState } from '../../../../shared/update'
import { changedBuild } from '../../../../shared/update'
import { availableUpdate, queuePublished, readUpdate, updateFolder } from '../../../../tools/update_runner.mjs'
import type { PublishedRequest } from '../../../../tools/update_runner.mjs'
import type { Logger } from '../../../core/logger'
import { UPDATE_TEXT } from '../../../core/messages'

const sameRepository = (a: string, b: string | undefined) => !!b && (process.platform === 'win32'
  ? resolve(a).toLowerCase() === resolve(b).toLowerCase() : a === b)

// How long a look at main stands: the update control reads every two seconds.
const LOOK_MS = 15_000
const ACTIVE: readonly string[] = ['queued', 'checking', 'building', 'verifying', 'installing']
type Next = Awaited<ReturnType<typeof availableUpdate>>

// offersPulledMain: also offer a newer main no push announced, such as after a
// pull. Windows only: the Mac updates from its pushes.
type Deps = { running: AppIdentity; repository: string | undefined; enabled: boolean; offersPulledMain: boolean; tools: string; isBusy: () => Promise<boolean>; installed: () => Promise<AppIdentity | null>; restart: () => Promise<void>; log: Logger }
export const updateService = (d: Deps) => {
  let pending: PublishedRequest | null = null
  let looked: { at: number; next: Next | 'failed' } | null = null
  let offered: PublishedRequest | null = null
  const queue = async (request: PublishedRequest, retry = false) => {
    try {
      await queuePublished(request, { repository: d.repository, tools: d.tools, retry })
      pending = null
    } catch (err) {
      d.log.error('starting the acknowledged update failed', err)
      pending = request
    }
  }
  // A failing git logs once, not on every look, until a look works again.
  const lookAtMain = async (): Promise<Next | 'failed'> => {
    if (!d.offersPulledMain || !d.enabled || !d.repository) return null
    if (looked && Date.now() - looked.at < LOOK_MS) return looked.next
    let next: Next | 'failed'
    try {
      next = await availableUpdate(d.repository, d.running.commit)
    } catch (err) {
      if (looked?.next !== 'failed') d.log.error('looking for a newer main failed', err)
      next = 'failed'
    }
    looked = { at: Date.now(), next }
    return next
  }
  const read = async (): Promise<AppUpdate> => {
    const saved = d.enabled && !pending ? await readUpdate() : null
    let state: UpdateState = pending ? { phase: 'failed' as const, commit: pending.commit, detail: UPDATE_TEXT.startFailed } : saved && sameRepository(saved.repository, d.repository) ? saved : { phase: 'idle' as const, commit: null, detail: null }
    const installed = d.enabled ? await d.installed() : null
    // Windows stages the installer first. Only the new process proves it ran.
    if (state.phase === 'staged') {
      if (state.commit === d.running.commit) state = { ...state, phase: 'installed' }
      else if (state.commit !== installed?.commit) state = { ...state, phase: 'failed', detail: UPDATE_TEXT.startFailed }
    }
    // A later push's build never touches the installed app until it swaps in, so only that swap holds a restart back.
    const matchesStage = process.platform !== 'win32' || !saved || (sameRepository(saved.repository, d.repository) &&
      (saved.phase !== 'staged' || installed?.commit === saved.commit))
    const canRestart = matchesStage && changedBuild(d.running, installed) && !(await d.isBusy()) && state.phase !== 'installing'
    // Not a main that is installed, staged, building or failed already.
    const look = await lookAtMain()
    const next = look !== null && look !== 'failed' && installed?.commit !== look.commit && state.commit !== look.commit && !ACTIVE.includes(state.phase) ? look : null
    offered = next && { repo: next.repo, remote: next.remote, branch: next.branch, commit: next.commit }
    // A newer main supersedes a failed build: Update builds it, not the old commit again.
    if (next && state.phase === 'failed') state = { phase: 'idle', commit: null, detail: null }
    if (look === 'failed' && state.phase === 'idle') state = { ...state, detail: UPDATE_TEXT.lookFailed }
    return { running: d.running, installed, state, available: next && { version: next.version, commit: next.commit }, canRestart, canRetry: d.enabled && state.phase === 'failed' }
  }
  return {
    read,
    published: async (repo: string, remote: string, branch: string, commit: string) => {
      if (!d.enabled || !d.repository) return
      await queue({ repo, remote, branch, commit })
    },
    apply: async (): Promise<AppUpdate> => {
      const state = await read()
      // The button reads "Retry update" while a build failed, so a retry goes first; a restart here would drop an unsaved request.
      if (state.canRetry && d.repository) {
        const request: PublishedRequest = pending ?? JSON.parse(await readFile(join(updateFolder(), 'request.json'), 'utf8'))
        if (!pending && (!request.repository || !sameRepository(request.repository, d.repository))) throw new Error('The update request belongs to another repository.')
        await queue(request, true)
      } else if (state.canRestart) await d.restart()
      // A staged build restarts first; a newer main is offered again after.
      else if (state.available && offered) await queue(offered)
      return read()
    },
  }
}
