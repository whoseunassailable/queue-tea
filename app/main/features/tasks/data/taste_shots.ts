import { readdir, readFile, stat } from 'node:fs/promises'

import type { TasteShot } from '../../../../shared/engine_api'

// The screenshots Claude took for one of Tea-cide's rounds on a quest, read
// as pictures the window can show. A missing folder is no screenshots yet.
export const SHOT_LIMITS = { count: 12, bytes: 6 * 1024 * 1024 } as const

const TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }

// The width a file name says it was taken at, as "board-900.png" or
// "900_board.png" do; null when it names neither.
export const widthOf = (name: string): 1440 | 900 | null => {
  const found = name.match(/(?:^|[^0-9])(1440|900)(?:[^0-9]|$)/)?.[1]

  return found === '1440' ? 1440 : found === '900' ? 900 : null
}

export const readShots = async (folder: string): Promise<TasteShot[]> => {
  let names: string[]
  try {
    names = await readdir(folder)
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw err
  }
  const pictures = names.filter(name => TYPES[name.split('.').pop()?.toLowerCase() ?? ''] !== undefined).sort()
  const shots: TasteShot[] = []
  for (const name of pictures.slice(0, SHOT_LIMITS.count)) {
    const path = `${folder}/${name}`
    if ((await stat(path)).size > SHOT_LIMITS.bytes) continue
    const type = TYPES[name.split('.').pop()!.toLowerCase()]!
    shots.push({ name, width: widthOf(name), src: `data:${type};base64,${(await readFile(path)).toString('base64')}` })
  }

  return shots
}
