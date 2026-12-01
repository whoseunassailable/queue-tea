import type { Host } from '../../../../../hooks/core/host/host'
import type { Logger } from '../../../core/logger'
import { emptyStore, storeOf } from '../domain/audit_shape'
import type { TeacideStore } from '../domain/audit_shape'

// One file a realm, beside BrewQuest's lessons: ~/.queue-tea/teacide/<key>.json.
// The screenshots themselves live in the realm's notes vault.
export const teacideFolder = (home: string): string => `${home}/.queue-tea/teacide`
const pathOf = (home: string, key: string) => `${teacideFolder(home)}/${key}.json`

export type StoreDeps = { host: Host; home: string; log: Logger; now: () => number }

// The realm's store, or a fresh one. A file that doesn't read is moved aside
// under a dated name, never overwritten, and its new name is returned.
export const readStore = async (d: StoreDeps, key: string): Promise<{ store: TeacideStore; setAside: string | null }> => {
  const path = pathOf(d.home, key)
  if (!(await d.host.exists(path))) return { store: emptyStore(), setAside: null }
  try {
    return { store: storeOf(JSON.parse(await d.host.read(path))), setAside: null }
  } catch (err) {
    const aside = `${path.slice(0, -'.json'.length)}.unreadable-${new Date(d.now()).toISOString().replace(/[:.]/g, '-')}.json`
    d.log.warn(`tea-cide store at ${path} didn't read, moving it to ${aside}: ${String(err)}`)
    const moved = await d.host.move(path, aside)
    if (moved.exitCode !== 0) throw new Error(`couldn't set aside ${path}: ${moved.stderr}`)

    return { store: emptyStore(), setAside: aside }
  }
}

// Written whole and then moved into place, so a crash leaves the old file.
export const writeStore = async (d: StoreDeps, key: string, store: TeacideStore): Promise<void> => {
  const made = await d.host.makeDirs(teacideFolder(d.home))
  if (made.exitCode !== 0) throw new Error(made.stderr)
  const path = pathOf(d.home, key)
  await d.host.write(`${path}.tmp`, `${JSON.stringify(store, null, 2)}\n`)
  const moved = await d.host.move(`${path}.tmp`, path)
  if (moved.exitCode !== 0) throw new Error(moved.stderr)
  d.log.debug(`tea-cide store written: ${path}`)
}
