// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { EngineApi, FolderPick, MenuItem, Opened, ProjectView, Reply } from '../../shared/engine_api'
import { planQuest, planRealm } from '../features/plan/test_fixtures'
import { createWorkspace } from '../features/workspace/state_management/workspace_store'
import { t } from '../l10n/en'
import { ACADEMY, fakeEngine, GAME, note, NOTES, projectRow, projectView, quest } from '../test_support'
import { App } from './app'

// What a person presses takes them where they expect, from every page, with
// every realm, and with the answers still on their way.

const A = 'alpha-000001'
const B = 'beta-000002'
const FIRST = quest({ id: 'first', title: 'Fix the docs', isStar: true, why: 'mid' })
const SECOND = quest({ id: 'second', title: 'Other quest' })
const viewOf = (key: string): ProjectView => projectView(key, { ready: [{ kind: 'quest', quest: FIRST }, { kind: 'quest', quest: SECOND }], canStart: 2 })
const broken = (key: string): ProjectView => ({ kind: 'unreadable', key, name: key.split('-')[0]!, reason: 'it is damaged', file: '/x', isNewer: false, canRestore: false })
const ok = <T,>(data: T): Reply<T> => ({ ok: true, data })
const fail = (message: string) => ({ ok: false as const, error: { message } })
const never = <T,>() => new Promise<T>(() => {})
const settings = { sky: 'day' as const, isCalm: false, lastProject: A, folds: {}, terminal: 'terminal' as const, chronicleScope: 'realm' as const, letterKeys: true, realmAccounts: {}, workspaceMode: 'mission' as const }

// A call that waits until the test answers it.
const held = <T,>() => {
  const answers: ((reply: Reply<T>) => void)[] = []

  return { call: () => new Promise<Reply<T>>(resolve => answers.push(resolve)), answer: (reply: Reply<T>, at = answers.length - 1) => act(async () => {
    answers[at]!(reply)
    await new Promise(resolve => setTimeout(resolve, 0))
  }) }
}

const open = async (route: string, over: Partial<EngineApi> = {}) => {
  window.location.hash = `#${route}`
  let opened: ((opened: Opened) => void) | null = null
  let menu: ((item: MenuItem) => void) | null = null
  const made = fakeEngine({
    listProjects: async () => ok([projectRow(A), projectRow(B)]),
    readProject: async key => ok(viewOf(key)),
    readSettings: async () => ok({ ...settings }),
    saveSettings: vi.fn(async patch => ok({ ...settings, ...patch })),
    onOpened: listener => {
      opened = listener

      return () => {}
    },
    onMenu: listener => {
      menu = listener

      return () => {}
    },
    ...over,
  })
  const workspace = createWorkspace(made.engine)
  await act(async () => {
    render(<App workspace={workspace} engine={made.engine} />)
    await workspace.start()
  })

  return { ...made, workspace, arrive: (what: Opened) => act(async () => opened?.(what)), menu: (item: MenuItem) => act(async () => menu?.(item)) }
}

const key = (name: string, over: KeyboardEventInit = {}) => act(async () => void fireEvent.keyDown(document.activeElement ?? document.body, { key: name, ...over }))
const click = (element: HTMLElement) => act(async () => void fireEvent.click(element))
const press = (name: string | RegExp) => click(screen.getByRole('button', { name }))
const sidebar = () => screen.getByRole('navigation', { name: t.nav.realms })
const pressRealm = (name: string) => click(within(sidebar()).getByRole('button', { name: new RegExp(`^${name}`) }))
const go = (route: string) => act(async () => {
  window.location.hash = `#${route}`
  await new Promise(resolve => setTimeout(resolve, 0))
})
const resize = (width: number) =>
  act(async () => {
    window.innerWidth = width
    window.dispatchEvent(new Event('resize'))
  })
const typeInto = (box: HTMLElement, text: string) => act(async () => void fireEvent.input(box, { target: { value: text } }))
const palette = async (words: string) => {
  await key('k', { metaKey: true })
  await typeInto(screen.getByRole('combobox', { name: t.palette.placeholder }), words)
}
const isHome = async (name: string) => {
  await waitFor(() => expect(window.location.hash).toBe('#/home'))
  expect(await screen.findByRole('heading', { name: t.home.list(name) })).toBeTruthy()
}

beforeEach(() => {
  window.innerWidth = 1280
})
afterEach(cleanup)

const PAGES = ['/plan', '/plan/board', '/calendar', '/quests', '/designs', '/branches', '/notes', '/chronicle', '/hoard', '/library', '/settings', '/tea-cide', '/academy']

describe('a realm picked opens its Home', () => {
  it.each(PAGES)('another realm, from %s', async route => {
    await open(route)
    await pressRealm('beta')
    await isHome('beta')
  })

  it.each(PAGES)('the realm you are in already, from %s', async route => {
    await open(route)
    await pressRealm('alpha')
    await isHome('alpha')
  })

  it('from the palette, another realm and the one you are in', async () => {
    await open('/library')
    await palette('beta')
    await key('Enter')
    await isHome('beta')

    await go('/hoard')
    await palette('beta')
    await key('Enter')
    await isHome('beta')
  })

  it('from the HUD, the realm whose record cannot be read, with why', async () => {
    await open('/library', { readGame: async () => ok({ ...GAME, unreadable: [{ key: B, name: 'beta' }] }), readProject: async key => ok(key === B ? broken(B) : viewOf(key)) })
    await click(document.querySelector<HTMLElement>('.hud .lvl.unknown')!)
    await waitFor(() => expect(window.location.hash).toBe('#/home'))
    expect(await screen.findByRole('heading', { name: new RegExp(t.failedRecord.title) })).toBeTruthy()
  })

  it('from a realm whose record cannot be read', async () => {
    await open('/quests', { readProject: async key => ok(key === A ? broken(A) : viewOf(key)) })
    await pressRealm('beta')
    await isHome('beta')
  })

  it('at once, while its record is still being read', async () => {
    await open('/library', { readProject: key => (key === B ? never() : Promise.resolve(ok(viewOf(key)))) })
    await pressRealm('beta')
    await waitFor(() => expect(window.location.hash).toBe('#/home'))
    expect(await screen.findByText(t.loading.quests)).toBeTruthy()
  })

  const KNOWN: FolderPick = { path: '/p/beta', name: 'beta', key: B, isKnown: true, isRepo: true }

  it('from a link to a folder it knows', async () => {
    const { arrive } = await open('/library')
    await arrive({ kind: 'folder', pick: KNOWN })
    await isHome('beta')
  })

  it('from Open a folder, with a folder it knows', async () => {
    await open('/library', { openFolder: async () => ok(KNOWN) })
    await press(t.firstRun.openFolder)
    await isHome('beta')
  })

  it('once a new realm is added', async () => {
    const listProjects = vi.fn(async () => ok([projectRow(A)]))
    await open('/library', { listProjects, openFolder: async () => ok({ ...KNOWN, isKnown: false }), addProject: async () => ok(B) })
    await press(t.firstRun.openFolder)
    await screen.findByText(t.github.noAccounts)
    listProjects.mockResolvedValue(ok([projectRow(A), projectRow(B)]))
    await press(t.addRealm.add)
    await isHome('beta')
  })
})

describe('the list of commands', () => {
  it('is not moved by a pointer that only happens to rest where it opens', async () => {
    await open('/home')
    await key('k', { ctrlKey: true })
    const options = () => [...document.querySelectorAll('.palette-item')]
    await waitFor(() => expect(options().length).toBeGreaterThan(2))
    await act(async () => void fireEvent.mouseEnter(options()[2]!))
    expect(options()[0]!.getAttribute('aria-selected')).toBe('true')
    await act(async () => void fireEvent.mouseMove(options()[2]!))
    expect(options()[2]!.getAttribute('aria-selected')).toBe('true')
  })
})

describe('an empty realm', () => {
  it('shows no empty details beside its empty list', async () => {
    await open('/home', { readProject: async one => ok(projectView(one, { ready: [], sealed: [], activeQuests: [] } as never)) })
    expect(screen.queryByText('Pick a quest to read it.')).toBeNull()
  })
})

describe('the sidebar', () => {
  const lit = () => [...sidebar().querySelectorAll('[aria-current]')].map(one => one.textContent?.trim())

  it('lights one place at a time', async () => {
    await open('/home')
    expect(lit()).toHaveLength(1)
    expect(lit()[0]).toMatch(/^alpha/)
    for (const [route, label] of [['/hoard', t.nav.hoard], ['/library', t.nav.library]] as const) {
      await go(route)
      expect(lit()).toEqual([label])
    }
    await go('/settings')
    expect(lit()).toHaveLength(1)
    expect(lit()[0]).not.toMatch(/^alpha/)
  })

  it('says which quest is in hand without looking as if it ran, and in full on the pointer', async () => {
    const title = 'Tell the ripe pears from the green ones'
    const row = { ...projectRow(A), status: { kind: 'current' as const, title } }
    await open('/home', { listProjects: async () => ok([row, { ...row, key: B, name: 'beta', session: 'working' as const }]) })
    const [resting, working] = [...sidebar().querySelectorAll('.realm')]
    expect(resting?.querySelector('.realm-l2')?.textContent).toBe(title)
    expect(resting?.querySelector('.realm-l2')?.getAttribute('title')).toBe(title)
    expect(resting?.querySelector('.mark')?.className).toBe('mark resting')
    expect(working?.querySelector('.mark')?.className).toBe('mark working')
  })
})

describe('the realms and the tabs in a narrow window', () => {
  const isSideOpen = () => screen.getByTestId('root').className.includes('side-open')

  it.each([t.nav.hoard, t.nav.library, t.nav.settings])('%s in the sidebar goes there and puts the sidebar away', async name => {
    await open('/home')
    await resize(800)
    await press(t.narrow.showRealms)
    await click(within(sidebar()).getByRole('link', { name }))
    await waitFor(() => expect(window.location.hash).not.toBe('#/home'))
    expect(isSideOpen()).toBe(false)
  })

  it('the page you are on already puts the sidebar away too', async () => {
    await open('/library')
    await resize(800)
    await press(t.narrow.showRealms)
    await click(within(sidebar()).getByRole('link', { name: t.nav.library }))
    expect(isSideOpen()).toBe(false)
  })

  it('a page picked in the tab menu puts the sidebar away', async () => {
    await open('/home')
    await resize(800)
    await press(t.narrow.showRealms)
    await act(async () => void fireEvent.change(screen.getByRole('combobox', { name: t.narrow.section }), { target: { value: '/plan' } }))
    await waitFor(() => expect(window.location.hash).toBe('#/plan'))
    await waitFor(() => expect(isSideOpen()).toBe(false))
  })

  it('a wide window, where the realms always show, never leaves them over the page once it narrows', async () => {
    await open('/home')
    await key('s', { metaKey: true, ctrlKey: true })
    await resize(800)
    expect(isSideOpen()).toBe(false)
  })

  it.each([['/academy', t.academy.title], ['/tea-cide', t.teacide.title]])('the tab menu on %s names it, so Home can be picked', async (route, name) => {
    await open(route)
    await resize(800)
    const menu = screen.getByRole('combobox', { name: t.narrow.section }) as HTMLSelectElement
    expect(menu.selectedOptions[0]?.textContent).toBe(name)
    await act(async () => void fireEvent.change(menu, { target: { value: '/home' } }))
    await isHome('alpha')
  })
})

describe('a realm whose record cannot be read', () => {
  const over = { readProject: async (key: string) => ok(key === A ? broken(A) : viewOf(key)) }

  it.each(['/academy', '/tea-cide'])('keeps the tabs working on %s, as the way back to it', async route => {
    await open(route, over)
    const home = within(screen.getByRole('navigation', { name: t.nav.sections })).getByRole('link', { name: t.nav.home })
    expect(home.getAttribute('href')).toBe('#/home')
  })

  it('Tea-cide says so, with the way to it, rather than asking for a realm', async () => {
    await open('/tea-cide', { ...over, listProjects: async () => ok([{ kind: 'unreadable' as const, key: A, name: 'alpha' }, projectRow(B)]) })
    expect(screen.queryByText(t.teacide.pickRealm)).toBeNull()
    await press(t.academy.openRealm('alpha'))
    await waitFor(() => expect(window.location.hash).toBe('#/home'))
  })

  it('the Academy calls it by its name', async () => {
    await open('/academy', { ...over, listProjects: async () => ok([{ kind: 'unreadable' as const, key: A, name: 'alpha' }, projectRow(B)]) })
    expect(screen.getByText(t.academy.unreadable('alpha'))).toBeTruthy()
  })

  it('Try again shows it is being read', async () => {
    let reads = 0
    await open('/home', { readProject: async () => ((reads += 1) === 1 ? ok(broken(A)) : never()) })
    await press(t.failed.tryAgain)
    expect(await screen.findByText(t.loading.quests)).toBeTruthy()
  })

  it('with a sheet open as it breaks, the keys still work', async () => {
    let isBroken = false
    const { fire } = await open('/quests', { readProject: async key => ok(isBroken ? broken(key) : viewOf(key)) })
    await press(t.actions.newQuest)
    isBroken = true
    await act(async () => fire())
    await screen.findByRole('heading', { name: new RegExp(t.failedRecord.title) })
    await key('k', { metaKey: true })
    expect(screen.getByRole('dialog', { name: t.palette.label })).toBeTruthy()
  })
})

describe('while the realms are read', () => {
  it.each([['/academy', t.academy.pickRealm], ['/tea-cide', t.teacide.pickRealm]])('with several and none picked yet, %s asks for one', async (route, line) => {
    await open(route, { readSettings: async () => ok({ ...settings, lastProject: null }) })
    expect(screen.getByText(line)).toBeTruthy()
  })

  it.each(['/academy', '/tea-cide'])('%s says so, rather than asking for a realm', async route => {
    window.location.hash = `#${route}`
    const { engine } = fakeEngine({ listProjects: never })
    const workspace = createWorkspace(engine)
    await act(async () => {
      render(<App workspace={workspace} engine={engine} />)
      void workspace.start()
    })
    expect(screen.queryByText(t.empty.pickTitle)).toBeNull()
    expect(within(document.querySelector<HTMLElement>('.main')!).getByText(t.loading.realms)).toBeTruthy()
  })

  it.each(['/academy', '/tea-cide'])('%s says it failed, with a way to try again', async route => {
    await open(route, { listProjects: async () => fail('Could not read your realms.') })
    expect(screen.queryByText(t.empty.pickTitle)).toBeNull()
    expect(within(document.querySelector<HTMLElement>('.main')!).getByText('Could not read your realms.')).toBeTruthy()
  })

  it.each(['/library', '/hoard', '/settings'])('on %s, the sidebar says its realms could not be read, and tries again', async route => {
    const listProjects = vi.fn<EngineApi['listProjects']>(async () => fail('Could not read your realms.'))
    await open(route, { listProjects })
    expect(within(sidebar()).getByText('Could not read your realms.')).toBeTruthy()
    listProjects.mockResolvedValue(ok([projectRow(A)]))
    await click(within(sidebar()).getByRole('button', { name: t.failed.tryAgain }))
    expect(await within(sidebar()).findByRole('button', { name: /^alpha/ })).toBeTruthy()
  })

  it('Try again on a failed realm shows it is being read', async () => {
    let reads = 0
    await open('/home', { readProject: async () => ((reads += 1) === 1 ? fail('Could not read it.') : never()) })
    await press(t.failed.tryAgain)
    expect(await screen.findByText(t.loading.quests)).toBeTruthy()
  })
})

describe('an answer that comes late', () => {
  it('an edit still saving in one realm never keeps the next one loading', async () => {
    const saving = held<ProjectView>()
    const { workspace } = await open('/quests', { togglePlayNext: saving.call })
    await key('f')
    await pressRealm('beta')
    await saving.answer(fail('Could not save.'))
    await isHome('beta')
    expect(workspace.getState().project.status).toBe('ready')
  })

  it('back in the realm whose edit then fails, it shows that realm rather than loading for ever', async () => {
    const saving = held<ProjectView>()
    const { workspace } = await open('/quests', { unsealQuest: saving.call })
    await act(async () => void workspace.run({ key: A, call: saving.call }))
    await pressRealm('beta')
    await pressRealm('alpha')
    await saving.answer(fail('Could not save.'))
    await isHome('alpha')
  })

  it('remembers the realm picked last, however long the one before it takes', async () => {
    const slow = held<ProjectView>()
    const { engine } = await open('/home', { readProject: key => (key === B ? slow.call() : Promise.resolve(ok(viewOf(key)))) })
    await pressRealm('beta')
    await pressRealm('alpha')
    await slow.answer(ok(viewOf(B)))
    expect(vi.mocked(engine.saveSettings).mock.calls.at(-1)).toEqual([{ lastProject: A }])
  })

  it("a toast's Open takes you to its note only if you are still on the way there", async () => {
    const slow = held<ProjectView>()
    let isSlow = false
    await open('/home', {
      readProject: key => (isSlow && key === A ? slow.call() : Promise.resolve(ok(viewOf(key)))),
      createNote: async () => ok({ view: NOTES, id: 'made' }),
    })
    await palette('Buy oat milk')
    await click(screen.getByRole('option', { name: /Jot "Buy oat milk"/ }))
    const openButton = await screen.findByRole('button', { name: t.palette.openNote })
    await pressRealm('beta')
    await isHome('beta')
    isSlow = true
    await click(openButton)
    await pressRealm('beta')
    await slow.answer(ok(viewOf(A)))
    await isHome('beta')
  })

  it("Tea-cide's sent findings never take you to Notes once you have left", async () => {
    const sending = held<{ noteId: string; title: string; count: number }>()
    const { audit, finding } = await import('../features/teacide/test_fixtures')
    await open('/tea-cide', {
      readTeacide: async () => ok({ tray: [], audits: [audit({ findings: [finding({ status: 'approved', decided: '2026-12-01T10:05:00.000Z' })] })], running: false, setAside: null, filed: {} }),
      sendTeacideFindings: sending.call,
    })
    await click(await screen.findByRole('button', { name: /Send/ }))
    await pressRealm('beta')
    await isHome('beta')
    await sending.answer(ok({ noteId: 'n-1', title: 'Findings', count: 1 }))
    await go(window.location.hash.slice(1))
    expect(window.location.hash).toBe('#/home')
    expect(screen.getByText(t.teacide.sent(1))).toBeTruthy()
  })
})

describe('a dialog and the realm it is about', () => {
  it('a sheet opened in one realm is never left over another', async () => {
    const { arrive } = await open('/quests')
    await key('k')
    expect(screen.getByRole('dialog')).toBeTruthy()
    await arrive({ kind: 'judgement', key: B })
    await isHome('beta')
    expect(screen.queryByRole('dialog')).toBeNull()
    await pressRealm('alpha')
    await isHome('alpha')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('Undo on a toast', () => {
  const edited = { togglePlayNext: vi.fn(async (k: string) => ok(viewOf(k))), setPriority: vi.fn(async (k: string) => ok(viewOf(k))) }
  beforeEach(() => void vi.clearAllMocks())

  it('takes back what its own words say, not a later edit', async () => {
    const { engine } = await open('/quests', edited)
    await key('f')
    await key('1')
    const first = screen.getByText(t.edit.playNextOn('Fix the docs')).closest<HTMLElement>('.toast-item')!
    await click(within(first).getByRole('button', { name: t.edit.undo }))
    expect(engine.togglePlayNext).toHaveBeenCalledTimes(2)
    expect(engine.setPriority).toHaveBeenCalledTimes(1)
  })

  it('does nothing twice', async () => {
    const { engine } = await open('/quests', edited)
    await key('1')
    await screen.findByRole('button', { name: t.edit.undo })
    await key('f')
    const last = (await screen.findByText(t.edit.playNextOn('Fix the docs'))).closest<HTMLElement>('.toast-item')!
    await key('z', { metaKey: true })
    await click(within(last).getByRole('button', { name: t.edit.undo }))
    expect(engine.togglePlayNext).toHaveBeenCalledTimes(2)
    expect(engine.setPriority).toHaveBeenCalledTimes(1)
  })
})

describe('a quest opened from elsewhere', () => {
  const title = () => document.querySelector('.detail .d-title')?.textContent

  it('shows although the board was searched for something else', async () => {
    await open('/quests')
    await typeInto(screen.getByRole('searchbox'), 'docs')
    await go('/library')
    await palette('other quest')
    await key('Enter')
    await waitFor(() => expect(title()).toBe('Other quest'))
  })

  it('shows although you are on Quests already', async () => {
    await open('/quests')
    await typeInto(screen.getByRole('searchbox'), 'docs')
    await palette('other quest')
    await key('Enter')
    await waitFor(() => expect(title()).toBe('Other quest'))
  })

  it('shows although its saga is folded', async () => {
    const saga = quest({ id: 'saga', title: 'The saga' })
    const view = (k: string) => projectView(k, { ready: [{ kind: 'quest', quest: FIRST }, { kind: 'saga', quest: saga, chapters: [quest({ id: 'chapter', title: 'Hidden chapter', parents: [{ id: 'saga', title: 'The saga' }] })], shared: [], hasStar: false, progress: { done: 0, total: 1, current: 0, blocked: 0 } }], canStart: 2 })
    await open('/library', { readProject: async k => ok(view(k)), readSettings: async () => ok({ ...settings, folds: { [A]: ['saga'] } }) })
    await palette('hidden chapter')
    await key('Enter')
    await waitFor(() => expect(title()).toBe('Hidden chapter'))
  })

  it.each([1000, 800])('opens its details in a window %i px wide', async width => {
    await open('/library')
    await resize(width)
    await palette('other quest')
    await key('Enter')
    await waitFor(() => expect(title()).toBe('Other quest'))
  })

  it('opens its details in a narrow window from Quests itself', async () => {
    await open('/quests')
    await resize(1000)
    expect(title()).toBeUndefined()
    await palette('other quest')
    await key('Enter')
    await waitFor(() => expect(title()).toBe('Other quest'))
  })

  it('leaves the details shut when you come back to Quests by its tab', async () => {
    await open('/library')
    await resize(1000)
    await palette('other quest')
    await key('Enter')
    await waitFor(() => expect(title()).toBe('Other quest'))
    await go('/library')
    await go('/quests')
    expect(title()).toBeUndefined()
  })
})

describe('words typed and not saved yet', () => {
  it('a note whose save failed as you left is there when you come back', async () => {
    const one = note({ id: 'n-1', title: 'Diary', body: 'Before' })
    let isFailing = true
    const saveNote = vi.fn<EngineApi['saveNote']>(async (_key, _id, change) => (isFailing ? fail('The disk is full.') : ok({ kind: 'saved' as const, view: { ...NOTES, notes: [{ ...one, ...change }] }, note: { ...one, ...change, stamp: 's-2' }, relinked: 0 })))
    await open('/notes', { readNotes: async () => ok({ ...NOTES, notes: [one] }), saveNote })
    const box = await waitFor(() => {
      const found = document.querySelector<HTMLTextAreaElement>('#nt-body')
      expect(found).not.toBeNull()

      return found!
    })
    await typeInto(box, 'After')
    await go('/library')
    await waitFor(() => expect(saveNote).toHaveBeenCalled())
    expect(await screen.findByText(t.notebook.leftUnsaved('Diary', 'alpha'))).toBeTruthy()
    isFailing = false
    await go('/notes')
    await waitFor(() => expect(document.querySelector<HTMLTextAreaElement>('#nt-body')?.value).toBe('After'))
    await waitFor(() => expect(saveNote).toHaveBeenLastCalledWith(A, 'n-1', expect.objectContaining({ body: 'After' }), 's-1'))
  })
})

describe('a design whose last edits did not save', () => {
  const scene = { format: 1 as const, name: 'Welcome', width: 390, height: 844, fill: '#F6F1E7', nodes: [{ id: 'headline', type: 'text' as const, name: 'Headline', x: 24, y: 293, width: 342, text: 'Walk better', font: 'Nunito Sans', size: 28, weight: 400, color: '#2A2218' }] }
  const over: Partial<EngineApi> = {
    readDesigns: async () => ok({ versions: [{ folder: '1', label: '1', made: '2026-11-04T16:20:00-06:00', by: 'claude', from: null, designCount: 1, open: 0, resolved: 0, sent: 0, sentTo: null, next: null, approved: null, problem: null }], coming: [] }),
    readDesignVersion: async () => ok({ folder: '1', label: '1', designs: ['welcome'], comments: [], commentsProblem: null, uncommitted: 0 }),
    readDesign: async () => ok({ kind: 'ready' as const, scene, stamp: 's-1' }),
  }
  const editAndLeave = async () => {
    await click(await screen.findByRole('button', { name: /Welcome/ }))
    const canvas = await screen.findByRole('application')
    await act(async () => void fireEvent.keyDown(canvas, { key: 'Tab' }))
    await act(async () => void fireEvent.keyDown(canvas, { key: 'ArrowRight' }))
    await go('/library')
  }

  it('says so on the next page, and saves them on Try again', async () => {
    let isFailing = true
    const saveDesign = vi.fn<EngineApi['saveDesign']>(async () => (isFailing ? fail('The disk is full.') : ok({ kind: 'saved' as const, stamp: 's-2', at: 1 })))
    await open('/designs', { ...over, saveDesign })
    await editAndLeave()
    const toast = (await screen.findByText(t.designs.leftUnsaved('Welcome', 'The disk is full.'))).closest<HTMLElement>('.toast-item')!
    isFailing = false
    await click(within(toast).getByRole('button', { name: t.failed.tryAgain }))
    expect(saveDesign).toHaveBeenCalledTimes(2)
    expect(saveDesign.mock.calls[1]![3]).toEqual(saveDesign.mock.calls[0]![3])
  })

  it('offers a copy when the file changed meanwhile', async () => {
    const { engine } = await open('/designs', { ...over, saveDesign: async () => ok({ kind: 'changed' as const }) })
    await editAndLeave()
    const toast = (await screen.findByText(t.designs.leftChanged('Welcome'))).closest<HTMLElement>('.toast-item')!
    await click(within(toast).getByRole('button', { name: t.designs.saveMine }))
    expect(engine.saveDesignCopy).toHaveBeenCalledWith(A, '1', 'welcome', expect.objectContaining({ name: 'Welcome' }))
  })
})

describe('the quest a design filed', () => {
  it('opens that quest, not the one that stars', async () => {
    const filed = quest({ id: 'filed', title: t.designs.firstTitle('alpha') })
    let isFiled = false
    const view = (k: string) => projectView(k, { ready: [{ kind: 'quest', quest: FIRST }, ...(isFiled ? [{ kind: 'quest' as const, quest: filed }] : [])], canStart: 2 })
    const { fire } = await open('/designs', { readProject: async k => ok(view(k)), fileQuest: async k => ((isFiled = true), ok(view(k))) })
    await click(await screen.findByRole('button', { name: t.designs.fileDesignQuest }))
    await click(within(screen.getByRole('dialog')).getByRole('button', { name: t.designs.fileQuest }))
    await act(async () => fire())
    await click(await screen.findByRole('button', { name: new RegExp(t.designs.queued) }))
    await waitFor(() => expect(document.querySelector('.detail .d-title')?.textContent).toBe(filed.title))
  })
})

describe('the branch graph', () => {
  const graph = async (state: 'working' | 'ready') => {
    const { branchGraph } = await import('../features/branches/test_fixtures')
    const made = branchGraph()

    return { ...made, tasks: made.tasks.map(task => ({ ...task, state: state as (typeof task)['state'] })) }
  }

  it('opens at a size that can be read, however narrow the window is, and fits it when asked', async () => {
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1)
    const made = await graph('ready')
    await open('/branches', { readBranches: async () => ok(made) })
    const svg = () => document.querySelector('.graph-scroll svg') as SVGElement
    await waitFor(() => expect(svg()).not.toBeNull())
    expect(Number(svg().getAttribute('width'))).toBeCloseTo(0.7 * Number(svg().getAttribute('viewBox')?.split(' ')[2]))
    const before = Number(svg().getAttribute('width'))
    await press(t.branches.fit)
    expect(Number(svg().getAttribute('width'))).toBeLessThan(before)
    width.mockRestore()
  })

  it('never zooms in when it is asked to zoom out', async () => {
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1)
    const made = await graph('ready')
    await open('/branches', { readBranches: async () => ok(made) })
    const svg = () => Number((document.querySelector('.graph-scroll svg') as SVGElement).getAttribute('width'))
    await waitFor(() => expect(document.querySelector('.graph-scroll svg')).not.toBeNull())
    const before = svg()
    await press(t.branches.zoomOut)
    width.mockRestore()
    expect(svg()).toBeLessThanOrEqual(before)
  })

  it('offers the working quest only when there is one', async () => {
    const made = await graph('ready')
    await open('/branches', { readBranches: async () => ok(made) })
    expect((await screen.findByRole('button', { name: t.branches.focus }) as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('Plan', () => {
  const plan = { realms: [planRealm(A, [planQuest({ id: 'one', title: 'Plan one' }), planQuest({ id: 'two', title: 'Plan two' })], 'alpha'), planRealm(B, [planQuest({ id: 'three', title: 'Plan three' })], 'beta')], unreadable: [] }
  const over: Partial<EngineApi> = { readPlan: async () => ok(plan) }

  it('a tag typed for one quest never shows on the next', async () => {
    await open('/plan', over)
    await click(await screen.findByRole('button', { name: t.plan.row.open('Plan one') }))
    await typeInto(screen.getByRole('textbox', { name: t.plan.pane.addTag }), 'urgent')
    await click(screen.getByRole('button', { name: t.plan.row.open('Plan two') }))
    expect((screen.getByRole('textbox', { name: t.plan.pane.addTag }) as HTMLInputElement).value).toBe('')
  })

  it.each(['/calendar', '/library'])('keeps its search while you look at %s', async route => {
    await open('/plan', over)
    await screen.findByRole('button', { name: t.plan.row.open('Plan one') })
    await typeInto(screen.getByRole('searchbox'), 'two')
    await go(route)
    await go('/plan')
    await screen.findByRole('button', { name: t.plan.row.open('Plan two') })
    expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('two')
  })

  it('a realm left out of it opens on its Home, as on every other page', async () => {
    await open('/plan', { readPlan: async () => ok({ ...plan, unreadable: [{ key: B, name: 'beta' }] }), readProject: async key => ok(key === B ? broken(B) : viewOf(key)) })
    await click(await screen.findByRole('button', { name: t.unreadable.open('beta') }))
    await waitFor(() => expect(window.location.hash).toBe('#/home'))
  })
})

describe('the Chronicle', () => {
  it('asks again for a week that could not be read', async () => {
    const { CHRONICLE } = await import('../test_support')
    const readChronicle = vi.fn<EngineApi['readChronicle']>(async (_key, week) => (week === null ? ok(CHRONICLE) : fail('Could not read that week.')))
    await open('/chronicle', { readChronicle })
    await click(await screen.findByRole('button', { name: t.chronicle.earlier }))
    await screen.findByText('Could not read that week.')
    const before = readChronicle.mock.calls.length
    await press(t.chronicle.earlier)
    expect(readChronicle.mock.calls.length).toBe(before + 1)
  })

  it("never shows one scope's figures under the other's name", async () => {
    await open('/chronicle', { readChronicle: async scope => (scope === null ? never() : ok((await import('../test_support')).CHRONICLE)) })
    await screen.findByText('Short branch names')
    await press(t.chronicle.allRealms)
    await waitFor(() => expect(screen.queryByText('Short branch names')).toBeNull())
    expect(screen.getByText(t.loading.chronicle)).toBeTruthy()
  })
})

describe('where a page was scrolled to', () => {
  const page = () => document.querySelector<HTMLElement>('.main')!
  const scrollTo = (top: number) => act(async () => {
    page().scrollTop = top
    page().dispatchEvent(new Event('scroll'))
  })
  // jsdom lays nothing out: every box has this much to scroll.
  beforeEach(() => void Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get: () => 2_000 }))
  afterEach(() => void Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight'))

  it('is kept while you look at another page, which opens at its own top', async () => {
    await open('/branches')
    await scrollTo(420)
    await go('/hoard')
    expect(page().scrollTop).toBe(0)
    await go('/branches')
    expect(page().scrollTop).toBe(420)
  })

  it('is each realm’s own, and the same in every realm on a page of none', async () => {
    const { workspace } = await open('/branches')
    await scrollTo(420)
    await act(async () => workspace.pick(B))
    expect(page().scrollTop).toBe(0)
    await go('/hoard')
    await scrollTo(150)
    await go('/branches')
    await act(async () => workspace.pick(A))
    expect(page().scrollTop).toBe(420)
    await go('/hoard')
    expect(page().scrollTop).toBe(150)
  })
})

describe('the focus after going to another page', () => {
  it('lands on the page that drew, when what had it went with the old one', async () => {
    await open('/quests')
    screen.getByRole('button', { name: t.actions.startMain }).focus()
    await key('7', { metaKey: true })
    await waitFor(() => expect(document.activeElement?.textContent).toBe(t.chronicle.title))
  })

  it("goes on to the Academy's first control once it is read, as when it opens by itself", async () => {
    await open('/quests', { readAcademy: async k => ok({ ...ACADEMY, key: k, realm: 'alpha', evidence: [], lessons: [] }) })
    screen.getByRole('button', { name: t.actions.startMain }).focus()
    await go('/academy')
    await waitFor(() => expect(document.activeElement).toBe(within(document.querySelector<HTMLElement>('.ac-empty')!).getByRole('button', { name: t.academy.learning.turnOn('alpha') })))
  })

  it('stays on the tab that was pressed', async () => {
    await open('/quests')
    const tab = within(screen.getByRole('navigation', { name: t.nav.sections })).getByRole('link', { name: t.nav.chronicle })
    tab.focus()
    await click(tab)
    await waitFor(() => expect(window.location.hash).toBe('#/chronicle'))
    expect(document.activeElement).toBe(tab)
  })
})

describe('the Academy', () => {
  it("a toast about another realm's comparison opens that realm's Academy", async () => {
    const readAcademy = vi.fn(async (k: string) => ok({ ...ACADEMY, key: k, realm: k.split('-')[0]! }))
    const { workspace } = await open('/academy', { readAcademy })
    await act(async () => workspace.say({ tone: 'info', text: 'x', action: { label: 'go', run: () => void workspace.pick(B) } }))
    await press('go')
    await waitFor(() => expect(readAcademy).toHaveBeenLastCalledWith(B))
  })
})
