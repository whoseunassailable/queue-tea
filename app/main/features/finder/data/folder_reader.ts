import { lstat, readFile, realpath } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'

import { textOf } from '../../files/data/disk'
import { isInside, partsOf } from '../../files/domain/safe_path'
import { holdsSecrets } from '../../files/domain/secret_files'

const AT_ONCE = 48
const isWindows = process.platform === 'win32'

export type Seen = { path: string; bytes: number; stamp: string }

const inGroups = async <T, R>(all: readonly T[], work: (one: T) => Promise<R>): Promise<R[]> => {
  const done: R[] = []
  for (let i = 0; i < all.length; i += AT_ONCE) done.push(...(await Promise.all(all.slice(i, i + AT_ONCE).map(work))))

  return done
}

// A folder by its real place: a link may lead to one that nothing reads.
const mayRead = (place: string): boolean => place === '' || (partsOf(place) !== null && !holdsSecrets(`${place}/`))

// The real files among these paths, each with a stamp that changes when it
// does. A link isn't followed, and neither is a folder that leads outside.
export const filesIn = async (folder: string, paths: readonly string[]): Promise<Seen[]> => {
  const root = await realpath(folder)
  const folders = [...new Set(paths.map(path => dirname(path)))]
  const isHere = new Map((await inGroups(folders, async path => [path, await realpath(join(folder, path)).then(real => isInside(root, real, isWindows) && mayRead(relative(root, real).replaceAll('\\', '/')), () => false)] as const)))
  const seen = await inGroups(paths.filter(path => isHere.get(dirname(path)) === true), async path => {
    const found = await lstat(join(folder, path)).catch(() => null)

    return found === null || !found.isFile() ? null : { path, bytes: found.size, stamp: `${found.size}:${found.mtimeMs}` }
  })

  return seen.filter(one => one !== null)
}

// Its text, or null when it is gone or no text.
export const textIn = async (folder: string, path: string): Promise<string | null> => readFile(join(folder, path)).then(textOf, () => null)
