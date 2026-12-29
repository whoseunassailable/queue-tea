import type { BrowserWindowConstructorOptions } from 'electron'

import * as mac from './mac'
import * as windows from './windows'

// The lines that open a terminal on Claude or Codex, and bring it forward.
export type Launcher = Pick<typeof mac, 'claudeLine' | 'codexLine' | 'codexPasteLine' | 'openLineArgv' | 'bringForwardArgv'>

export const launcher: Launcher = process.platform === 'win32' ? windows : mac

// The Mac's inset title bar. Elsewhere a hidden title bar takes the window's
// own minimize, maximize and close buttons with it, so the frame stays.
export const windowChrome: BrowserWindowConstructorOptions = process.platform === 'darwin' ? mac.windowChrome : {}
