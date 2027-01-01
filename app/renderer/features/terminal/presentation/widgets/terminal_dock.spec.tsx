// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact'
import { useState } from 'preact/hooks'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { TerminalInfo } from '../../../../../shared/terminal'
import { fakeEngine, terminal } from '../../../../test_support'
import { useTerminals } from '../state_management/use_terminals'
import { TerminalDock } from './terminal_dock'

const attached: string[] = []
const focused: string[] = []
vi.mock('../../data/xterm_screen', () => ({
  makeScreen: async (name: string) => ({ attach: () => attached.push(name), write: () => {}, reset: () => {}, focus: () => focused.push(name), fit: () => null, dispose: () => {} }),
}))

const problems: string[] = []
const shown: TerminalInfo[] = []
const heights: number[] = []
const Host = ({ engine, isOpen: first = true, inView = null, elsewhere = null, isNarrow = false }: { engine: EngineApi; isOpen?: boolean; inView?: string | null; elsewhere?: string | null; isNarrow?: boolean }) => {
  const terminals = useTerminals(engine, message => problems.push(message), it_ => shown.push(it_))
  const [isOpen, setOpen] = useState(first)

  return <TerminalDock engine={engine} realm={{ key: 'demo', name: 'demo' }} quests={[{ id: 'q-1', title: 'Parser', hasFolder: true }, { id: 'q-2', title: 'No folder', hasFolder: false }]} terminals={terminals} inView={inView} elsewhere={elsewhere} isNarrow={isNarrow} isOpen={isOpen} height={260} onOpen={setOpen} onHeight={height => heights.push(height)} />
}
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) })
const press = async (work: () => unknown) => {
  work()
  await settle()
}
const show = async (over: Partial<EngineApi> = {}, isOpen = true) => {
  const fake = fakeEngine(over)
  render(<Host engine={fake.engine} isOpen={isOpen} />)
  await settle()

  return fake
}
const has = (...terminals: TerminalInfo[]) => ({ readTerminals: async () => ({ ok: true as const, data: terminals }) })

beforeEach(() => {
  attached.length = 0
  focused.length = 0
  problems.length = 0
  shown.length = 0
  heights.length = 0
})
afterEach(cleanup)

describe('the terminal dock', () => {
  it('says there is none yet and opens the first one in the realm', async () => {
    const { engine } = await show()
    expect(screen.getByText('No terminal is open in demo.')).toBeTruthy()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Open a terminal' })))
    expect(engine.openTerminal).toHaveBeenCalledWith('demo', { shell: null, questId: null })
  })

  it('gives the keyboard to one that was opened or pressed, and leaves it on the tabs while they are walked', async () => {
    const two = [terminal({ id: 'a', name: 'Zsh' }), terminal({ id: 'b', name: 'Bash' })]
    await show(has(...two))
    expect(focused).toEqual([])
    const tab = (name: string) => screen.getByRole('tab', { name })
    await press(() => fireEvent.click(tab('Bash')))
    expect(focused).toEqual(['Bash'])
    await press(() => fireEvent.click(tab('Bash')))
    expect(focused).toEqual(['Bash', 'Bash'])
    tab('Bash').focus()
    await press(() => fireEvent.keyDown(tab('Bash'), { key: 'ArrowLeft' }))
    await press(() => fireEvent.keyDown(tab('Zsh'), { key: 'ArrowRight' }))
    expect(tab('Bash').getAttribute('aria-selected')).toBe('true')
    expect(focused).toEqual(['Bash', 'Bash'])
    expect(document.activeElement).toBe(tab('Bash'))
  })

  it('keeps the keyboard among the tabs when one is closed', async () => {
    const [a, b] = [terminal({ id: 'a', name: 'Zsh' }), terminal({ id: 'b', name: 'Bash' })]
    const { tellTerminals } = await show({ ...has(a, b), closeTerminal: async () => { tellTerminals([a]); return { ok: true, data: { kind: 'closed' } } } })
    const close = screen.getByRole('button', { name: 'Close Bash' })
    close.focus()
    await press(() => fireEvent.click(close))
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Zsh' }))
  })

  it('opens the first one where the files in view are', async () => {
    const { engine } = fakeEngine({})
    render(<Host engine={engine} isOpen={false} inView="q-1" />)
    await settle()
    await press(() => fireEvent.click(screen.getByRole('button', { name: /Terminal/ })))
    expect(engine.openTerminal).toHaveBeenCalledWith('demo', { shell: null, questId: 'q-1' })
  })

  it('opens it in the realm when the files in view are of a quest that left', async () => {
    const { engine } = fakeEngine({})
    render(<Host engine={engine} inView="gone" />)
    await settle()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Open a terminal' })))
    expect(engine.openTerminal).toHaveBeenCalledWith('demo', { shell: null, questId: null })
  })

  it('shows the realm’s own terminals only, and the newest in front', async () => {
    await show(has(terminal({ id: 'a', name: 'Zsh' }), terminal({ id: 'b', name: 'Claude Code', kind: 'claude', questId: 'q-1' }), terminal({ id: 'c', realm: 'other', name: 'Elsewhere' })))
    expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['Zsh', 'Claude Code · Parser'])
    expect(screen.getByRole('tab', { name: 'Claude Code · Parser' }).getAttribute('aria-selected')).toBe('true')
    await vi.waitFor(() => expect(attached).toEqual(['Claude Code']))
  })

  it('says so when the one in front is drawn above with its quest, and draws the others', async () => {
    const { engine } = fakeEngine(has(terminal({ id: 'a', name: 'Zsh' }), terminal({ id: 'b', name: 'Claude Code', kind: 'claude', questId: 'q-1' })))
    render(<Host engine={engine} elsewhere="b" />)
    await settle()
    expect(screen.getByText('This terminal is shown above, with its quest.')).toBeTruthy()
    expect(attached).toEqual([])
    await press(() => fireEvent.click(screen.getByRole('tab', { name: 'Zsh' })))
    await vi.waitFor(() => expect(attached).toEqual(['Zsh']))
    expect(screen.queryByText('This terminal is shown above, with its quest.')).toBeNull()
  })

  it('brings a new one to the front, though the list that holds it comes later', async () => {
    const list = ['a', 'b', 'c'].map(id => terminal({ id, name: id }))
    const fake = await show({ ...has(list[0]!, list[1]!), openTerminal: vi.fn(async () => ({ ok: true as const, data: list[2]! })) })
    await press(() => fireEvent.click(screen.getByRole('tab', { name: 'a' })))
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'New terminal' })))
    await press(() => fireEvent.click(screen.getByRole('menuitem', { name: 'New Git Bash', hidden: true })))
    await act(async () => fake.tellTerminals(list))
    expect(screen.getByRole('tab', { name: 'c' }).getAttribute('aria-selected')).toBe('true')
  })

  it('puts a new one beside the one in front, in the same folder, and goes back to one', async () => {
    const first = terminal({ id: 'a', name: 'Zsh', questId: 'q-1' })
    const second = terminal({ id: 'b', name: 'Bash', questId: 'q-1' })
    const fake = await show({ ...has(first), openTerminal: vi.fn(async () => ({ ok: true as const, data: second })) })
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Split' })))
    // Its place is kept until the list that holds it comes.
    await act(async () => fake.tellTerminals([first, second]))
    expect(fake.engine.openTerminal).toHaveBeenCalledWith('demo', { shell: null, questId: 'q-1' })
    const panels = () => screen.getAllByRole('tabpanel').map(panel => panel.getAttribute('aria-label'))
    const isFront = (name: string) => screen.getByRole('tab', { name }).getAttribute('aria-selected')
    expect(panels()).toEqual(['Zsh · Parser', 'Bash · Parser'])
    expect(isFront('Bash · Parser')).toBe('true')
    // The keyboard goes where you press, and nothing changes place.
    await press(() => fireEvent.pointerDown(screen.getByRole('tabpanel', { name: 'Zsh · Parser' })))
    expect(isFront('Zsh · Parser')).toBe('true')
    expect(panels()).toEqual(['Zsh · Parser', 'Bash · Parser'])
    expect(screen.queryByRole('button', { name: 'Split' })).toBeNull()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Show one' })))
    expect(panels()).toEqual(['Zsh · Parser'])
    expect(screen.getAllByRole('tab')).toHaveLength(2)
  })

  it('draws one where two have no room, and says so for one that is drawn above', async () => {
    const list = [terminal({ id: 'a', name: 'Zsh' }), terminal({ id: 'b', name: 'Bash' })]
    const fake = fakeEngine({ ...has(list[0]!), openTerminal: vi.fn(async () => ({ ok: true as const, data: list[1]! })) })
    const { rerender } = render(<Host engine={fake.engine} elsewhere="a" />)
    await settle()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Split' })))
    await act(async () => fake.tellTerminals(list))
    expect(within(screen.getByRole('tabpanel', { name: 'Zsh' })).getByText('This terminal is shown above, with its quest.')).toBeTruthy()
    await vi.waitFor(() => expect(attached).toContain('Bash'))
    rerender(<Host engine={fake.engine} elsewhere="a" isNarrow />)
    expect(screen.getAllByRole('tabpanel').map(panel => panel.getAttribute('aria-label'))).toEqual(['Bash'])
    expect(screen.queryByRole('button', { name: /Split|Show one/ })).toBeNull()
  })

  it('moves between terminals with the arrows', async () => {
    await show(has(terminal({ id: 'a', name: 'Zsh' }), terminal({ id: 'b', name: 'Bash' })))
    await press(() => fireEvent.keyDown(screen.getByRole('tab', { name: 'Bash' }), { key: 'ArrowRight' }))
    expect(screen.getByRole('tab', { name: 'Zsh' }).getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Zsh' }))
  })

  it('offers each shell, and the folder of each quest that has one', async () => {
    const { engine } = await show()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'New terminal' })))
    expect(screen.getAllByRole('menuitem', { hidden: true }).map(item => item.textContent)).toEqual(['New PowerShell 7', 'New Git Bash', 'In the folder of Parser'])
    await press(() => fireEvent.click(screen.getByRole('menuitem', { name: 'In the folder of Parser', hidden: true })))
    expect(engine.openTerminal).toHaveBeenCalledWith('demo', { shell: null, questId: 'q-1' })
  })

  it('asks before it closes one with work in it, and leaves it when told to', async () => {
    const closeTerminal = vi.fn(async (_: string, isSure: boolean) => ({ ok: true as const, data: isSure ? { kind: 'closed' as const } : { kind: 'busy' as const, running: ['node'] } }))
    await show({ ...has(terminal({ id: 'a', name: 'Zsh' })), closeTerminal })
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Close Zsh' })))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('node still runs in it. Closing the terminal ends that.')).toBeTruthy()
    await press(() => fireEvent.click(within(dialog).getByRole('button', { name: 'Keep it open' })))
    expect(closeTerminal).toHaveBeenCalledTimes(1)
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Close Zsh' })))
    await press(() => fireEvent.submit(screen.getByRole('dialog')))
    expect(closeTerminal).toHaveBeenLastCalledWith('a', true)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('says how one ended, and keeps it to read', async () => {
    const fake = await show(has(terminal({ id: 'a', name: 'Zsh' })))
    await act(async () => fake.tellTerminals([terminal({ id: 'a', name: 'Zsh', state: 'ended', exitCode: 3 })]))
    expect(screen.getByRole('tab').textContent).toBe('Zsh ended with 3')
  })

  it('brings a session to the front when main shows it', async () => {
    const session = terminal({ id: 'b', name: 'Codex', kind: 'codex' })
    const fake = await show(has(terminal({ id: 'a', name: 'Zsh' }), session, terminal({ id: 'c', name: 'Bash' })))
    await act(async () => fake.showTerminal(session))
    expect(screen.getByRole('tab', { name: 'Codex' }).getAttribute('aria-selected')).toBe('true')
    expect(shown).toEqual([session])
  })

  it('keeps what main said while the list was still being read', async () => {
    let answer: (list: TerminalInfo[]) => void = () => {}
    const { tellTerminals } = await show({ readTerminals: () => new Promise(done => { answer = data => done({ ok: true, data }) }) })
    await press(() => tellTerminals([terminal({ id: 'a', name: 'Zsh' })]))
    await press(() => answer([]))
    expect(screen.getByRole('tab', { name: 'Zsh' })).toBeTruthy()
  })

  it('says a failed read in place, and a failed opening where the app says things', async () => {
    await show({ readTerminals: async () => ({ ok: false, error: { message: 'Couldn’t read.' } }) })
    expect(screen.getByRole('alert').textContent).toContain('Couldn’t read.')
    cleanup()
    await show({ openTerminal: async () => ({ ok: false, error: { message: 'No folder.' } }) })
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Open a terminal' })))
    expect(problems).toEqual(['No folder.'])
  })

  it('closed, is one bar that says how many are open; opening it on none opens one', async () => {
    const { engine } = await show({}, false)
    expect(screen.queryByRole('tablist')).toBeNull()
    await press(() => fireEvent.click(screen.getByRole('button', { name: /Terminal/ })))
    expect(engine.openTerminal).toHaveBeenCalledOnce()
  })

  it('is made taller by keyboard, within its limits', async () => {
    await show()
    fireEvent.keyDown(screen.getByRole('separator', { name: 'Terminal height' }), { key: 'ArrowUp' })
    fireEvent.keyDown(screen.getByRole('separator', { name: 'Terminal height' }), { key: 'ArrowDown' })
    expect(heights).toEqual([284, 236])
  })

  it('leaves most of a narrow window to what is above it, whatever height was picked', async () => {
    window.innerHeight = 500
    const { engine } = fakeEngine({})
    render(<Host engine={engine} isNarrow />)
    await settle()
    const edge = screen.getByRole('separator', { name: 'Terminal height' })
    expect([edge.getAttribute('aria-valuenow'), edge.getAttribute('aria-valuemax')]).toEqual(['200', '200'])
    fireEvent.keyDown(edge, { key: 'ArrowDown' })
    expect(heights).toEqual([176])
    window.innerHeight = 768
  })
})
