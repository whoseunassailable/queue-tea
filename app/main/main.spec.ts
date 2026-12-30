import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { expect, it } from 'vitest'

import { CHANNELS } from '../shared/engine_api'

// main.ts only runs inside Electron, so its text is read: a call the window can
// make that nothing here answers fails only when a person presses its button.
it('answers or sends on every channel, and the window is given each one', async () => {
  const [main, preload] = await Promise.all(['main.ts', '../preload/preload.ts'].map(name => readFile(join(__dirname, name), 'utf8')))
  for (const text of [main!, preload!]) expect(Object.keys(CHANNELS).filter(name => !new RegExp(`CHANNELS\\.${name}\\b`).test(text))).toEqual([])
})
