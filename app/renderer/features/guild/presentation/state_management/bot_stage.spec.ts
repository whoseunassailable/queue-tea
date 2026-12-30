// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { fakeScreen } from '../../test_support'
import type { FakeScreen } from '../../test_support'
import { createStage, NAP_AFTER_MS } from './bot_stage'
import type { Actor } from './bot_stage'

const actor = () => ({ element: document.createElement('div'), measure: vi.fn(), draw: vi.fn() }) satisfies Actor
const heard = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.filter(([type]) => type === 'pointermove').length

let screen: FakeScreen
beforeEach(() => {
  screen = fakeScreen()
})
afterEach(() => {
  screen.restore()
  vi.restoreAllMocks()
})

describe('the stage the helpers share', () => {
  it('runs one loop and hears the pointer once, however many helpers show', () => {
    const add = vi.spyOn(window, 'addEventListener')
    const stage = createStage()
    const actors = [actor(), actor(), actor()]
    for (const one of actors) stage.join(one)
    screen.show(...actors.map(a => a.element))

    expect(screen.waiting()).toBe(1)
    screen.play(3)

    expect(screen.waiting()).toBe(1)
    expect(heard(add)).toBe(1)
    for (const one of actors) expect(one.draw).toHaveBeenCalledTimes(3)
  })

  it('stops both when no helper is on screen, and starts them again when one is', () => {
    const [add, remove] = [vi.spyOn(window, 'addEventListener'), vi.spyOn(window, 'removeEventListener')]
    const stage = createStage()
    const one = actor()
    stage.join(one)
    expect(screen.waiting()).toBe(0)

    screen.show(one.element)
    screen.play(1)
    screen.hide(one.element)
    expect(screen.waiting()).toBe(0)
    expect(heard(remove)).toBe(1)

    screen.show(one.element)
    expect(screen.waiting()).toBe(1)
    expect(heard(add)).toBe(2)
  })

  it('stops both when the last helper is removed', () => {
    const remove = vi.spyOn(window, 'removeEventListener')
    const stage = createStage()
    const [one, two] = [actor(), actor()]
    const [leaveOne, leaveTwo] = [stage.join(one), stage.join(two)]
    screen.show(one.element, two.element)

    leaveOne()
    expect(screen.waiting()).toBe(1)
    leaveTwo()
    expect(screen.waiting()).toBe(0)
    expect(heard(remove)).toBe(1)
    expect(screen.watched()).toBe(0)
  })

  it('reads every place before it draws any, so one drawing never makes the next reading slow', () => {
    const order: string[] = []
    const stage = createStage()
    const actors = ['a', 'b'].map(name => ({ element: document.createElement('div'), measure: () => order.push(`read ${name}`), draw: () => order.push(`draw ${name}`) }))
    for (const one of actors) stage.join(one)
    screen.show(...actors.map(a => a.element))
    screen.play(1)

    expect(order).toEqual(['read a', 'read b', 'draw a', 'draw b'])
  })

  it('says where the pointer is, and that it has been away after fifteen seconds without moving', () => {
    const stage = createStage()
    const one = actor()
    stage.join(one)
    screen.show(one.element)
    screen.play(1)
    expect(one.draw).toHaveBeenLastCalledWith(expect.any(Number), { pointer: null, isAway: false })

    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 30, clientY: 40 }))
    screen.play(1)
    expect(one.draw).toHaveBeenLastCalledWith(expect.any(Number), { pointer: [30, 40], isAway: false })

    screen.wait(NAP_AFTER_MS + 100)
    screen.play(1)
    expect(one.draw).toHaveBeenLastCalledWith(expect.any(Number), { pointer: [30, 40], isAway: true })

    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 31, clientY: 40 }))
    screen.play(1)
    expect(one.draw).toHaveBeenLastCalledWith(expect.any(Number), { pointer: [31, 40], isAway: false })
  })

  it('keeps helpers still where a window cannot say what is on screen', () => {
    screen.restore()
    vi.stubGlobal('IntersectionObserver', undefined)
    const frames = vi.spyOn(window, 'requestAnimationFrame')
    const leave = createStage().join(actor())

    expect(frames).not.toHaveBeenCalled()
    expect(leave).not.toThrow()
    vi.unstubAllGlobals()
  })
})
