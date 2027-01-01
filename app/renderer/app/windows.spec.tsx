// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { DesignRead, Scene, VersionRow } from '../../shared/designs'
import type { EngineApi, ProjectView, Reply } from '../../shared/engine_api'
import { createWorkspace } from '../features/workspace/state_management/workspace_store'
import { t } from '../l10n/en'
import { activeQuest, fakeEngine, note, NOTES, projectView, quest } from '../test_support'
import { App } from './app'

// The app off the Mac: Ctrl does what ⌘ does, and keys and places have Windows' names.
const KEY = 'a-000001'
const BOARD = projectView(KEY, { ready: [{ kind: 'quest', quest: quest({ id: 'first', title: 'Fix the docs', isStar: true, why: 'mid' }) }, { kind: 'quest', quest: quest({ id: 'second', title: 'Other quest' }) }], canStart: 2 })
const ok = <T,>(data: T): Reply<T> => ({ ok: true, data })

const open = async (route: string, view: ProjectView = BOARD, over: Partial<EngineApi> = {}) => {
  window.location.hash = `#${route}`
  const { engine } = fakeEngine({ onMac: false, readProject: async () => ok(view), ...over })
  const workspace = createWorkspace(engine)
  await act(async () => {
    render(<App workspace={workspace} engine={engine} />)
    await workspace.start()
  })

  return { engine, workspace }
}
const key = (name: string, over: KeyboardEventInit = {}, at: EventTarget = document.body) => act(async () => void fireEvent.keyDown(at as HTMLElement, { key: name, ctrlKey: true, ...over }))
const isSideOpen = () => document.querySelector('.rm')!.className.includes('side-open')

afterEach(cleanup)

describe("the app's keys with Ctrl", () => {
  it('open the tabs, Settings, the palette and a new quest', async () => {
    await open('/home')

    await key('3')
    expect(window.location.hash).toBe('#/quests')
    await key(',')
    expect(window.location.hash).toBe('#/settings')
    await key('n')
    expect(screen.getByRole('dialog', { name: t.form.newTitle(BOARD.name) })).toBeTruthy()
    await key('Escape', { ctrlKey: false })
    await key('k')
    expect(screen.getByRole('dialog', { name: t.palette.label })).toBeTruthy()
  })

  it('do nothing for a letter typed with AltGr', async () => {
    await open('/home')

    await key('k', { altKey: true })
    await key('n', { altKey: true })

    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('leave Ctrl+S alone, which is ⌃⌘S with no ⌘ and would bring the realms', async () => {
    await open('/home')

    await key('s')

    expect(isSideOpen()).toBe(false)
  })

  it('undo the last edit with Ctrl+Z, and leave it to a text field that has the focus', async () => {
    const { engine } = await open('/quests')
    await key('x', { ctrlKey: false })
    await screen.findByRole('button', { name: t.edit.undo })

    const box = document.body.appendChild(document.createElement('input'))
    await key('z', {}, box)
    box.remove()
    expect(engine.restoreQuest).not.toHaveBeenCalled()
    await key('z')

    await waitFor(() => expect(engine.restoreQuest).toHaveBeenCalledWith(KEY, 'first'))
  })

  it('start the quest the palette points at', async () => {
    const { engine } = await open('/home')
    await key('k')
    await act(() => void fireEvent.input(screen.getByRole('combobox', { name: t.palette.placeholder }), { target: { value: 'other' } }))

    await key('Enter')

    await waitFor(() => expect(engine.checkStart).toHaveBeenCalledWith(KEY, 'second'))
  })

  it('open the session of the quest in hand, and search the quests', async () => {
    const { engine } = await open('/quests', projectView(KEY, { active: activeQuest({ title: 'The boss' }) }))

    await key('Enter')
    await waitFor(() => expect(engine.openClaude).toHaveBeenCalledTimes(1))
    await key('f')

    expect(document.activeElement).toBe(screen.getByRole('searchbox'))
  })
})

describe("the notes' keys with Ctrl", () => {
  const readNotes = async () => ok({ ...NOTES, notes: [note({ id: 'a', title: 'Alpha', body: 'Words', updated: '2026-11-08' })] })
  const modes = () => [t.notebook.write, t.notebook.read, t.notebook.graph].map(name => screen.getByRole('button', { name }).getAttribute('aria-pressed'))

  it('reach the capture line and the search, and turn the note over', async () => {
    await open('/notes', BOARD, { readNotes })
    await screen.findByDisplayValue('Alpha')

    await key('j')
    expect(document.activeElement).toBe(screen.getByLabelText(t.notebook.capture))
    await key('f')
    expect(document.activeElement).toBe(screen.getByLabelText(t.notebook.search))
    await key('e')
    expect(modes()).toEqual(['false', 'true', 'false'])
    await key('g')
    expect(modes()).toEqual(['false', 'false', 'true'])
  })

  it('leave the note as it is for a letter typed with AltGr', async () => {
    await open('/notes', BOARD, { readNotes })
    await screen.findByDisplayValue('Alpha')

    await key('e', { altKey: true })

    expect(modes()).toEqual(['true', 'false', 'false'])
  })

  it('open a jotted idea with Ctrl+Enter', async () => {
    const made = note({ id: 'made', title: 'Open this one', body: '' })
    const createNote = vi.fn(async () => ok({ view: { ...NOTES, notes: [made] }, id: made.id }))
    await open('/notes', BOARD, { readNotes, createNote })
    const line = await screen.findByLabelText(t.notebook.capture)
    fireEvent.input(line, { target: { value: 'Open this one' } })

    await key('Enter', {}, line)

    expect(await screen.findByDisplayValue('Open this one')).toBeTruthy()
  })
})

describe("the designs' keys with Ctrl", () => {
  const row: VersionRow = { folder: '5.4.3', label: '5.4.3', made: '2026-11-04T16:20:00-06:00', by: 'claude', from: null, designCount: 1, open: 0, resolved: 0, sent: 0, sentTo: null, next: null, approved: null, problem: null }
  const scene: Scene = { format: 1, name: 'Welcome', width: 390, height: 844, fill: '#F6F1E7', nodes: [{ id: 'box', type: 'frame', name: 'Box', x: 24, y: 24, width: 100, height: 50 }] }
  const layers = () => document.querySelectorAll('.dz-viewport [data-layer]').length

  const editor = async () => {
    const opened = await open('/designs', BOARD, {
      readDesigns: async () => ok({ versions: [row], coming: [] }),
      readDesignVersion: async () => ok({ folder: '5.4.3', label: '5.4.3', designs: ['welcome'], comments: [], commentsProblem: null, uncommitted: 0 }),
      readDesign: async () => ok<DesignRead>({ kind: 'ready', scene, stamp: 's' }),
    })
    const card = await screen.findByRole('button', { name: /^Welcome/ })
    await act(() => void fireEvent.click(card))
    await screen.findByRole('application')
    // Tab picks the first layer, then the frame inside it.
    await act(() => void document.querySelector<HTMLElement>('.dz-viewport')!.focus())
    for (let i = 0; i < 3 && screen.queryByRole('button', { name: new RegExp(t.designs.duplicate) }) === null; i++) await key('Tab', { ctrlKey: false }, document.querySelector('.dz-viewport')!)

    return opened
  }

  it('copy a layer, undo it and put it back', async () => {
    await editor()

    await key('d')
    expect(layers()).toBe(2)
    await key('z')
    expect(layers()).toBe(1)
    await key('Z', { shiftKey: true })
    expect(layers()).toBe(2)
  })

  it('send a comment, and name the keys as Windows does', async () => {
    const { engine } = await editor()
    expect(screen.getByRole('button', { name: new RegExp(t.designs.duplicate) }).textContent).toContain('Ctrl+D')
    const box = screen.getByLabelText(new RegExp(t.designs.yourComment))
    fireEvent.input(box, { target: { value: 'Too tall.' } })

    await key('Enter', {}, box)

    expect(engine.addDesignComment).toHaveBeenCalledWith(KEY, '5.4.3', { design: 'welcome', on: 'box', text: 'Too tall.' })
  })
})

describe('the names of Windows', () => {
  it('are on the palette’s keys', async () => {
    await open('/home')
    await key('k')

    const list = within(screen.getByRole('listbox', { name: t.palette.label }))
    expect(list.getByRole('option', { name: /Plan/ }).textContent).toContain('Ctrl+2')
    expect(document.querySelector('.palette')!.textContent).not.toMatch(/[⌘⌥⇧↩]/)
  })

  it('are on Notes: its keys, its capture line and File Explorer', async () => {
    await open('/notes', BOARD, { readNotes: async () => ({ ok: false, error: { message: 'No.' } }) })
    expect(await screen.findByRole('button', { name: 'Show in File Explorer' })).toBeTruthy()
    cleanup()

    await open('/notes', BOARD, { readNotes: async () => ok({ ...NOTES, notes: [note({ title: 'Alpha' })] }) })
    const make = await screen.findByRole('button', { name: t.notebook.newNote })
    expect(make.getAttribute('title')).toBe('New note (Ctrl+Shift+N)')
    expect(make.getAttribute('aria-keyshortcuts')).toBe('Control+Shift+N')
    expect(screen.getByLabelText(t.notebook.capture).getAttribute('placeholder')).toContain('press Enter')
  })

  it('are in Settings: File Explorer and Animation effects, with nothing of the Mac', async () => {
    await open('/settings')

    expect(await screen.findByRole('button', { name: 'Show in File Explorer' })).toBeTruthy()
    expect(document.querySelector('main')!.textContent).toContain('Animation effects')
    expect(document.querySelector('main')!.textContent).not.toMatch(/Finder|macOS|this Mac/)
    // iTerm2 and the command line tool are for the Mac.
    expect(screen.getByRole('button', { name: t.settings.ownWindow })).toBeTruthy()
    expect(screen.queryByRole('button', { name: t.terminal.iterm })).toBeNull()
    expect(screen.queryByRole('button', { name: t.settings.install })).toBeNull()
  })

  it('are on Tea-cide and Academy', async () => {
    await open('/tea-cide')
    expect(await screen.findByText('Ctrl+Enter')).toBeTruthy()
    expect(document.querySelector('main')!.textContent).toContain('Ctrl+Alt+T')
    expect(document.querySelector('main')!.textContent).not.toMatch(/[⌘⌥⇧↩]/)
  })
})
