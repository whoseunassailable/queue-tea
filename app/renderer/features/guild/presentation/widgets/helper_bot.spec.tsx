// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CalmContext } from '../../../../core/widgets/calm'
import { CAST_IDS } from '../../domain/tea_ware/cast'
import type { CastId } from '../../domain/tea_ware/cast'
import { BOT_STATES } from '../../domain/tea_ware/pose'
import { NAP_AFTER_MS } from '../state_management/bot_stage'
import { fakeScreen } from '../../test_support'
import type { FakeScreen } from '../../test_support'
import { HelperBot } from './helper_bot'

const Bot = ({ id = 'tea-dd', mood = 'idle', size, isCalm = false }: { id?: CastId; mood?: string; size?: number; isCalm?: boolean }) => (
  <CalmContext.Provider value={isCalm}>
    <HelperBot id={id} mood={mood} size={size} />
  </CalmContext.Provider>
)

const svgIn = (box: Element) => box.querySelector('svg')!
const part = (box: Element, name: string) => box.querySelector(`[data-part="${name}"]`)
const place = { left: 100, top: 100, width: 120, height: 120, right: 220, bottom: 220, x: 100, y: 100, toJSON: () => ({}) }

let screen: FakeScreen
beforeEach(() => {
  screen = fakeScreen()
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(place)
})
afterEach(() => {
  cleanup()
  screen.restore()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const point = (x: number, y: number) => window.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: y }))
const play = (frames: number) => act(() => screen.play(frames))

describe('a helper drawn as tea-ware', () => {
  it.each(CAST_IDS)('%s looks different in each of its six states with motion off', id => {
    const drawings = BOT_STATES.map(mood => {
      const { container, unmount } = render(<Bot id={id} mood={mood} isCalm />)
      const svg = svgIn(container)
      expect(svg.classList.contains('bot')).toBe(true)
      expect(svg.classList.contains(mood)).toBe(true)
      // The ids its own gradients use are the only thing allowed to differ for no reason.
      const drawing = svg.innerHTML.replace(/P\d+-\d+/g, 'id')
      unmount()

      return drawing
    })

    expect(new Set(drawings).size).toBe(BOT_STATES.length)
  })

  it.each(CAST_IDS)("%s still tells its six states apart at the chat's 40 px, with no arms, tool or mark", id => {
    const drawings = BOT_STATES.map(mood => {
      const { container, unmount } = render(<Bot id={id} mood={mood} size={40} isCalm />)
      const drawing = svgIn(container).innerHTML.replace(/P\d+-\d+/g, 'id')
      unmount()

      return drawing
    })

    expect(new Set(drawings).size).toBe(BOT_STATES.length)
  })

  it.each([['done', 'sparkle'], ['failed', 'sweat'], ['asking', 'question'], ['idle', null], ['working', null], ['stopped', null]] as const)('%s shows the mark that says so', (mood, mark) => {
    const { container } = render(<Bot mood={mood} isCalm />)

    expect([...container.querySelectorAll('[data-mark]')].map(m => m.getAttribute('data-mark'))).toEqual(mark === null ? [] : [mark])
  })

  it('stays hidden from screen readers and holds no words or stops of its own', () => {
    const { container } = render(<Bot mood="asking" />)

    expect(svgIn(container).getAttribute('aria-hidden')).toBe('true')
    expect(container.textContent).toBe('')
    expect(container.querySelector('a, button, [tabindex], title')).toBeNull()
  })

  it('drops the arms and the tool at small sizes, and keeps them on the bench', () => {
    const { container: small } = render(<Bot size={36} />)
    expect(part(small, 'arm-0')).toBeNull()
    expect(part(small, 'tool-0')).toBeNull()
    expect(part(small, 'pupil')).not.toBeNull()
    expect(svgIn(small).getAttribute('viewBox')).toMatch(/^\d+ \d+ (\d+) \1$/)

    const { container: bench } = render(<Bot size={56} />)
    expect(part(bench, 'arm-0')).not.toBeNull()
    expect(part(bench, 'tool-0')).not.toBeNull()
  })

  it.each([120, 56, 36])('follows the pointer with its eyes at %i px', async size => {
    const { container } = render(<Bot size={size} />)
    screen.show(svgIn(container))
    await play(1)
    point(900, 160)
    await play(60)
    const right = part(container, 'pupil')!.getAttribute('transform')!
    point(-900, 160)
    await play(60)
    const left = part(container, 'pupil')!.getAttribute('transform')!

    expect(Number(/translate\((-?[\d.]+)/.exec(right)![1])).toBeGreaterThan(2)
    expect(Number(/translate\((-?[\d.]+)/.exec(left)![1])).toBeLessThan(-2)
  })

  it('shares one loop and one pointer listener with every other helper on the page, and stops both with the last', async () => {
    const [add, remove] = [vi.spyOn(window, 'addEventListener'), vi.spyOn(window, 'removeEventListener')]
    const heard = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.filter(([type]) => String(type).startsWith('pointer')).length
    const all = CAST_IDS.map(id => render(<Bot id={id} />))
    screen.show(...all.map(({ container }) => svgIn(container)))
    await play(1)
    point(900, 160)
    await play(60)

    expect(screen.waiting()).toBe(1)
    expect(heard(add)).toBe(1)
    for (const { container } of all) expect(Number(/translate\((-?[\d.]+)/.exec(part(container, 'pupil')!.getAttribute('transform')!)![1])).toBeGreaterThan(2)

    for (const { unmount } of all.slice(1)) unmount()
    expect(screen.waiting()).toBe(1)
    expect(heard(remove)).toBe(0)
    all[0]!.unmount()
    expect(screen.waiting()).toBe(0)
    expect(heard(remove)).toBe(1)
  })

  it('looks straight ahead while it has no size to look from', async () => {
    vi.mocked(Element.prototype.getBoundingClientRect).mockReturnValue({ ...place, width: 0, height: 0 })
    const { container } = render(<Bot />)
    screen.show(svgIn(container))
    point(900, 160)
    await play(30)

    expect(part(container, 'pupil')!.getAttribute('transform')).toBe('translate(0.00 0.00)')
  })

  it('sits down to nap once the pointer has been still, and wakes when it moves', async () => {
    const { container } = render(<Bot />)
    screen.show(svgIn(container))
    await play(1)
    screen.wait(NAP_AFTER_MS + 100)
    await play(30)
    expect(container.querySelector('[data-mark="zzz"]')).not.toBeNull()

    point(10, 10)
    await play(5)
    expect(container.querySelector('[data-mark="zzz"]')).toBeNull()
  })

  it('takes up its new state while it moves', async () => {
    const { container, rerender } = render(<Bot mood="working" />)
    screen.show(svgIn(container))
    await play(30)
    rerender(<Bot mood="done" />)
    await play(2)

    expect(container.querySelector('[data-mark="sparkle"]')).not.toBeNull()
    const before = part(container, 'body')!.getAttribute('transform')
    await play(20)
    expect(part(container, 'body')!.getAttribute('transform')).not.toBe(before)
  })

  it('keeps every part, the eyes included, still in Calm mode', async () => {
    const { container } = render(<Bot mood="working" isCalm />)
    const before = container.innerHTML
    screen.show(svgIn(container))
    point(900, 160)
    await play(30)

    expect(screen.waiting()).toBe(0)
    expect(screen.watched()).toBe(0)
    expect(container.innerHTML).toBe(before)
  })

  it('goes back to standing still when Calm mode is turned on, and moves again when it is off', async () => {
    const { container: still } = render(<Bot mood="asking" isCalm />)
    const expected = part(still, 'body')!.getAttribute('transform')
    const { container, rerender } = render(<Bot mood="asking" />)
    screen.show(svgIn(container))
    point(900, 160)
    await play(40)
    expect(part(container, 'body')!.getAttribute('transform')).not.toBe(expected)

    rerender(<Bot mood="asking" isCalm />)
    await act(() => {})
    expect(screen.waiting()).toBe(0)
    for (const name of ['body', 'pupil', 'arm-0', 'arm-1', 'foot-0', 'hat', 'face']) {
      expect(part(container, name)!.outerHTML.replace(/P\d+-\d+/g, 'id')).toBe(part(still, name)!.outerHTML.replace(/P\d+-\d+/g, 'id'))
    }

    rerender(<Bot mood="asking" />)
    await act(() => {})
    screen.show(svgIn(container))
    expect(screen.waiting()).toBe(1)
  })

  it('stands still when the computer asks for less motion, and listens for that changing', async () => {
    const media = { matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }
    vi.stubGlobal('matchMedia', () => media)
    const { container, unmount } = render(<Bot />)
    screen.show(svgIn(container))
    expect(screen.waiting()).toBe(0)

    media.matches = false
    await act(() => media.addEventListener.mock.calls[0]![1]())
    screen.show(svgIn(container))
    expect(screen.waiting()).toBe(1)

    unmount()
    expect(screen.waiting()).toBe(0)
    expect(media.removeEventListener).toHaveBeenCalled()
  })
})
