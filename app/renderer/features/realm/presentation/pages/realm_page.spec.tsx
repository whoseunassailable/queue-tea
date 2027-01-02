// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact'
import { useMemo, useState } from 'preact/hooks'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ChatMessage } from '../../../../../shared/chat'
import type { EngineApi, Settings } from '../../../../../shared/engine_api'
import type { TerminalInfo } from '../../../../../shared/terminal'
import { activeQuest, fakeEngine, helperJob, projectView, quest, QUEST_FACTS, terminal } from '../../../../test_support'
import { benches as makeBenches } from '../../../files/presentation/state_management/bench'
import { fileStores } from '../../../files/presentation/state_management/file_store'
import type { QuestActions } from '../../../quests/presentation/state_management/flow_keys'
import { useTerminals } from '../../../terminal/presentation/state_management/use_terminals'
import type { ReadableView } from '../../../workspace/state_management/workspace_store'
import { rooms as makeRooms } from '../state_management/rooms'
import { RealmPage } from './realm_page'
import type { Arriving } from './realm_page'

const focused: string[] = []
vi.mock('../../../terminal/data/xterm_screen', () => ({
  makeScreen: async (name: string) => ({ attach: () => {}, write: () => {}, reset: () => {}, focus: () => focused.push(name), fit: () => null, dispose: () => {} }),
}))

vi.mock('../../../files/data/monaco', () => ({ makeEditor: () => ({ show: () => {}, reveal: () => {}, format: async () => {}, focus: () => {}, dispose: () => {} }), makeDiff: () => ({ dispose: () => {} }), forgetFile: () => {}, learnFile: () => {} }))

const problems: string[] = []
const quests: string[] = []
const actions = Object.fromEntries(['onStart', 'onContinueIn', 'onFinish', 'onBack', 'onBackNow', 'onSealActive', 'onNotYet', 'onOpenClaude', 'onCheckAgain', 'onCancel', 'onCopy', 'onStepBudget'].map(name => [name, vi.fn()])) as unknown as QuestActions
const FIRST = { sky: 'day', isCalm: false, lastProject: null, folds: {}, terminal: 'terminal', chronicleScope: 'realm', letterKeys: true, realmAccounts: {} } as Settings

const Host = ({ engine, view, first }: { engine: EngineApi; view: ReadableView; first: Partial<Settings> }) => {
  const [settings, setSettings] = useState<Settings>({ ...FIRST, ...first })
  const [arriving, setArriving] = useState<Arriving | null>(null)
  const terminals = useTerminals(engine, message => problems.push(message), terminal => terminal.questId !== null && setArriving({ realm: terminal.realm, questId: terminal.questId }))
  const stores = useMemo(() => fileStores(engine), [engine])
  const benches = useMemo(makeBenches, [])
  const drafts = useMemo(() => new Map<string, string>(), [])
  const rooms = useMemo(makeRooms, [])

  return <RealmPage engine={engine} view={view} settings={settings} flow={undefined} actions={actions} terminals={terminals} stores={stores} benches={benches} drafts={drafts} rooms={rooms} mission={onWork => <><h1>Home as it was</h1><button type="button" onClick={() => onWork('q-1')}>To its work</button></>} arriving={arriving} onArrived={() => setArriving(null)} onQuest={id => quests.push(id)} onSettings={patch => setSettings(was => ({ ...was, ...patch }))} onNotes={() => {}} onSheet={() => {}} onProblem={message => problems.push(message)} />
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
  const draw = (now: Partial<ReadableView>) => <Host engine={fake.engine} view={projectView('demo', now) as ReadableView} first={first} />
  const { rerender } = render(draw(view))
  await settle()

  return { ...fake, drawAgain: (now: Partial<ReadableView>) => press(() => rerender(draw(now))) }
}
const parser = activeQuest({ id: 'q-1', title: 'Parser', worktreePath: '/code/demo-parser' })
const claude = terminal({ id: 'c', questId: 'q-1', kind: 'claude', name: 'Claude Code' })
const has = (...terminals: TerminalInfo[]) => ({ readTerminals: async () => ({ ok: true as const, data: terminals }) })
const said = (over: Partial<ChatMessage>): Pick<EngineApi, 'readChat'> => ({ readChat: async () => ({ ok: true, data: { messages: [{ id: 'm-1', at: 0, from: 'brewquest', to: null, text: 'Here', ...over }], answering: null, waiting: [], resting: [], brains: [{ kind: 'claude' }], brain: null } }) })
const run = () => screen.getByRole('region', { name: 'Parser' })
const columns = () => screen.getByRole('group', { name: 'What to show' })
const openParser = () => click('button', /Parser/, within(screen.getByRole('complementary', { name: 'Quests' })))

beforeEach(() => {
  problems.length = 0
  quests.length = 0
  focused.length = 0
  vi.clearAllMocks()
})
afterEach(cleanup)

const inHand = (count: number, over: (at: number) => Parameters<typeof activeQuest>[0] = () => ({})) => Array.from({ length: count }, (_, at) => activeQuest({ id: `h-${at + 1}`, title: `Hand ${at + 1}`, ...over(at + 1) }))
const canStart = (count: number) => Array.from({ length: count }, (_, at) => ({ kind: 'quest' as const, quest: quest({ id: `n-${at + 1}`, title: `Next ${at + 1}` }) }))
const block = (name: RegExp) => screen.getByRole('heading', { level: 2, name }).closest('section') as HTMLElement
const activeBlock = () => block(/^Active quests/)
const titles = (inside: HTMLElement) => within(inside).queryAllByRole('listitem').map(item => item.querySelector('b')!.textContent)

describe('the active quests', () => {
  it('five or fewer all show, with how many there are and no button', async () => {
    await show({ view: { activeQuests: inHand(5) } })
    expect(within(activeBlock()).getByRole('heading').textContent).toBe('Active quests · 5')
    expect(titles(activeBlock())).toEqual(['Hand 1', 'Hand 2', 'Hand 3', 'Hand 4', 'Hand 5'])
    expect(within(activeBlock()).queryByRole('button', { name: /^Show/ })).toBeNull()
  })

  it('more than five show the first five, those that need you first, and a button that says how many there are', async () => {
    await show({ over: has(terminal({ id: 'w', questId: 'h-8', kind: 'claude' })), view: { activeQuests: inHand(15, at => (at === 12 ? { review: { at: '2026-12-30T10:00:00+01:00', checked: null } } : {})) } })
    expect(within(activeBlock()).getByRole('heading').textContent).toBe('Active quests · 15')
    // One asks whether it is done, one's session waits; the rest keep their order.
    expect(titles(activeBlock())).toEqual(['Hand 12', 'Hand 8', 'Hand 1', 'Hand 2', 'Hand 3'])
    const all = within(activeBlock()).getByRole('button', { name: 'Show all 15 active quests' })
    expect(all.textContent).toBe('Show all 15')
    expect(all.getAttribute('aria-expanded')).toBe('false')
  })

  it('the button shows every one in place, in the same order, and folds them again', async () => {
    await show({ view: { activeQuests: inHand(15) } })
    const first = titles(activeBlock())
    await click('button', 'Show all 15 active quests')
    expect(titles(activeBlock())).toHaveLength(15)
    expect(titles(activeBlock()).slice(0, 5)).toEqual(first)
    const fewer = screen.getByRole('button', { name: 'Show fewer active quests' })
    expect(fewer.getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById(fewer.getAttribute('aria-controls')!)?.querySelectorAll('li')).toHaveLength(15)
    await press(() => fireEvent.click(fewer))
    expect(titles(activeBlock())).toEqual(first)
  })

  it('the quest that is open shows under the first five when it is folded away', async () => {
    await show({ view: { activeQuests: inHand(15) } })
    await click('button', 'Show all 15 active quests')
    await click('button', /^Hand 9/, within(activeBlock()))
    await click('button', 'Show fewer active quests')
    expect(titles(activeBlock())).toEqual(['Hand 1', 'Hand 2', 'Hand 3', 'Hand 4', 'Hand 5', 'Hand 9'])
    expect(within(activeBlock()).getByRole('button', { name: /^Hand 9/ }).getAttribute('aria-current')).toBe('true')
  })

  it('has no button once the sixth is the one that is open: nothing is left to show', async () => {
    await show({ view: { activeQuests: inHand(6) } })
    await click('button', 'Show all 6 active quests')
    await click('button', /^Hand 6/, within(activeBlock()))
    await click('button', 'Show fewer active quests')
    expect(titles(activeBlock())).toHaveLength(6)
    expect(within(activeBlock()).queryByRole('button', { name: /^Show/ })).toBeNull()
  })

  it('stays as it was left for the realm, while the app runs', async () => {
    await show({ view: { activeQuests: inHand(15) } })
    await click('button', 'Show all 15 active quests')
    await click('button', 'Mission Control')
    await click('button', 'Companion')
    expect(titles(activeBlock())).toHaveLength(15)
  })
})

describe('what can start', () => {
  const nextBlock = () => block(/^Can start/)

  it('shows five the same way, and the rest in place, each with its Start', async () => {
    await show({ view: { ready: canStart(34), canStart: 34 } })
    expect(within(nextBlock()).getByRole('heading').textContent).toBe('Can start · 34')
    expect(titles(nextBlock())).toHaveLength(5)
    await click('button', 'Show all 34 quests that can start')
    expect(titles(nextBlock())).toHaveLength(34)
    await click('button', 'Start Next 34')
    expect(actions.onStart).toHaveBeenCalledWith(expect.objectContaining({ id: 'n-34' }))
    expect(screen.queryByRole('button', { name: 'See all in Mission Control' })).toBeNull()
  })

  it('leads to Mission Control only when every quest waits for another', async () => {
    await show({ view: { ready: [], sealedCount: 3 } })
    await click('button', 'See all in Mission Control')
    expect(screen.getByRole('heading', { name: 'Home as it was' })).toBeTruthy()
  })
})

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
    await click('button', 'Hide the side panel')
    expect(screen.queryByRole('textbox', { name: 'Message to the realm’s helpers' })).toBeNull()
    await click('button', 'Show the side panel')
    expect(screen.getByRole('textbox', { name: 'Message to the realm’s helpers' })).toBeTruthy()
  })

  it('Mission Control leads to what a quest did, in Companion', async () => {
    await show({ view: { activeQuests: [parser] }, first: { workspaces: { demo: { mode: 'mission', isDockOpen: false } } } })
    await click('button', 'To its work')
    expect(screen.getByRole('button', { name: 'Companion' }).getAttribute('aria-pressed')).toBe('true')
    expect(within(run()).getByRole('tab', { name: 'Activity' })).toBeTruthy()
  })

  it('says first which quests need you, and opens them one after the other', async () => {
    const asks = activeQuest({ id: 'q-2', title: 'Lamp', review: { at: '2026-12-30T10:00:00+01:00', checked: null } })
    await show({ over: has(claude), view: { activeQuests: [parser, asks, activeQuest({ id: 'q-3', title: 'Gate' })] }, first: { workspaces: { demo: { mode: 'mission', isDockOpen: false } } } })
    expect(screen.queryByText(/in hand, idle/)).toBeNull()
    await click('button', '2 need you')
    // What is done and waits for a yes comes before a session that waits.
    expect(screen.getByRole('region', { name: 'Lamp' })).toBeTruthy()
    await click('button', '2 need you')
    expect(run()).toBeTruthy()
  })

  it('counts the helpers at work, and leads to one that asks', async () => {
    const ask = { id: 'r', kind: 'permission' as const, tool: 'Bash', what: 'npm test', why: null, detail: null, also: null, isCut: false }
    const jobs = [helperJob({ realm: 'demo', helper: 'tea-dd' }), helperJob({ realm: 'elsewhere', helper: 'chai-pter' })]
    const { tellHelpers } = await show({ over: { readHelpers: async () => ({ ok: true, data: jobs }) }, first: { workspaces: { demo: { mode: 'mission', isDockOpen: false } } } })
    expect(screen.queryByText('Nothing running')).toBeNull()
    expect(screen.getByRole('button', { name: '1 helper at work' })).toBeTruthy()
    await press(() => tellHelpers([{ ...jobs[0]!, asks: [ask] }]))
    await click('button', '1 helper asks you')
    expect(screen.getByRole('group', { name: 'Tea-DD asks for permission' })).toBeTruthy()
  })

  it('says it for one quest, beside what runs', async () => {
    await show({ over: has(claude, terminal({ id: 'l', questId: 'q-2', kind: 'local' })), view: { activeQuests: [parser, activeQuest({ id: 'q-2', title: 'Lamp' })] } })
    expect(screen.getByRole('button', { name: '1 needs you' })).toBeTruthy()
    expect(screen.getByText('1 quest running')).toBeTruthy()
  })

  it('says a quest’s priority and difficulty in full', async () => {
    await show({ view: { ready: [{ kind: 'quest', quest: quest({ id: 'q-3', title: 'Gate', priority: 'high', difficulty: 'medium' }) }] } })
    expect(screen.getByText('High · medium').getAttribute('title')).toBe('High priority · medium difficulty')
  })

  it('says when the quests in hand and the next ones are due', async () => {
    await show({ view: { activeQuests: [{ ...parser, due: '2001-02-03' }], ready: [{ kind: 'quest', quest: quest({ id: 'n', title: 'Next one', due: '2001-02-04' }) }] } })
    expect([...document.querySelectorAll('.rw-quests .due-tag')].map(el => el.textContent)).toEqual(['Overdue since 3 Feb 2001', 'Overdue since 4 Feb 2001'])
  })

  it('shows one column at a time where three don’t fit', async () => {
    await show({ width: 900 })
    expect(screen.queryByRole('complementary', { name: 'Helpers' })).toBeNull()
    await click('button', 'Helpers', within(columns()))
    await click('button', /^Talk to Tea-DD/)
    // Calling a helper leads back to the chat it is called in.
    expect((screen.getByRole('textbox', { name: 'Message to the realm’s helpers' }) as HTMLTextAreaElement).value).toBe('@Tea-DD ')
  })

  it('the columns keep their names, whatever is in front', async () => {
    await show({ width: 900, view: { activeQuests: [parser] } })
    const shown = () => within(columns()).getByRole('button', { pressed: true }).textContent
    expect(shown()).toBe('Talk')
    await click('tab', 'Notes')
    expect(shown()).toBe('Talk')
    await click('button', 'Quests', within(columns()))
    await openParser()
    expect(shown()).toBe('Talk')
  })

  it('begins with the files in Developer and with the chat in Companion, where one column shows', async () => {
    await show({ width: 900 })
    const shown = () => within(columns()).getByRole('button', { pressed: true }).textContent
    expect(shown()).toBe('Talk')
    await click('button', 'Developer')
    expect(shown()).toBe('Files')
    await click('button', 'Talk', within(columns()))
    await click('button', 'Companion')
    await click('button', 'Developer')
    expect(shown()).toBe('Files')
  })

  it('a file from the chat that you closed stays closed when you come back to Developer', async () => {
    await show({ over: said({ files: ['src/parser.ts'] }) })
    await click('button', 'parser.ts')
    expect(screen.getByRole('tab', { name: 'parser.ts' })).toBeTruthy()
    await click('button', 'Close parser.ts')
    expect(screen.queryByRole('tab', { name: 'parser.ts' })).toBeNull()
    await click('button', 'Companion')
    await click('button', 'Developer')
    expect(screen.queryByRole('tab', { name: 'parser.ts' })).toBeNull()
  })

  it('a file from the chat opens from the realm’s own folder, whichever folder Developer showed last', async () => {
    const { engine } = await show({ over: said({ files: ['src/parser.ts'] }), view: { activeQuests: [parser] }, first: { workspaces: { demo: { mode: 'developer', isDockOpen: false } } } })
    const folder = screen.getByRole('combobox', { name: 'Which folder' }) as HTMLSelectElement
    await press(() => fireEvent.change(folder, { target: { value: 'q-1' } }))
    expect(folder.value).toBe('q-1')
    await click('button', 'parser.ts')
    expect(vi.mocked(engine.readFile).mock.calls).toEqual([[{ realm: 'demo', questId: null }, 'src/parser.ts']])
  })

  it('Developer shows the files of the quest that was in front', async () => {
    await show({ view: { activeQuests: [parser] } })
    await openParser()
    await click('button', 'Developer')
    expect((screen.getByRole('combobox', { name: 'Which folder' }) as HTMLSelectElement).value).toBe('q-1')
  })

  it('keeps the folder of a quest that is no longer in hand while something there isn’t saved', async () => {
    const book = JSON.stringify({ cells: [], metadata: {}, nbformat: 4, nbformat_minor: 5 })
    const { drawAgain } = await show({
      view: { activeQuests: [parser] },
      first: { isAutoSaving: false, workspaces: { demo: { mode: 'developer', isDockOpen: false } } },
      over: { readFolder: async () => ({ ok: true, data: { entries: [{ name: 'a.ipynb', kind: 'file', isIgnored: false }], isCut: false } }), readFile: async () => ({ ok: true, data: { kind: 'text', text: book, stamp: 's', isReadOnly: false } }) },
    })
    const folder = () => screen.getByRole('combobox', { name: 'Which folder' }) as HTMLSelectElement
    await press(() => fireEvent.change(folder(), { target: { value: 'q-1' } }))
    await press(() => fireEvent.dblClick(screen.getByRole('treeitem', { name: /^a\.ipynb/ })))
    await click('button', 'Add code below')
    await drawAgain({ activeQuests: [] })
    expect(folder().value).toBe('q-1')
    expect(folder().selectedOptions[0]?.textContent).toBe('Parser, no longer in hand: not saved')
  })

  it('says where to look when a helper got stuck: Branches for a merge, the chat for the rest', async () => {
    const finished = Date.now()
    const { tellHelpers } = await show()
    await press(() => tellHelpers([helperJob({ helper: 'tea-concile', realm: 'demo', status: 'failed', merge: 'op-1', finished }), helperJob({ realm: 'demo', status: 'failed', finished })]))
    expect(screen.getByRole('button', { name: /^Talk to Tea-DD/ }).textContent).toContain('Stuck: see the chat')
    expect(screen.getByRole('button', { name: /^Talk to Tea-Concile/ }).textContent).toContain('Stuck: see Branches')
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

describe('a quest that works in the realm’s own folder', () => {
  const own = activeQuest({ id: 'q-2', title: 'Lamp', worktreePath: null })
  const developer = { workspaces: { demo: { mode: 'developer' as const, isDockOpen: false } } }
  const folder = () => (screen.getByRole('combobox', { name: 'Which folder' }) as HTMLSelectElement).value

  it('shows that folder beside it in Developer, not the one that was looked at before', async () => {
    await show({ view: { activeQuests: [parser, own] } })
    await openParser()
    await click('button', 'Developer')
    expect(folder()).toBe('q-1')
    await click('button', 'Companion')
    await click('button', /Lamp/, within(screen.getByRole('complementary', { name: 'Quests' })))
    await click('button', 'Developer')
    expect(folder()).toBe('')
  })

  it('so does one whose session just started', async () => {
    const { showTerminal, tellTerminals } = await show({ view: { activeQuests: [parser, own] }, first: developer })
    await press(() => { tellTerminals([claude]); showTerminal(claude) })
    expect(folder()).toBe('q-1')
    const lamp = terminal({ id: 'd', questId: 'q-2', kind: 'claude', name: 'Claude Code' })
    await press(() => { tellTerminals([claude, lamp]); showTerminal(lamp) })
    expect(folder()).toBe('')
  })
})

describe('the keyboard', () => {
  it('goes to the chat’s tab when a quest’s is closed', async () => {
    await show({ view: { activeQuests: [parser] } })
    await openParser()
    const close = screen.getByRole('button', { name: 'Close Parser' })
    close.focus()
    await press(() => fireEvent.click(close))
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Chat' }))
  })

  it('stays where it is when a terminal moves back to the dock', async () => {
    await show({ over: has(claude), view: { activeQuests: [parser] }, first: { workspaces: { demo: { mode: 'companion', isDockOpen: true } } } })
    await click('tab', /^Claude Code/)
    await openParser()
    await click('tab', 'Terminal')
    expect(focused).toEqual(['Claude Code'])
    await click('button', 'Take over')
    expect(focused).toHaveLength(2)
    await click('tab', 'Activity')
    await click('tab', 'Terminal')
    await click('tab', 'Chat')
    expect(focused).toHaveLength(2)
  })
})

describe('a quest whose session is over', () => {
  const over = { ...claude, hasLeft: true as const }

  it('can be opened again, and still shows what the session said last', async () => {
    const { engine } = await show({ over: { ...has(over), openClaude: vi.fn<EngineApi['openClaude']>(async () => ({ ok: true, data: { kind: 'opened', terminal: 'inside' } })) }, view: { activeQuests: [parser] } })
    expect(screen.queryByText('1 needs you')).toBeNull()
    await openParser()
    await click('tab', 'Terminal')
    expect(screen.queryByText('No session is open on this quest.')).toBeNull()
    expect(run().querySelector('.term-box')).toBeTruthy()
    expect(screen.queryByRole('textbox', { name: 'Instruction for Claude Code' })).toBeNull()
    await click('button', 'Open Claude Code here')
    expect(engine.openClaude).toHaveBeenCalledWith('demo', 'q-1', true)
  })

  it('says so in the dock, and isn’t drawn there while the quest shows it', async () => {
    await show({ over: has(over), view: { activeQuests: [parser] }, first: { workspaces: { demo: { mode: 'companion', isDockOpen: true } } } })
    expect(screen.getByRole('tab', { name: /^Claude Code · Parser/ }).textContent).toContain('ended')
    await openParser()
    await click('tab', 'Terminal')
    expect(screen.getByText('This terminal is shown above, with its quest.')).toBeTruthy()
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

  it.each([
    ['sent is gone from the box', { ok: true as const, data: null }, ''],
    ['refused is back in the box', { ok: false as const, error: { message: 'It is asking you something.' } }, 'use a table'],
  ])('an instruction on its way when you looked elsewhere, that was %s when you return', async (_, reply, left) => {
    let answer: () => void = () => {}
    await show({ over: { ...has(claude), tellSession: () => new Promise(done => { answer = () => done(reply) }) }, view: { activeQuests: [parser] } })
    await openParser()
    const box = () => screen.getByRole('textbox', { name: 'Instruction for Claude Code' }) as HTMLTextAreaElement
    await press(() => fireEvent.input(box(), { target: { value: 'use a table' } }))
    await press(() => fireEvent.keyDown(box(), { key: 'Enter' }))
    await click('tab', 'Notes')
    await press(() => answer())
    await click('tab', 'Parser')
    expect(box().value).toBe(left)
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
    await click('button', 'Pause this turn')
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

  it('its terminal comes to the dock once the panel that showed it is away', async () => {
    await show({ over: has(claude), view: { activeQuests: [parser] }, first: { workspaces: { demo: { mode: 'developer', isDockOpen: true } } } })
    await click('button', '1 needs you')
    await click('button', 'Take over')
    expect(screen.getByText('This terminal is shown above, with its quest.')).toBeTruthy()
    await click('button', 'Hide the side panel')
    expect(screen.queryByText('This terminal is shown above, with its quest.')).toBeNull()
  })

  it('without a session it opens one inside, and says when that didn’t work', async () => {
    const openClaude = vi.fn<EngineApi['openClaude']>().mockResolvedValue({ ok: true, data: { kind: 'failed', message: 'No.', command: 'claude' } as never })
    await show({ over: { openClaude }, view: { activeQuests: [parser] } })
    await openParser()
    await click('button', 'Open Claude Code here')
    expect(openClaude).toHaveBeenCalledWith('demo', 'q-1', true)
    expect(screen.getByRole('alert').textContent).toMatch(/Couldn’t open it here/)
  })

  it('says so when Codex has a window outside, which came forward instead', async () => {
    const openClaude = vi.fn<EngineApi['openClaude']>().mockResolvedValue({ ok: true, data: { kind: 'opened', terminal: 'terminal' } })
    await show({ over: { openClaude }, view: { activeQuests: [activeQuest({ ...parser, codexSince: '2026-12-30T10:00:00+01:00' })] } })
    await openParser()
    await click('button', 'Open Codex here')
    expect(problems).toEqual([expect.stringMatching(/already has a window outside Queue-tea/)])
    expect(screen.getByRole('tab', { name: 'Activity' }).getAttribute('aria-selected')).toBe('true')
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

  it('that looks done asks for it once, with one main button', async () => {
    const attention = [{ kind: 'looksDone' as const, text: '' }, { kind: 'question' as const, text: 'Which colour?' }]
    const readQuestFacts = async () => ({ ok: true as const, data: { ...QUEST_FACTS, recipe: { stages: [], steps: [], checks: [], attention } as never } })
    const asks = { ...parser, review: { at: '2026-12-30T10:00:00+01:00', checked: null } }
    const { drawAgain } = await show({ over: { readQuestFacts }, view: { activeQuests: [asks] } })
    await openParser()
    expect(within(run()).queryByText(/looks done\. Check it/)).toBeNull()
    expect(within(run()).getByText(/Which colour\?/)).toBeTruthy()
    expect([...run().querySelectorAll('.btn.primary')].map(one => one.textContent)).toEqual(['Yes, finish it…'])
    expect(screen.getByRole('button', { name: 'Open Claude Code here' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Open in Claude Code' })).toBeNull()
    await drawAgain({ activeQuests: [parser] })
    expect(within(run()).getByText(/looks done\. Check it/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Open Claude Code here' }).className).toBe('btn primary')
  })

  const change = (path: string) => ({ path, from: null, kind: 'changed' as const, added: 2, removed: 1 })
  const changes = (...paths: string[]) => ({ ok: true as const, data: { branch: 'main', base: 'main', files: paths.map(change) } })
  const developer = { workspaces: { demo: { mode: 'developer' as const, isDockOpen: false } } }
  const sides = () => within(screen.getByRole('group', { name: 'Files, search or changes' }))
  const pickFolder = (id: string) => press(() => fireEvent.change(screen.getByRole('combobox', { name: 'Which folder' }), { target: { value: id } }))

  it('lists its changes beside the files too, never an empty tab', async () => {
    await show({ over: { readChanges: async () => changes('src/parser.ts') }, view: { activeQuests: [parser] } })
    await openParser()
    await click('tab', 'Changes')
    await click('button', 'Developer')
    await click('button', 'Changes', sides())
    expect(screen.getAllByRole('button', { name: /src\/parser\.ts/ })).toHaveLength(2)
    await pickFolder('')
    await click('button', 'Changes', sides())
    expect(screen.getAllByRole('button', { name: /src\/parser\.ts/ })).toHaveLength(2)
    await pickFolder('q-1')
    await click('button', 'Hide the side panel')
    expect(screen.getAllByRole('button', { name: /src\/parser\.ts/ })).toHaveLength(1)
  })

  it('shows nothing of the folder before when the next one’s changes can’t be read', async () => {
    const readChanges: EngineApi['readChanges'] = async place => (place.questId === null ? changes('a.ts') : { ok: false, error: { message: 'Git is busy.' } })
    await show({ over: { readChanges }, view: { activeQuests: [parser] }, first: developer })
    // Each folder keeps its own side, so both are left on their changes.
    await pickFolder('q-1')
    await click('button', 'Changes', sides())
    await pickFolder('')
    await click('button', 'Changes', sides())
    expect(screen.getByRole('button', { name: /a\.ts/ })).toBeTruthy()
    await pickFolder('q-1')
    expect(screen.queryByRole('button', { name: /a\.ts/ })).toBeNull()
    expect(screen.getByText('Git is busy.')).toBeTruthy()
  })

  it('shows no other file’s change under the name of one that can’t be read', async () => {
    const readSides: EngineApi['readSides'] = async (_place, path) => (path === 'a.ts' ? { ok: true, data: { before: 'x', after: 'y', isBinary: false } } : { ok: false, error: { message: 'Gone.' } })
    await show({ over: { readChanges: async () => changes('a.ts', 'b.ts'), readSides }, first: developer })
    await click('button', 'Changes', sides())
    await click('button', /a\.ts/)
    expect(screen.getByRole('group', { name: 'What changed in a.ts' })).toBeTruthy()
    await click('button', /b\.ts/)
    expect(screen.queryByRole('group', { name: /^What changed in/ })).toBeNull()
    expect(screen.getByText('Gone.')).toBeTruthy()
  })

  it('comes to the front with its terminal when its session starts', async () => {
    const { showTerminal, tellTerminals } = await show({ view: { activeQuests: [parser] } })
    await press(() => { tellTerminals([claude]); showTerminal(claude) })
    expect(within(run()).getByRole('tab', { name: 'Terminal' }).getAttribute('aria-selected')).toBe('true')
  })

  it('comes to the front in a narrow window that shows the quests', async () => {
    const { showTerminal, tellTerminals } = await show({ width: 900, view: { activeQuests: [parser] } })
    await click('button', 'Quests', within(columns()))
    await press(() => { tellTerminals([claude]); showTerminal(claude) })
    expect(within(run()).getByRole('tab', { name: 'Terminal' }).getAttribute('aria-selected')).toBe('true')
  })

  it('comes to the front in Developer with the chat hidden', async () => {
    const { showTerminal, tellTerminals } = await show({ view: { activeQuests: [parser] }, first: { workspaces: { demo: { mode: 'developer', isDockOpen: false } } } })
    await click('button', 'Hide the side panel')
    await press(() => { tellTerminals([claude]); showTerminal(claude) })
    expect(within(run()).getByRole('tab', { name: 'Terminal' }).getAttribute('aria-selected')).toBe('true')
  })
})
