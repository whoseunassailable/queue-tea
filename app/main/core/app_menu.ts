import type { MenuItemConstructorOptions } from 'electron'

import type { MenuItem } from '../../shared/engine_api'
import { TAB_ORDER, tabKeyOf } from '../../shared/tabs'
import type { TabId } from '../../shared/tabs'

type Send = (item: MenuItem) => void

// A single letter must not be a real shortcut, or it would never reach a text
// field. The menu shows it and leaves the key to the window.
const letter = (label: string, key: string, send: Send): MenuItemConstructorOptions => ({ label, accelerator: key, registerAccelerator: false, click: () => send({ kind: 'key', key, isMeta: false }) })

// Pressed in the window the key arrives there first; this is for the mouse.
const command = (label: string, key: string, send: Send): MenuItemConstructorOptions => ({ label, accelerator: `CmdOrCtrl+${key}`, click: () => send({ kind: 'key', key: key.toLowerCase(), isMeta: true }) })

// The menu bar's own words for each tab. The order and the digits come from
// the window's tab order.
const TAB_LABELS: Record<TabId, string> = { home: 'Home', plan: 'Plan', quests: 'Quests', designs: 'Designs', branches: 'Branches', notes: 'Notes', chronicle: 'Chronicle', calendar: 'Calendar' }

const TABS: readonly (readonly [string, string])[] = TAB_ORDER.map(tab => [TAB_LABELS[tab], tabKeyOf(tab)] as const)

// Off the Mac there is no app menu: Settings and Exit go in File, About in
// Help. Hide, Hide Others, Show All and the command line tool are Mac only.
export const appMenu = (appName: string, isDev: boolean, isMac: boolean, send: Send): MenuItemConstructorOptions[] => {
  const settings: MenuItemConstructorOptions = { label: 'Settings…', accelerator: 'CmdOrCtrl+,', click: () => send({ kind: 'key', key: ',', isMeta: true }) }
  const file: MenuItemConstructorOptions[] = [command('New quest', 'N', send), { label: 'New note', accelerator: 'Shift+CmdOrCtrl+N', click: () => send({ kind: 'key', key: 'N', isMeta: true }) }, command('Open folder…', 'O', send), { type: 'separator' }, { label: isMac ? 'Show record in Finder' : 'Show record in File Explorer', click: () => send({ kind: 'showRecord' }) }]
  const keys: MenuItemConstructorOptions = { label: 'Keys and commands', click: () => send({ kind: 'key', key: 'k', isMeta: true }) }
  return [
    ...(isMac ? [{
      label: appName,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        settings,
        { label: 'Install command line tool…', click: () => send({ kind: 'installCommand' }) },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    }] satisfies MenuItemConstructorOptions[] : []),
    { label: 'File', submenu: isMac ? file : [...file, { type: 'separator' }, settings, { type: 'separator' }, { role: 'quit' }] },
    {
      label: 'Edit',
      submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }, { type: 'separator' }, command('Find', 'F', send)],
    },
    {
      label: 'Quest',
      submenu: [
        letter('Start', 's', send),
        { label: 'Open in Claude Code', accelerator: 'CmdOrCtrl+Enter', registerAccelerator: false, click: () => send({ kind: 'key', key: 'Enter', isMeta: true }) },
        letter('Finish quest…', 'd', send),
        letter('Back to the board', 'b', send),
        { type: 'separator' },
        letter('Yes, finish it…', 'y', send),
        letter('Not yet', 'n', send),
        { type: 'separator' },
        letter('Seal…', 'k', send),
        letter('Unseal', 'u', send),
        letter('Play next', 'f', send),
        letter('Part of…', 'p', send),
        letter('Active saga', 'a', send),
        letter('Time I have', 't', send),
        letter('Remove…', 'x', send),
        { type: 'separator' },
        letter('Check again', 'r', send),
        letter('Use the last good copy', 'l', send),
        letter('Switch to the quest’s branch', 'w', send),
      ],
    },
    {
      label: 'View',
      submenu: [
        ...TABS.map(([label, key]) => command(label, key, send)),
        { type: 'separator' },
        command('Command palette', 'K', send),
        { label: 'Capture screen for Tea-cide', accelerator: 'Alt+CmdOrCtrl+T', click: () => send({ kind: 'captureTeacide' }) },
        // Windows has no ⌘ key, and Ctrl+S is the files'.
        { label: 'Show realms', ...(isMac ? { accelerator: 'Ctrl+Cmd+S' } : {}), click: () => send({ kind: 'toggleRealms' }) },
        ...(isDev ? ([{ type: 'separator' }, { role: 'reload' }, { role: 'toggleDevTools' }] satisfies MenuItemConstructorOptions[]) : []),
      ],
    },
    { role: 'windowMenu' },
    { role: 'help', submenu: isMac ? [keys] : [keys, { type: 'separator' }, { role: 'about' }] },
  ]
}
