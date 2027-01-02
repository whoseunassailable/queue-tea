import type { MenuItemConstructorOptions } from 'electron'
import { describe, expect, it, vi } from 'vitest'

import type { MenuItem } from '../../shared/engine_api'
import { appMenu } from './app_menu'

const menu = (isDev = false, send: (item: MenuItem) => void = () => {}) => appMenu('Queue-tea', isDev, true, send)

const offMac = (send: (item: MenuItem) => void = () => {}) => appMenu('Queue-tea', false, false, send)

const items = (label: string, template = menu()): MenuItemConstructorOptions[] => (template.find(top => (top.label ?? top.role) === label)?.submenu ?? []) as MenuItemConstructorOptions[]
// A menu as its words: a label, else the role Electron fills in, and '-' for a line.
const shape = (list: MenuItemConstructorOptions[]) => list.map(item => (item.type === 'separator' ? '-' : (item.label ?? item.role)))
const everyItem = (template: MenuItemConstructorOptions[]) => template.flatMap(top => [top, ...((top.submenu as MenuItemConstructorOptions[] | undefined) ?? [])])
const named = (top: string, label: string, template = menu()) => items(top, template).find(item => item.label === label)
const click = (item: MenuItemConstructorOptions | undefined) => (item?.click as (() => void) | undefined)?.()

describe('the menu bar', () => {
  it('has the menus the design lists', () => {
    expect(menu().map(top => top.label ?? top.role)).toEqual(['Queue-tea', 'File', 'Edit', 'Quest', 'View', 'windowMenu', 'help'])
  })

  it('gives every Quest action a key', () => {
    for (const item of items('Quest').filter(entry => entry.type !== 'separator')) {
      expect(item.accelerator, item.label).toBeTruthy()
    }
  })

  it('never registers a single letter, or it could not be typed', () => {
    const letters = items('Quest').filter(entry => typeof entry.accelerator === 'string' && entry.accelerator.length === 1)

    expect(letters.length).toBeGreaterThan(10)
    for (const item of letters) expect(item.registerAccelerator, item.label).toBe(false)
  })

  it('has no item that runs git', () => {
    const labels = menu().flatMap(top => (top.submenu as MenuItemConstructorOptions[] | undefined)?.map(item => item.label ?? '') ?? [])

    for (const label of labels) expect(label).not.toMatch(/\b(commit|push|merge|pull)\b/i)
  })

  it('sends a letter to the window as a key', () => {
    const send = vi.fn()

    click(named('Quest', 'Start', menu(false, send)))

    expect(send).toHaveBeenCalledWith({ kind: 'key', key: 's', isMeta: false })
  })

  it('sends a ⌘ command as the same key', () => {
    const send = vi.fn()

    click(named('File', 'New quest', menu(false, send)))

    expect(send).toHaveBeenCalledWith({ kind: 'key', key: 'n', isMeta: true })
  })

  it('sends New note as ⇧⌘N, the capital N the window hears with ⇧ held', () => {
    const send = vi.fn()

    click(named('File', 'New note', menu(false, send)))

    expect(send).toHaveBeenCalledWith({ kind: 'key', key: 'N', isMeta: true })
  })

  it('asks the window to show the record, since only it knows which realm', () => {
    const send = vi.fn()

    click(named('File', 'Show record in Finder', menu(false, send)))

    expect(send).toHaveBeenCalledWith({ kind: 'showRecord' })
  })

  it('captures the window for Tea-cide with ⌥⌘T, from any page', () => {
    const send = vi.fn()
    const item = named('View', 'Capture screen for Tea-cide', menu(false, send))!

    expect(item.accelerator).toBe('Alt+CmdOrCtrl+T')
    click(item)
    expect(send).toHaveBeenCalledWith({ kind: 'captureTeacide' })
  })

  it('numbers the tabs ⌘1 to ⌘8 with Plan second and Calendar last, and binds nothing to ⌘9', () => {
    const tabs = items('View').filter(item => /^CmdOrCtrl\+\d$/.test(String(item.accelerator)))

    expect(tabs.map(item => [item.label, item.accelerator])).toEqual([
      ['Home', 'CmdOrCtrl+1'],
      ['Plan', 'CmdOrCtrl+2'],
      ['Quests', 'CmdOrCtrl+3'],
      ['Designs', 'CmdOrCtrl+4'],
      ['Branches', 'CmdOrCtrl+5'],
      ['Notes', 'CmdOrCtrl+6'],
      ['Chronicle', 'CmdOrCtrl+7'],
      ['Calendar', 'CmdOrCtrl+8'],
    ])
  })

  it('leaves Reload and the developer tools out of a real build', () => {
    expect(items('View', menu(false)).some(item => item.role === 'toggleDevTools')).toBe(false)
    expect(items('View', menu(true)).some(item => item.role === 'toggleDevTools')).toBe(true)
  })
})

describe('the menu bar on the Mac', () => {
  it('keeps the app menu, File and Help as they were', () => {
    expect(shape(items('Queue-tea'))).toEqual(['about', '-', 'Settings…', 'Install command line tool…', '-', 'hide', 'hideOthers', 'unhide', '-', 'quit'])
    expect(shape(items('File'))).toEqual(['New quest', 'New note', 'Open folder…', '-', 'Show record in Finder'])
    expect(shape(items('help'))).toEqual(['Keys and commands'])
  })

  it('installs the command line tool from the app menu', () => {
    const send = vi.fn()

    click(named('Queue-tea', 'Install command line tool…', menu(false, send)))

    expect(send).toHaveBeenCalledWith({ kind: 'installCommand' })
  })
})

describe('the menu bar off the Mac', () => {
  it('has no app-name menu, so File comes first', () => {
    expect(offMac().map(top => top.label ?? top.role)).toEqual(['File', 'Edit', 'Quest', 'View', 'windowMenu', 'help'])
  })

  it('ends File with Settings… and Quit, which Electron calls Exit on Windows, and names File Explorer for the record', () => {
    expect(shape(items('File', offMac()))).toEqual(['New quest', 'New note', 'Open folder…', '-', 'Show record in File Explorer', '-', 'Settings…', '-', 'quit'])
  })

  it('ends Help with About', () => {
    expect(shape(items('help', offMac()))).toEqual(['Keys and commands', '-', 'about'])
  })

  it('has no Hide, Hide Others, Show All, Finder or command line tool anywhere, and no item installs the command', () => {
    const send = vi.fn()
    const all = everyItem(offMac(send))

    expect(all.filter(item => item.role === 'hide' || item.role === 'hideOthers' || item.role === 'unhide')).toEqual([])
    expect(all.map(item => item.label ?? '').filter(label => /command line tool|Finder/.test(label))).toEqual([])
    for (const item of all) click(item)
    expect(send).not.toHaveBeenCalledWith({ kind: 'installCommand' })
  })

  it('shows the record through the window, as on the Mac', () => {
    const send = vi.fn()

    click(named('File', 'Show record in File Explorer', offMac(send)))

    expect(send).toHaveBeenCalledWith({ kind: 'showRecord' })
  })

  it('keeps Edit, Quest and View with the same items and keys as on the Mac, but for the ⌘ of Show realms', () => {
    const keys = (template: MenuItemConstructorOptions[], top: string) => items(top, template).map(item => [item.label ?? item.role ?? item.type, item.accelerator])

    expect(named('View', 'Show realms')?.accelerator).toBe('Ctrl+Cmd+S')
    for (const top of ['Edit', 'Quest', 'View']) expect(keys(offMac(), top), top).toEqual(keys(menu(), top).map(([name, key]) => [name, name === 'Show realms' ? undefined : key]))
  })
})

describe('Settings…', () => {
  it.each([['on the Mac', true], ['off the Mac', false]])('%s, has CmdOrCtrl+, and sends , as a command', (_where, isMac) => {
    const send = vi.fn()
    const settings = everyItem(appMenu('Queue-tea', false, isMac, send)).filter(item => item.label === 'Settings…')

    expect(settings).toHaveLength(1)
    expect(settings[0]!.accelerator).toBe('CmdOrCtrl+,')
    click(settings[0])
    expect(send).toHaveBeenCalledWith({ kind: 'key', key: ',', isMeta: true })
  })
})
