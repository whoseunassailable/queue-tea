import { describe, expect, it, vi } from 'vitest'

import type { Reply } from '../../../../../shared/engine_api'
import type { TerminalCaught } from '../../../../../shared/terminal'
import { fakeEngine, terminal } from '../../../../test_support'
import type { ScreenEvents } from '../../data/xterm_screen'
import { terminalScreens } from './terminal_screens'

const caught = (text: string, next: number, isCut = false): Reply<TerminalCaught> => ({ ok: true, data: { text, next, isCut } })
const flush = () => new Promise(resolve => setTimeout(resolve, 0))

const setUp = (reads: Reply<TerminalCaught>[]) => {
  const drawn: string[] = []
  const problems: string[] = []
  let events: ScreenEvents | undefined
  const dispose = vi.fn()
  const readTerminal = vi.fn(async () => reads.shift() ?? caught('', 0))
  const { engine } = fakeEngine({ readTerminal })
  const make = vi.fn(async (_: string, on: ScreenEvents) => {
    events = on

    return { attach: () => {}, write: (text: string) => drawn.push(text), reset: () => drawn.push('<reset>'), focus: () => {}, fit: () => null, dispose }
  })

  return { screens: terminalScreens(engine, message => problems.push(message), make), engine, make, drawn, problems, dispose, readTerminal, on: () => events! }
}

describe('a terminal’s drawing', () => {
  it('starts with what was printed before, then takes each new piece once', async () => {
    const it_ = setUp([caught('old', 2)])
    await it_.screens.screenOf(terminal())
    await it_.screens.print({ id: 'term-1', seq: 1, text: 'old again' })
    await it_.screens.print({ id: 'term-1', seq: 2, text: 'new' })
    expect(it_.drawn).toEqual(['old', 'new'])
  })

  it('is the same one when a page comes back to it', async () => {
    const it_ = setUp([caught('', 0)])
    const [a, b] = await Promise.all([it_.screens.screenOf(terminal()), it_.screens.screenOf(terminal())])
    expect(a).toBe(b)
    expect(it_.make).toHaveBeenCalledOnce()
  })

  it('asks for what it missed instead of showing output with a hole in it', async () => {
    const it_ = setUp([caught('a', 1), caught('bcd', 4)])
    await it_.screens.screenOf(terminal())
    await it_.screens.print({ id: 'term-1', seq: 3, text: 'd' })
    expect(it_.readTerminal).toHaveBeenLastCalledWith('term-1', 1)
    expect(it_.drawn).toEqual(['a', 'bcd'])
  })

  it('starts over when the oldest of it is gone', async () => {
    const it_ = setUp([caught('a', 1), caught('z', 90, true)])
    await it_.screens.screenOf(terminal())
    await it_.screens.print({ id: 'term-1', seq: 89, text: 'z' })
    expect(it_.drawn).toEqual(['a', '<reset>', 'z'])
  })

  it('loses nothing that comes while it is still catching up', async () => {
    let answer: (reply: Reply<TerminalCaught>) => void = () => {}
    const it_ = setUp([])
    it_.readTerminal.mockImplementationOnce(async () => caught('a', 1)).mockImplementationOnce(() => new Promise(resolve => { answer = resolve })).mockImplementationOnce(async () => caught('c', 3))
    await it_.screens.screenOf(terminal())
    const behind = it_.screens.print({ id: 'term-1', seq: 2, text: '?' })
    await flush()
    await it_.screens.print({ id: 'term-1', seq: 2, text: '?' })
    answer(caught('b', 2))
    await behind
    expect(it_.drawn).toEqual(['a', 'b', 'c'])
  })

  it('goes when its terminal is closed', async () => {
    const it_ = setUp([caught('', 0), caught('', 0)])
    await it_.screens.screenOf(terminal())
    it_.screens.keep([terminal({ id: 'term-2' })])
    await flush()
    expect(it_.dispose).toHaveBeenCalledOnce()
    await it_.screens.print({ id: 'term-1', seq: 0, text: 'x' })
    expect(it_.drawn).toEqual([''])
  })

  it('types, copies and opens links through the engine, and says when typing failed', async () => {
    const it_ = setUp([caught('', 0)])
    await it_.screens.screenOf(terminal())
    it_.on().onType('ls\r')
    it_.on().onSize(80, 24)
    it_.on().onCopy('text')
    vi.mocked(it_.engine.typeInTerminal).mockResolvedValueOnce({ ok: false, error: { message: 'That terminal has ended.' } })
    it_.on().onType('x')
    await flush()
    expect(it_.engine.typeInTerminal).toHaveBeenCalledWith('term-1', 'ls\r')
    expect(it_.engine.sizeTerminal).toHaveBeenCalledWith('term-1', 80, 24)
    expect(it_.engine.copyText).toHaveBeenCalledWith('text')
    expect(it_.problems).toEqual(['That terminal has ended.'])
  })

  it('tries again after a drawing that couldn’t load', async () => {
    const it_ = setUp([caught('', 0)])
    it_.make.mockRejectedValueOnce(new Error('no chunk'))
    await expect(it_.screens.screenOf(terminal())).rejects.toThrow('no chunk')
    await it_.screens.screenOf(terminal())
    expect(it_.make).toHaveBeenCalledTimes(2)
  })
})
