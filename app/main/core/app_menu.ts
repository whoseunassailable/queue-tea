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
const TAB_LABELS: Record<TabId, string> = { home: 'Home', quests: 'Quests', designs: 'Designs', notes: 'Notes', branches: 'Branches', chronicle: 'Chronicle', mana: 'Mana & time', calendar: 'Calendar', plan: 'Plan' }

const TABS: readonly (readonly [string, string])[] = TAB_ORDER.map(tab => [TAB_LABELS[tab], tabKeyOf(tab)] as const)

export const appMenu = (appName: string, isDev: boolean, send: Send): MenuItemConstructorOptions[] => [
  {
    label: appName,
    submenu: [
      { role: 'about' },
      { type: 'separator' },
      { label: 'Settings…', accelerator: 'CmdOrCtrl+,', click: () => send({ kind: 'key', key: ',', isMeta: true }) },
      { label: 'Install command line tool…', click: () => send({ kind: 'installCommand' }) },
      { type: 'separator' },
      { role: 'hide' },
      { role: 'hideOthers' },
      { role: 'unhide' },
      { type: 'separator' },
      { role: 'quit' },
    ],
  },
  {
    label: 'File',
    submenu: [command('New quest', 'N', send), { label: 'New note', accelerator: 'Shift+CmdOrCtrl+N', click: () => send({ kind: 'key', key: 'N', isMeta: true }) }, command('Open folder…', 'O', send), { type: 'separator' }, { label: 'Show record in Finder', click: () => send({ kind: 'showRecord' }) }],
  },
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
      { label: 'Show realms', accelerator: 'Ctrl+Cmd+S', click: () => send({ kind: 'toggleRealms' }) },
      ...(isDev ? ([{ type: 'separator' }, { role: 'reload' }, { role: 'toggleDevTools' }] satisfies MenuItemConstructorOptions[]) : []),
    ],
  },
  { role: 'windowMenu' },
  { role: 'help', submenu: [{ label: 'Keys and commands', click: () => send({ kind: 'key', key: 'k', isMeta: true }) }] },
]
