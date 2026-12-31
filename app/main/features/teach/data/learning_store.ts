import { randomUUID } from 'node:crypto'

import { EMPTY_LEARNING, type Learning, readLearning } from '../../../../../hooks/features/teach/domain/services/outcomes'
import { withFolderLock } from '../../../core/folder_lock'
import { LOCK_WAIT_MS, teachFolder } from '../domain/constants'
import type { TeachStoreDeps } from './teach_store'

export type LearningFile = 'none' | 'damaged' | Learning

// One realm's switch and saved quest facts, in one file of their own, so
// turning it off and what it stops are the same write.
export const learningStore = (d: TeachStoreDeps, realm: string) => {
  const folder = `${teachFolder(d.home, realm)}/learning`
  const path = `${folder}/learning.json`

  const read = async (): Promise<LearningFile> => {
    if (!(await d.host.exists(path))) return 'none'
    const text = await d.host.read(path)
    try {
      return readLearning(JSON.parse(text)) ?? 'damaged'
    } catch {
      // The parser's own words would quote the file.
      return 'damaged'
    }
  }

  // Changes the file under its lock, from what it holds at that moment and not from what was read
  // before. Nothing is written when the change gives the same back.
  const change = (to: (now: Learning, was: LearningFile) => Learning): Promise<Learning> =>
    withFolderLock(d, folder, LOCK_WAIT_MS, async () => {
      const was = await read()
      const before = typeof was === 'string' ? EMPTY_LEARNING : was
      const after = to(before, was)
      if (after === before) return before
      const temp = `${path}.${randomUUID()}.tmp`
      try {
        await d.host.write(temp, JSON.stringify(after))
        await d.flush?.(temp)
        const moved = await d.host.move(temp, path)
        if (moved.exitCode) throw new Error(`saving ${path}: ${moved.stderr}`)
      } catch (err) {
        await d.host.remove(temp)
        throw err
      }

      return after
    })

  return { read, change }
}
