// What a path from the window may be: the way down from the place's folder,
// one plain name at a time. Everything else is refused before the disk is asked.

// Windows gives these names to devices, whatever ending they carry.
const DEVICE = /^(con|prn|aux|nul|com\d|lpt\d|conin\$|conout\$)(\..*)?$/i
const isPlainName = (name: string): boolean =>
  name !== '' && name !== '.' && name !== '..' && !/[\\:\0]/.test(name) && !/[. ]$/.test(name) && !DEVICE.test(name)

// Git's own folder is git's: a file changed in it by hand can break the
// project, and its hooks run programs.
const isGits = (name: string): boolean => name.toLowerCase() === '.git' || /^git~\d+$/i.test(name)

// The path's parts, or null for one that isn't allowed. '' is the folder itself.
export const partsOf = (path: unknown): string[] | null => {
  if (typeof path !== 'string' || path.length > 4_000) return null
  if (path === '') return []
  const parts = path.split('/')

  return parts.every(part => isPlainName(part) && !isGits(part)) ? parts : null
}

// Whether a real path, with every link followed, is still inside a real folder.
export const isInside = (folder: string, path: string, isWindows: boolean): boolean => {
  const plain = (text: string) => {
    const slashed = text.replace(/^\\\\\?\\/, '').replaceAll('\\', '/').replace(/\/+$/, '')

    return isWindows ? slashed.toLowerCase() : slashed
  }

  return plain(path) === plain(folder) || plain(path).startsWith(`${plain(folder)}/`)
}
