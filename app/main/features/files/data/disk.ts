import { createHash, randomBytes } from 'node:crypto'
import { access, chmod, constants, lstat, mkdir, open, readdir, readFile, realpath, rename, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'

import { FILE_LIMITS } from '../../../../shared/files'
import type { FileRead } from '../../../../shared/files'
import { flushFile } from '../../../core/node_host'
import { isInside, partsOf } from '../domain/safe_path'

const isWindows = process.platform === 'win32'
export const stampOf = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex')
const isMissing = (err: unknown): boolean => ['ENOENT', 'ENOTDIR'].includes((err as NodeJS.ErrnoException).code ?? '')

const slashed = (path: string): string => path.replaceAll('\\', '/')

// The path from the folder to where a file really is, or null when it's gone.
export const realPartsOf = async (folder: string, full: string): Promise<string | null> => {
  try {
    return slashed(relative(await realpath(folder), await realpath(full)))
  } catch (err) {
    if (isMissing(err)) return null
    throw err
  }
}

// The real place of a path inside the folder, or null when a link leads out.
// For something not there yet, its folder is what is checked.
export const placeIn = async (folder: string, parts: readonly string[]): Promise<string | null> => {
  const root = await realpath(folder)
  const path = join(folder, ...parts)
  let known = path
  for (;;) {
    try {
      const real = await realpath(known)
      // A link into git's own folder is refused as the folder itself is.
      return isInside(root, real, isWindows) && partsOf(slashed(relative(root, real))) !== null ? path : null
    } catch (err) {
      if (!isMissing(err)) throw err
      // A link to nowhere is there, though what it names isn't: writing to it
      // would make a file wherever it points.
      if (await lstat(known).then(() => true, () => false)) return null
      if (known === folder) throw err
      known = dirname(known)
    }
  }
}

export const readEntries = async (path: string): Promise<{ name: string; kind: 'folder' | 'file' }[]> => {
  const entries = await readdir(path, { withFileTypes: true })
  const kinds = await Promise.all(entries.map(async entry => {
    if (entry.isDirectory()) return 'folder' as const
    if (!entry.isSymbolicLink()) return 'file' as const
    // A link shows as what it leads to, or as a file when that is gone.
    return stat(join(path, entry.name)).then(found => (found.isDirectory() ? 'folder' as const : 'file' as const), () => 'file' as const)
  }))

  return entries.map((entry, i) => ({ name: entry.name, kind: kinds[i] ?? 'file' }))
}

// Text is what reads as UTF-8 and holds no zero byte.
export const textOf = (bytes: Uint8Array): string | null => {
  if (bytes.subarray(0, 8_000).includes(0)) return null
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch {
    return null
  }
}

export const readAny = async (path: string): Promise<FileRead | null> => {
  try {
    const found = await stat(path)
    if (!found.isFile()) return null
    if (found.size > FILE_LIMITS.showBytes) return { kind: 'tooBig', bytes: found.size, stamp: `${found.size}:${found.mtimeMs}` }
    const bytes = await readFile(path)
    const text = bytes.length > FILE_LIMITS.textBytes ? null : textOf(bytes)
    if (text === null) return { kind: 'bytes', data: bytes.toString('base64'), bytes: bytes.length, stamp: stampOf(bytes) }

    return { kind: 'text', text, stamp: stampOf(bytes), isReadOnly: await access(path, constants.W_OK).then(() => false, () => true) }
  } catch (err) {
    if (isMissing(err)) return null
    throw err
  }
}

// A virus scanner or a backup may hold the old file for a moment on Windows.
const HELD_WAITS_MS = isWindows ? [40, 120, 300, 700] : []
const putInPlace = async (from: string, to: string, check: () => Promise<void>): Promise<void> => {
  for (const wait of [...HELD_WAITS_MS, null]) {
    try {
      // Whoever held it may have written in it, so each try looks anew.
      await check()

      return await rename(from, to)
    } catch (err) {
      if (wait === null || !['EPERM', 'EACCES', 'EBUSY'].includes((err as NodeJS.ErrnoException).code ?? '')) throw err
      await new Promise(resolve => setTimeout(resolve, wait))
    }
  }
}

// Written beside the file, flushed, then put in its place, so a power cut
// leaves the old text or the new one. A link keeps being a link: what it leads
// to is what changes. expected is the stamp of what may be written over, null
// for nothing there; any other file by then stays, and this is thrown.
export class ChangedMeanwhile extends Error {}
export const writeWhole = async (path: string, text: string, expected?: string | null): Promise<string> => {
  const target = await realpath(path).catch(() => path)
  const waiting = join(dirname(target), `.${randomBytes(6).toString('hex')}.queue-tea-tmp`)
  const bytes = Buffer.from(text, 'utf8')
  const check = async () => {
    if (expected !== undefined && ((await readAny(target))?.stamp ?? null) !== expected) throw new ChangedMeanwhile(`${target} changed`)
  }
  const mode = await stat(target).then(found => found.mode, () => null)
  try {
    await writeFile(waiting, bytes, { flag: 'wx' })
    if (mode !== null && !isWindows) await chmod(waiting, mode)
    await flushFile(waiting)
    await putInPlace(waiting, target, check)
  } catch (err) {
    await rm(waiting, { force: true })
    throw err
  }

  return stampOf(bytes)
}

export const isThere = (path: string): Promise<boolean> => lstat(path).then(() => true, () => false)
export const isFile = (path: string): Promise<boolean> => stat(path).then(found => found.isFile(), () => false)

// Makes an empty file or a folder; false when the name is taken.
export const makeNew = async (path: string, kind: 'folder' | 'file'): Promise<boolean> => {
  try {
    if (kind === 'folder') await mkdir(path)
    else await (await open(path, 'wx')).close()

    return true
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'EEXIST') return false
    throw err
  }
}

export { rename as moveTo }

// A folder that isn't a repository, read by hand and only so far.
export const walkFiles = async (folder: string): Promise<string[]> => {
  const found: string[] = []
  const waiting: string[][] = [[]]
  while (waiting.length > 0 && found.length <= FILE_LIMITS.names) {
    const parts = waiting.shift() ?? []
    for (const entry of await readEntries(join(folder, ...parts)).catch(() => [])) {
      const path = [...parts, entry.name]
      if (partsOf(path.join('/')) === null) continue
      if (entry.kind === 'file') found.push(path.join('/'))
      else if (entry.name !== 'node_modules' && path.length < 12) waiting.push(path)
    }
  }

  return found
}
