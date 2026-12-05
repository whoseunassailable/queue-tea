import type { ProjectRecord } from '../../../../../types'
import type { RealmRef } from '../../../../shared/engine_api'
import type { Host } from '../../../../../hooks/core/host/host'
import { backupPath, parseRecord, whyUnreadable } from '../../../../../hooks/shared/records/data/datasources/record_source'
import { projectsFolder } from '../../../core/constants'
import type { Logger } from '../../../core/logger'

export type Scanned =
  | { kind: 'readable'; key: string; file: string; record: ProjectRecord; modifiedAt: number }
  | { kind: 'unreadable'; key: string; file: string; name: string; reason: string; isNewer: boolean; canRestore: boolean; modifiedAt: number }

// A record's name: `<key>.json`. The `.bak`, `.lock`, `.tmp` and `.broken-*`
// files beside it end differently, and a name starting with . is a scratch one.
export const isRecordName = (name: string): boolean => name.endsWith('.json') && !name.startsWith('.')

export const keyOf = (name: string): string => name.slice(0, -'.json'.length)

// `<folder>-<6 hex>` back to the folder, for a record too broken to name itself.
const nameOf = (key: string): string => key.replace(/-[0-9a-f]{6}$/, '')

const canRestoreFrom = async (host: Host, file: string): Promise<boolean> => {
  const bak = backupPath(file)

  return (await host.exists(bak)) && parseRecord(await host.read(bak)) !== 'unreadable'
}

// One record. Whatever goes wrong stays with this project; the rest still load.
export const scanRecord = async (host: Host, folder: string, name: string, log: Logger): Promise<Scanned> => {
  const key = keyOf(name)
  const file = `${folder}/${name}`
  const unreadable = (reason: string, isNewer: boolean, canRestore: boolean, modifiedAt: number): Scanned => ({
    kind: 'unreadable',
    key,
    file,
    name: nameOf(key),
    reason,
    isNewer,
    canRestore,
    modifiedAt,
  })
  try {
    const modifiedAt = (await host.modifiedAt(file)) ?? 0
    const text = await host.read(file)
    const record = parseRecord(text)
    if (record !== 'unreadable') return { kind: 'readable', key, file, record, modifiedAt }
    const { reason, isNewer, parserError } = whyUnreadable(text)
    log.warn(parserError === undefined ? `record ${key} doesn't read` : `record ${key} doesn't read: ${parserError}`)

    return unreadable(reason, isNewer, !isNewer && (await canRestoreFrom(host, file)), modifiedAt)
  } catch (err) {
    log.error(`reading record ${key} failed`, err)

    return unreadable("it couldn't be read from disk", false, false, 0)
  }
}

// Every record, the last changed first.
export const scanRecords = async (host: Host, home: string, log: Logger): Promise<Scanned[]> => {
  const folder = projectsFolder(home)
  const names = (await host.list(folder)).filter(isRecordName).sort()
  const scanned = await Promise.all(names.map(name => scanRecord(host, folder, name, log)))

  return scanned.sort((a, b) => b.modifiedAt - a.modifiedAt)
}

// The records that read, and the realms of those that don't, for anything that
// adds records up: a total over only the ones that read would look like lost
// progress, so the screens say the totals are unknown while any are missing.
export const splitScanned = (scanned: Scanned[]): { readable: Extract<Scanned, { kind: 'readable' }>[]; unreadable: RealmRef[] } => ({
  readable: scanned.flatMap(s => (s.kind === 'readable' ? [s] : [])),
  unreadable: scanned.flatMap(s => (s.kind === 'unreadable' ? [{ key: s.key, name: s.name }] : [])),
})
