import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

// Home opens as it was before the realm's workspace: with everything in hand
// and in the queue. For the window tests of those parts.
export const openInMissionControl = async (home: string): Promise<void> => {
  await mkdir(join(home, 'user-data'), { recursive: true })
  await writeFile(join(home, 'user-data/settings.json'), JSON.stringify({ workspaceMode: 'mission' }))
}
