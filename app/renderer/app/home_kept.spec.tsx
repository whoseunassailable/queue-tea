// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { EngineApi, Settings, WorkspaceMode } from '../../shared/engine_api'
import { createWorkspace } from '../features/workspace/state_management/workspace_store'
import { t } from '../l10n/en'
import { activeQuest, fakeEngine, NOTES, note, projectRow, projectView } from '../test_support'
import { App } from './app'

vi.mock('../features/files/data/monaco', () => ({ makeEditor: () => ({ show: () => {}, reveal: () => {}, format: async () => {}, focus: () => {}, dispose: () => {} }), makeDiff: () => ({ dispose: () => {} }), forgetFile: () => {}, learnFile: () => {} }))
vi.mock('../features/terminal/data/xterm_screen', () => ({
  makeScreen: async () => ({ attach: () => {}, write: () => {}, reset: () => {}, focus: () => {}, fit: () => null, dispose: () => {} }),
}))

// What a person left Home with, and comes back to.
const [PEARS, BARE] = ['pears-000001', 'bare-000002']
const QUESTS = [activeQuest({ id: 'q-1', title: 'Parser', worktreePath: '/code/parser' }), activeQuest({ id: 'q-2', title: 'Lamp', worktreePath: '/code/lamp' })]
const SETTINGS: Settings = { sky: 'day', isCalm: false, lastProject: PEARS, folds: {}, terminal: 'terminal', chronicleScope: 'realm', letterKeys: true, realmAccounts: {} }

const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) })
const press = async (work: () => unknown) => {
  work()
  await settle()
}
const click = (role: string, name: string | RegExp, inside: Pick<typeof screen, 'getByRole'> = screen) => press(() => fireEvent.click(inside.getByRole(role, { name })))
const go = (route: string) => press(() => {
  window.location.hash = `#${route}`
  window.dispatchEvent(new Event('hashchange'))
})
const start = async (mode: WorkspaceMode, over: Partial<EngineApi> = {}) => {
  window.location.hash = '#/home'
  let settings: Settings = { ...SETTINGS, workspaceMode: mode }
  const fake = fakeEngine({
    listProjects: async () => ({ ok: true, data: [projectRow(PEARS), projectRow(BARE)] }),
    readProject: async key => ({ ok: true, data: projectView(key, key === PEARS ? { activeQuests: QUESTS } : {}) }),
    readSettings: async () => ({ ok: true, data: settings }),
    saveSettings: async patch => ({ ok: true, data: (settings = { ...settings, ...patch }) }),
    ...over,
  })
  const workspace = createWorkspace(fake.engine)
  await act(async () => {
    render(<App workspace={workspace} engine={fake.engine} />)
    await workspace.start()
  })
  await settle()

  return { ...fake, workspace }
}
const quests = () => within(screen.getByRole('complementary', { name: 'Quests' }))
const selected = (name: string) => screen.getByRole('tab', { name }).getAttribute('aria-selected')

beforeEach(() => {
  window.innerWidth = 1_440
})
afterEach(cleanup)

describe('Home after another page or realm', () => {
  it('still shows the quest that was open, on the tab it was on', async () => {
    await start('companion')
    await click('button', /Parser/, quests())
    await click('tab', 'Changes')
    await go('/library')
    expect(screen.queryByRole('region', { name: 'Parser' })).toBeNull()
    await go('/home')
    expect(screen.getByRole('region', { name: 'Parser' })).toBeTruthy()
    expect(selected('Changes')).toBe('true')
  })

  it('keeps each realm’s own', async () => {
    const { workspace } = await start('companion')
    await click('button', /Parser/, quests())
    await press(() => workspace.pick(BARE))
    expect(screen.queryByRole('tab', { name: 'Parser' })).toBeNull()
    await click('tab', 'Notes')
    await press(() => workspace.pick(PEARS))
    expect(screen.getByRole('region', { name: 'Parser' })).toBeTruthy()
    await press(() => workspace.pick(BARE))
    expect(selected('Notes')).toBe('true')
  })

  it('still shows the folder Developer was in, and leaves its side panel hidden', async () => {
    await start('developer')
    const folder = () => screen.getByRole('combobox', { name: 'Which folder' }) as HTMLSelectElement
    await press(() => fireEvent.change(folder(), { target: { value: 'q-2' } }))
    await click('button', 'Hide the side panel')
    await go('/library')
    await go('/home')
    expect(folder().value).toBe('q-2')
    expect(screen.getByRole('button', { name: 'Show the side panel' })).toBeTruthy()
  })

  it('still searches the files for the same words', async () => {
    await start('developer')
    await click('button', 'Search')
    const box = () => screen.getByRole('searchbox', { name: 'Find in files' }) as HTMLInputElement
    await press(() => fireEvent.input(box(), { target: { value: 'ripe' } }))
    await go('/library')
    await go('/home')
    expect(box().value).toBe('ripe')
    await click('button', 'Companion')
    await click('button', 'Developer')
    expect(box().value).toBe('ripe')
  })

  it('still shows the column a narrow window was on', async () => {
    window.innerWidth = 900
    await start('companion')
    const columns = () => within(screen.getByRole('group', { name: 'What to show' }))
    await click('button', 'Quests', columns())
    await go('/library')
    await go('/home')
    expect(columns().getByRole('button', { pressed: true }).textContent).toBe('Quests')
  })
})

describe('what a quest is in the middle of', () => {
  const failing: Partial<EngineApi> = { continueIn: async key => ({ ok: true, data: { view: projectView(key, { activeQuests: QUESTS }), handover: { kind: 'failed', terminal: 'inside', command: 'codex resume' }, isCodexTimeLost: false } }) }
  const goOn = async () => {
    await click('button', 'More for Parser')
    await click('menuitem', 'Continue in Codex')
  }

  it('shows in Developer too, with what to do about it', async () => {
    const { workspace } = await start('companion', failing)
    await click('button', /Parser/, quests())
    await click('button', 'Developer')
    await goOn()
    expect(screen.getAllByText('codex resume')).toHaveLength(1)
    await click('button', 'OK')
    expect(screen.queryByText('codex resume')).toBeNull()
    await press(() => workspace.setFlow(PEARS, { kind: 'working', questId: 'q-1', title: 'Parser', line: 'Putting it back' }))
    await click('button', 'Hide the side panel')
    expect(screen.getByText('Putting it back')).toBeTruthy()
  })

  it('shows once in a narrow window, whichever column is on', async () => {
    window.innerWidth = 900
    await start('companion', failing)
    const show = (column: string) => press(() => fireEvent.click(within(screen.getByRole('group', { name: 'What to show' })).getByRole('button', { name: column })))
    await show('Quests')
    await click('button', /Parser/, quests())
    await goOn()
    expect(screen.getAllByText('codex resume')).toHaveLength(1)
    await show('Quests')
    expect(screen.getAllByText('codex resume')).toHaveLength(1)
  })
})

describe('a mode picked right after another', () => {
  it('stays, when the first one is saved only then', async () => {
    const answers: (() => void)[] = []
    let saved = SETTINGS
    await start('companion', { saveSettings: patch => new Promise(done => { saved = { ...saved, ...patch }; const now = saved; answers.push(() => done({ ok: true, data: now })) }) })
    await click('button', 'Mission Control')
    await click('button', 'Developer')
    await press(() => answers[0]!())
    expect(screen.getByRole('button', { name: 'Developer' }).getAttribute('aria-pressed')).toBe('true')
    await press(() => answers[1]!())
    expect(screen.getByRole('button', { name: 'Developer' }).getAttribute('aria-pressed')).toBe('true')
  })
})

describe('what you were writing on another page', () => {
  const two = { ok: true as const, data: { ...NOTES, notes: [note({ id: 'n-00000001', title: 'First', body: 'one' }), note({ id: 'n-00000002', title: 'Second', body: 'two', updated: '2026-11-01T10:00:00+01:00' })] } }

  it('is there again in Notes: the idea not added yet, and the note that was open', async () => {
    await start('companion', { readNotes: async () => two })
    await go('/notes')
    await screen.findByLabelText(t.notebook.capture)
    await press(() => fireEvent.click(document.querySelectorAll('.nt-item')[1]!))
    await press(() => fireEvent.input(screen.getByLabelText(t.notebook.capture), { target: { value: 'A bell for the gate' } }))
    await go('/library')
    await go('/notes')
    await screen.findByLabelText(t.notebook.capture)
    expect((screen.getByLabelText(t.notebook.capture) as HTMLInputElement).value).toBe('A bell for the gate')
    expect(document.querySelector('.nt-item[aria-current="true"]')?.textContent).toContain('Second')
  })

  it('is there again in Tea-cide: what to look at and how', async () => {
    await start('companion')
    await go('/tea-cide')
    await screen.findByRole('button', { name: 'Design critique' })
    await click('button', 'Design critique')
    await press(() => fireEvent.input(screen.getByLabelText(new RegExp(`^${t.teacide.area}`)), { target: { value: 'The gate' } }))
    await go('/home')
    await go('/tea-cide')
    await screen.findByRole('button', { name: 'Design critique' })
    expect((screen.getByLabelText(new RegExp(`^${t.teacide.area}`)) as HTMLInputElement).value).toBe('The gate')
    expect(screen.getByRole('button', { name: 'Design critique' }).getAttribute('aria-pressed')).toBe('true')
  })
})
