// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact'
import { useMemo, useState } from 'preact/hooks'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { EngineApi, Settings } from '../../../../../shared/engine_api'
import type { TerminalInfo } from '../../../../../shared/terminal'
import { activeQuest, fakeEngine, helperJob, projectView, quest, terminal } from '../../../../test_support'
import { benches as makeBenches } from '../../../files/presentation/state_management/bench'
import { fileStores } from '../../../files/presentation/state_management/file_store'
import type { QuestActions } from '../../../quests/presentation/state_management/flow_keys'
import { useTerminals } from '../../../terminal/presentation/state_management/use_terminals'
import type { ReadableView } from '../../../workspace/state_management/workspace_store'
import { RealmPage } from './realm_page'

const focused: string[] = []
vi.mock('../../../terminal/data/xterm_screen', () => ({
  makeScreen: async (name: string) => ({ attach: () => {}, write: () => {}, reset: () => {}, focus: () => focused.push(name), fit: () => null, dispose: () => {} }),
}))

vi.mock('../../../files/data/monaco', () => ({ makeEditor: () => ({ show: () => {}, reveal: () => {}, format: async () => {}, focus: () => {}, dispose: () => {} }), makeDiff: () => ({ dispose: () => {} }), forgetFile: () => {}, learnFile: () => {} }))

const problems: string[] = []
const actions = Object.fromEntries(['onStart', 'onContinueIn', 'onFinish', 'onBack', 'onBackNow', 'onSealActive', 'onNotYet', 'onOpenClaude', 'onCheckAgain', 'onCancel', 'onCopy', 'onStepBudget'].map(name => [name, vi.fn()])) as unknown as QuestActions
const FIRST = { sky: 'day', isCalm: false, lastProject: null, folds: {}, terminal: 'terminal', chronicleScope: 'realm', letterKeys: true, realmAccounts: {} } as Settings

const Host = ({ engine, view, first }: { engine: EngineApi; view: ReadableView; first: Partial<Settings> }) => {
  const [settings, setSettings] = useState<Settings>({ ...FIRST, ...first })
  const terminals = useTerminals(engine, message => problems.push(message), () => {})
  const stores = useMemo(() => fileStores(engine), [engine])
  const benches = useMemo(makeBenches, [])
  const drafts = useMemo(() => new Map<string, string>(), [])

  return <RealmPage engine={engine} view={view} settings={settings} flow={undefined} actions={actions} terminals={terminals} stores={stores} benches={benches} drafts={drafts} mission={<h1>Home as it was</h1>} onSettings={patch => setSettings(was => ({ ...was, ...patch }))} onNotes={() => {}} onSheet={() => {}} onProblem={message => problems.push(message)} />
}
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) })
const press = async (work: () => unknown) => {
  work()
  await settle()
}
const click = (role: string, name: string | RegExp, inside = screen as Pick<typeof screen, 'getByRole'>) => press(() => fireEvent.click(inside.getByRole(role, { name })))
const show = async ({ over = {}, view = {}, first = {}, width = 1_440 }: { over?: Partial<EngineApi>; view?: Partial<ReadableView>; first?: Partial<Settings>; width?: number } = {}) => {
  window.innerWidth = width
  const fake = fakeEngine(over)
  render(<Host engine={fake.engine} view={projectView('demo', view) as ReadableView} first={first} />)
  await settle()

  return fake
}
const parser = activeQuest({ id: 'q-1', title: 'Parser', worktreePath: '/code/demo-parser' })
const claude = terminal({ id: 'c', questId: 'q-1', kind: 'claude', name: 'Claude Code' })
const has = (...terminals: TerminalInfo[]) => ({ readTerminals: async () => ({ ok: true as const, data: terminals }) })
const run = () => screen.getByRole('region', { name: 'Parser' })
const openParser = () => click('button', /Parser/, within(screen.getByRole('complementary', { name: 'Quests' })))

beforeEach(() => {
  problems.length = 0
  focused.length = 0
  vi.clearAllMocks()
})
afterEach(cleanup)

describe('a realm’s workspace', () => {
  it('shows the helpers, the chat and the quests, and says how much runs', async () => {
    await show({ over: has(claude, terminal({ id: 'l', questId: 'q-2', kind: 'local' })), view: { activeQuests: [parser, activeQuest({ id: 'q-2', title: 'Lamp' })], ready: [{ kind: 'quest', quest: quest({ id: 'q-3', title: 'Gate' }) }] } })
    expect(screen.getAllByRole('button', { name: /^Talk to/ })).toHaveLength(8)
    expect(screen.getByText('1 quest running')).toBeTruthy()
    await click('button', 'Start Gate')
    expect(actions.onStart).toHaveBeenCalledWith(expect.objectContaining({ id: 'q-3' }))
  })

  it('is seen in three ways, each kept for the realm', async () => {
    await show()
    await click('button', 'Mission Control')
    expect(screen.getByRole('heading', { name: 'Home as it was' })).toBeTruthy()
    expect(screen.queryByRole('textbox', { name: 'Message to the realm’s helpers' })).toBeNull()
    await click('button', 'Developer')
    expect(screen.getByRole('complementary', { name: 'Files' })).toBeTruthy()
    await click('button', 'Hide the chat')
    expect(screen.queryByRole('textbox', { name: 'Message to the realm’s helpers' })).toBeNull()
  })

  it('shows one column at a time where three don’t fit', async () => {
    await show({ width: 900 })
    expect(screen.queryByRole('complementary', { name: 'Helpers' })).toBeNull()
    await press(() => fireEvent.change(screen.getByRole('combobox', { name: 'What to show' }), { target: { value: 'helpers' } }))
    await click('button', /^Talk to Tea-DD/)
    // Calling a helper leads back to the chat it is called in.
    expect((screen.getByRole('textbox', { name: 'Message to the realm’s helpers' }) as HTMLTextAreaElement).value).toBe('@Tea-DD ')
  })

  it('begins with the files in Developer and with the chat in Companion, where one column shows', async () => {
    await show({ width: 900 })
    const shown = () => (screen.getByRole('combobox', { name: 'What to show' }) as HTMLSelectElement).value
    expect(shown()).toBe('chat')
    await click('button', 'Developer')
    expect(shown()).toBe('files')
    await press(() => fireEvent.change(screen.getByRole('combobox', { name: 'What to show' }), { target: { value: 'chat' } }))
    await click('button', 'Companion')
    await click('button', 'Developer')
    expect(shown()).toBe('files')
  })

  it('says what a helper really does, where, and stops its job', async () => {
    const { engine, tellHelpers } = await show()
    await press(() => tellHelpers([helperJob({ realm: 'elsewhere', doing: { kind: 'reading', target: 'a.ts' } })]))
    expect(screen.getByText(/^In another realm:/)).toBeTruthy()
    await click('button', 'More for Tea-DD')
    await click('menuitem', 'Stop its job')
    expect(engine.stopHelper).toHaveBeenCalledWith('tea-dd')
  })

  it('shows what a helper remembers, and forgets one', async () => {
    const kept = { 'tea-dd': [{ id: 'm-1', text: 'Tests go beside the code', at: 0 }] }
    const { engine } = await show({ over: { readMemories: async () => ({ ok: true, data: kept }) } })
    await click('button', 'More for Tea-DD')
    await click('menuitem', 'What it remembers')
    await click('button', 'Forget: Tests go beside the code')
    expect(engine.forgetMemory).toHaveBeenCalledWith('demo', 'tea-dd', 'm-1')
  })

  it('says what a helper is for, what it can do, and how to call it in Claude Code', async () => {
    await show()
    await click('button', 'More for Tea-DD')
    await click('menuitem', 'About Tea-DD')
    const about = within(screen.getByRole('dialog', { name: 'About Tea-DD' }))
    expect(about.getByText(/^Use for every feature/)).toBeTruthy()
    expect(about.getByText('Tests')).toBeTruthy()
    expect(about.getByText(/^A new quest has every helper on/)).toBeTruthy()
    await click('button', 'Copy the @-mention for Tea-DD', about)
    expect(actions.onCopy).toHaveBeenCalledWith('@queue-tea:tea-dd')
    await click('button', 'Close', about)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('gives a helper work without a chat model, and keeps the words when it can’t go', async () => {
    const sendHelper = vi.fn<EngineApi['sendHelper']>().mockResolvedValueOnce({ ok: false, error: { message: 'This helper is still on its last order.' } }).mockResolvedValue({ ok: true, data: helperJob() })
    await show({ over: { sendHelper } })
    await click('button', 'More for Tea-DD')
    await click('menuitem', 'Give it an order')
    const asked = within(screen.getByRole('dialog', { name: 'An order for Tea-DD' }))
    const field = asked.getByLabelText(/^Order for Tea-DD/) as HTMLTextAreaElement
    await click('button', 'Send', asked)
    expect(asked.getByText('Order is required.')).toBeTruthy()
    expect(sendHelper).not.toHaveBeenCalled()
    await press(() => fireEvent.input(field, { target: { value: '  Test the timer ' } }))
    await click('button', 'Send', asked)
    expect(asked.getByRole('alert').textContent).toBe('This helper is still on its last order.')
    expect(field.value).toBe('  Test the timer ')
    await click('button', 'Send', asked)
    expect(sendHelper).toHaveBeenLastCalledWith('demo', 'tea-dd', 'Test the timer')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('sends an order once, however often Send is pressed while it goes', async () => {
    let answer: (reply: Awaited<ReturnType<EngineApi['sendHelper']>>) => void = () => {}
    const sendHelper = vi.fn<EngineApi['sendHelper']>(() => new Promise(done => { answer = done }))
    await show({ over: { sendHelper } })
    await click('button', 'More for Tea-DD')
    await click('menuitem', 'Give it an order')
    const asked = within(screen.getByRole('dialog', { name: 'An order for Tea-DD' }))
    await press(() => fireEvent.input(asked.getByLabelText(/^Order for Tea-DD/), { target: { value: 'Test it' } }))
    await click('button', 'Send', asked)
    await press(() => fireEvent.submit(screen.getByRole('dialog')))
    expect(sendHelper).toHaveBeenCalledTimes(1)
    await press(() => answer({ ok: true, data: helperJob() }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('takes no order for a helper that works another way, or one at work', async () => {
    const { tellHelpers } = await show()
    await press(() => tellHelpers([helperJob()]))
    for (const name of ['BrewQuest', 'Tea-ch', 'Tea-cide', 'Tea-DD']) {
      await click('button', `More for ${name}`)
      expect(screen.getByRole('menuitem', { name: `About ${name}` })).toBeTruthy()
      expect(screen.queryByRole('menuitem', { name: 'Give it an order' })).toBeNull()
      await press(() => fireEvent.keyDown(document.activeElement!, { key: 'Escape' }))
    }
  })

  it('sends a failed order again: to its realm, or to the merge it was for', async () => {
    const now = Date.now()
    const ended = [helperJob({ realm: 'other', status: 'failed', error: 'Stuck.', finished: now }), helperJob({ helper: 'tea-concile', realm: 'demo', status: 'stopped', merge: 'op-1', finished: now })]
    const { engine } = await show({ over: { readHelpers: async () => ({ ok: true, data: ended }) } })
    await click('button', 'More for Tea-DD')
    await click('menuitem', 'Try its last order again')
    expect(engine.sendHelper).toHaveBeenCalledWith('other', 'tea-dd', 'Write tests for the timer')
    await click('button', 'More for Tea-Concile')
    await click('menuitem', 'Try its last order again')
    expect(engine.concileMerge).toHaveBeenCalledWith('demo', 'tea-concile', 'op-1')
  })

  it('stops Tea-ch’s comparison, whichever realm it runs in', async () => {
    const live = { key: 'other', realm: 'Other', run: 'run-1', lesson: 'L-1', phase: 'lesson' as const, pair: 2, pairs: 3, calls: 3, maxCalls: 6, startedAt: 0, maxMs: 60_000 }
    const { engine } = await show({ over: { readAcademyRun: async () => ({ ok: true, data: live }) } })
    expect(screen.getByText('In another realm: Comparing in the Academy…')).toBeTruthy()
    await click('button', 'More for Tea-ch')
    await click('menuitem', 'Stop its comparison')
    expect(engine.stopAcademyRun).toHaveBeenCalledWith('run-1')
  })

  it('doesn’t offer to stop a comparison that is stopping already', async () => {
    const live = { key: 'demo', realm: 'Demo', run: 'run-1', lesson: 'L-1', phase: 'stopping' as const, pair: 2, pairs: 3, calls: 3, maxCalls: 6, startedAt: 0, maxMs: 60_000 }
    await show({ over: { readAcademyRun: async () => ({ ok: true, data: live }) } })
    await click('button', 'More for Tea-ch')
    expect(screen.getByRole('menuitem', { name: 'Open the Academy' })).toBeTruthy()
    expect(screen.queryByRole('menuitem', { name: 'Stop its comparison' })).toBeNull()
  })

  it('says so when what the helpers do can’t be read, and reads again', async () => {
    const readHelpers = vi.fn<EngineApi['readHelpers']>().mockResolvedValueOnce({ ok: false, error: { message: 'Couldn’t see the helpers.' } }).mockResolvedValue({ ok: true, data: [helperJob({ realm: 'demo' })] })
    await show({ over: { readHelpers } })
    const helpers = within(screen.getByRole('complementary', { name: 'Helpers' }))
    expect(helpers.getByText('Couldn’t see the helpers.')).toBeTruthy()
    await click('button', 'Try again', helpers)
    expect(helpers.queryByText('Couldn’t see the helpers.')).toBeNull()
    expect(helpers.getByText('Getting started…')).toBeTruthy()
  })

  it('says what BrewQuest and Tea-ch are for, with nothing to copy', async () => {
    await show()
    for (const [name, line] of [['BrewQuest', /board/], ['Tea-ch', /finished quests/]] as const) {
      await click('button', `More for ${name}`)
      await click('menuitem', `About ${name}`)
      const about = within(screen.getByRole('dialog', { name: `About ${name}` }))
      expect(about.getAllByText(line).length).toBeGreaterThan(0)
      expect(about.queryByRole('button', { name: /^Copy/ })).toBeNull()
      await click('button', 'Close', about)
    }
  })
})

describe('a quest while it runs', () => {
  it('opens from the list beside the chat, and closing it ends nothing', async () => {
    const { engine } = await show({ over: has(claude), view: { activeQuests: [parser] } })
    await openParser()
    expect(within(run()).getByText('What happened')).toBeTruthy()
    await click('button', 'Close Parser')
    expect(screen.queryByRole('region', { name: 'Parser' })).toBeNull()
    expect(engine.closeTerminal).not.toHaveBeenCalled()
  })

  it('keeps an instruction that wasn’t sent while you look elsewhere', async () => {
    await show({ over: has(claude), view: { activeQuests: [parser] } })
    await openParser()
    await press(() => fireEvent.input(screen.getByRole('textbox', { name: 'Instruction for Claude Code' }), { target: { value: 'use a table' } }))
    await click('tab', 'Notes')
    await click('tab', 'Parser')
    expect((screen.getByRole('textbox', { name: 'Instruction for Claude Code' }) as HTMLTextAreaElement).value).toBe('use a table')
  })

  it('leaves words typed while an instruction is on its way', async () => {
    let arrive: () => void = () => {}
    await show({ over: { ...has(claude), tellSession: () => new Promise(resolve => { arrive = () => resolve({ ok: true, data: null }) }) }, view: { activeQuests: [parser] } })
    await openParser()
    const box = screen.getByRole('textbox', { name: 'Instruction for Claude Code' }) as HTMLTextAreaElement
    await press(() => fireEvent.input(box, { target: { value: 'use a table' } }))
    await press(() => fireEvent.keyDown(box, { key: 'Enter' }))
    await press(() => fireEvent.input(box, { target: { value: 'and sort it' } }))
    await press(() => arrive())
    expect(box.value).toBe('and sort it')
  })

  it('tells its session more, and keeps the words when it can’t take them', async () => {
    const tellSession = vi.fn<EngineApi['tellSession']>().mockResolvedValueOnce({ ok: false, error: { message: 'It is asking you something.' } }).mockResolvedValue({ ok: true, data: null })
    await show({ over: { ...has(claude), tellSession }, view: { activeQuests: [parser] } })
    await openParser()
    const box = screen.getByRole('textbox', { name: 'Instruction for Claude Code' }) as HTMLTextAreaElement
    await click('button', 'Send', within(run()))
    expect(screen.getByRole('alert').textContent).toBe('Write the instruction first.')
    await press(() => fireEvent.input(box, { target: { value: 'use a table' } }))
    await press(() => fireEvent.keyDown(box, { key: 'Enter' }))
    expect(screen.getByRole('alert').textContent).toBe('It is asking you something.')
    expect(box.value).toBe('use a table')
    await press(() => fireEvent.keyDown(box, { key: 'Enter' }))
    expect(tellSession).toHaveBeenLastCalledWith('c', 'use a table')
    expect(box.value).toBe('')
  })

  it('pauses at once, but asks before it stops', async () => {
    const { engine } = await show({ over: has(claude), view: { activeQuests: [parser] } })
    await openParser()
    await click('button', 'Pause')
    expect(engine.pauseSession).toHaveBeenCalledWith('c')
    await click('button', 'Stop', within(run()))
    expect(engine.closeTerminal).not.toHaveBeenCalled()
    await click('button', 'Stop', within(screen.getByRole('dialog')))
    expect(engine.closeTerminal).toHaveBeenCalledWith('c', true)
  })

  it('Take over puts you in its terminal, which then isn’t shown twice', async () => {
    await show({ over: has(claude), view: { activeQuests: [parser] }, first: { workspaces: { demo: { mode: 'companion', isDockOpen: true } } } })
    await openParser()
    await click('button', 'Take over')
    expect(screen.getByRole('tab', { name: 'Terminal' }).getAttribute('aria-selected')).toBe('true')
    await vi.waitFor(() => expect(focused).toContain('Claude Code'))
    expect(screen.getByText('This terminal is shown above, with its quest.')).toBeTruthy()
  })

  it('without a session it opens one inside, and says when that didn’t work', async () => {
    const openClaude = vi.fn<EngineApi['openClaude']>().mockResolvedValue({ ok: true, data: { kind: 'failed', message: 'No.', command: 'claude' } as never })
    await show({ over: { openClaude }, view: { activeQuests: [parser] } })
    await openParser()
    await click('button', 'Open Claude Code here')
    expect(openClaude).toHaveBeenCalledWith('demo', 'q-1', true)
    expect(screen.getByRole('alert').textContent).toMatch(/Couldn’t open it here/)
  })

  it('a session outside Queue-tea can’t be typed to, only brought forward', async () => {
    const outside = activeQuest({ ...parser, session: { state: 'open', allowance: null } })
    await show({ view: { activeQuests: [outside] } })
    await openParser()
    expect(screen.queryByRole('textbox', { name: /^Instruction for/ })).toBeNull()
    await click('button', 'Bring it forward')
    expect(actions.onOpenClaude).toHaveBeenCalledWith(outside)
  })

  it('a changed file opens in the quest’s own folder', async () => {
    const readChanges = vi.fn<EngineApi['readChanges']>(async () => ({ ok: true, data: { branch: 'task/parser', base: 'main', files: [{ path: 'src/parser.ts', from: null, kind: 'changed', added: 2, removed: 1 }] } }))
    const { engine } = await show({ over: { ...has(claude), readChanges }, view: { activeQuests: [parser] } })
    await openParser()
    await click('tab', 'Changes')
    expect(readChanges).toHaveBeenCalledWith({ realm: 'demo', questId: 'q-1' })
    await click('button', /src\/parser\.ts/)
    await click('button', 'Open it')
    expect(engine.readFile).toHaveBeenCalledWith({ realm: 'demo', questId: 'q-1' }, 'src/parser.ts')
    expect(screen.getByRole('tab', { name: 'parser.ts' })).toBeTruthy()
  })

  it('comes to the front with its terminal when its session starts', async () => {
    const { showTerminal, tellTerminals } = await show({ view: { activeQuests: [parser] } })
    await press(() => { tellTerminals([claude]); showTerminal(claude) })
    expect(within(run()).getByRole('tab', { name: 'Terminal' }).getAttribute('aria-selected')).toBe('true')
  })
})
