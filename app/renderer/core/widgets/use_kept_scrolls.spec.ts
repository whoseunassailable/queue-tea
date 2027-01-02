// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/preact'
import { h } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { scrollKey, scrollOf } from '../domain/scroll_memory'
import { SETTLES_WITHIN_MS, useKeptScrolls } from './use_kept_scrolls'
import type { ScrollStore } from './use_kept_scrolls'

const HEIGHT = 100
const TAKES_OVER = ['wheel', 'pointerdown', 'touchstart', 'keydown']
const HEARD = ['scroll', ...TAKES_OVER]

// jsdom lays nothing out: a box scrolls as far as its name's room says.
const rooms = new Map<string, number>()

// The animation frames that wait, run by hand, and the time they see.
let frames = new Map<number, FrameRequestCallback>()
let lastFrame = 0
let now = 0
const playFrame = (at = now) => {
  now = at
  const due = [...frames.values()]
  frames = new Map()
  for (const run of due) run(now)
}

// The listeners on any element, and the observers, that are still there.
type Listener = { on: EventTarget; type: string; heard: unknown; isCapture: boolean }
let listeners: Listener[] = []
let added = 0
const listening = (type: string) => listeners.filter(one => one.type === type).map(one => one.on)
let observed: Node[] = []

beforeEach(() => {
  rooms.clear()
  frames = new Map()
  listeners = []
  observed = []
  added = now = 0
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => HEIGHT })
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return HEIGHT + (rooms.get(this.getAttribute('data-scroll') ?? '') ?? 0)
    },
  })
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
    frames.set(++lastFrame, run)

    return lastFrame
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))

  const { addEventListener, removeEventListener } = EventTarget.prototype
  const drop = (gone: Listener) => {
    listeners = listeners.filter(one => one.on !== gone.on || one.type !== gone.type || one.heard !== gone.heard || one.isCapture !== gone.isCapture)
  }
  const listenerOf = (on: EventTarget, type: string, heard: unknown, options?: boolean | EventListenerOptions): Listener => ({ on, type, heard, isCapture: typeof options === 'object' ? options.capture === true : options === true })
  vi.spyOn(EventTarget.prototype, 'addEventListener').mockImplementation(function (this: EventTarget, type, heard, options) {
    addEventListener.call(this, type, heard, options)
    if (!HEARD.includes(type)) return
    const one = listenerOf(this, type, heard, options)
    drop(one)
    listeners.push(one)
    added++
    if (typeof options === 'object') options.signal?.addEventListener('abort', () => drop(one))
  })
  vi.spyOn(EventTarget.prototype, 'removeEventListener').mockImplementation(function (this: EventTarget, type, heard, options) {
    removeEventListener.call(this, type, heard, options)
    drop(listenerOf(this, type, heard, options))
  })

  const Observer = MutationObserver
  vi.stubGlobal(
    'MutationObserver',
    class extends Observer {
      private seen: Node[] = []
      override observe(target: Node, options?: MutationObserverInit) {
        super.observe(target, options)
        this.seen.push(target)
        observed.push(target)
      }
      override disconnect() {
        super.disconnect()
        observed = observed.filter(node => !this.seen.includes(node))
        this.seen = []
      }
    },
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight')
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight')
})

type Shown = { realm?: string | null; page?: string; boxes?: string[]; root?: string; at?: number; onLaidOut?: () => void }

// The app's frame: the root, one box for each name, and something to press that is no box.
const Frame = ({ store, realm = 'demo', page = 'home', boxes = ['list'], root, at, onLaidOut }: Shown & { store: ScrollStore }) => {
  const ref = useRef<HTMLElement>(null)
  useKeptScrolls(ref, realm, page, store)
  useLayoutEffect(() => onLaidOut?.())

  return h(
    'main',
    { ref, 'data-scroll': root },
    h('button', { type: 'button' }, 'Press'),
    boxes.map(name =>
      h('div', {
        key: name,
        'data-scroll': name,
        ref: (box: HTMLDivElement | null) => {
          if (box && at !== undefined) box.scrollTop = at
        },
      }),
    ),
  )
}

type Place = [page: string, box: string, top: number]
const storeOf = (...places: Place[]): ScrollStore => ({ current: new Map(places.map(([page, box, top]) => [scrollKey('demo', page, box), top])) })

const show = (store: ScrollStore, first: Shown = {}) => {
  const view = render(h(Frame, { store, ...first }))

  return { redraw: (next: Shown) => view.rerender(h(Frame, { store, ...next })), leave: () => view.unmount() }
}

const rootOf = () => document.querySelector('main')!
const boxOf = (name: string) => document.querySelector<HTMLElement>(`[data-scroll="${name}"]`)!
const keptOf = (store: ScrollStore, page: string, box: string, realm: string | null = 'demo') => scrollOf(store.current, scrollKey(realm, page, box))

// Scroll events don't bubble.
const scrollEvent = (element: Element) => element.dispatchEvent(new Event('scroll'))
const scrollTo = (element: Element, top: number) => {
  element.scrollTop = top
  scrollEvent(element)
}
const fire = (element: Element, type: string) => element.dispatchEvent(new Event(type, { bubbles: true }))

// A MutationObserver is told once the code that changed the page has run.
const noticed = () =>
  act(async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve()
  })

const newBox = (name: string) => {
  const box = document.createElement('div')
  box.setAttribute('data-scroll', name)

  return box
}

it('a box may take 3 seconds to get back to its place', () => {
  expect(SETTLES_WITHIN_MS).toBe(3000)
})

describe('keeping where a box is', () => {
  it('keeps the place of a box that is scrolled, under its realm, page and name', () => {
    const store = storeOf()
    show(store, { boxes: ['list', 'pane'] })

    scrollTo(boxOf('list'), 120)
    scrollTo(boxOf('pane'), 40)

    expect([...store.current]).toEqual([
      [scrollKey('demo', 'home', 'list'), 120],
      [scrollKey('demo', 'home', 'pane'), 40],
    ])
  })

  it('keeps the place of the root when it is a box itself', () => {
    const store = storeOf()
    show(store, { root: 'frame' })

    scrollTo(rootOf(), 70)

    expect(keptOf(store, 'home', 'frame')).toBe(70)
  })

  it('keeps the place of a box whose name is empty, and with no realm', () => {
    const store = storeOf()
    show(store, { realm: null, boxes: [''] })

    scrollTo(boxOf(''), 70)

    expect(keptOf(store, 'home', '', null)).toBe(70)
  })

  it('forgets a box that is scrolled back to its top', () => {
    const store = storeOf()
    show(store)

    scrollTo(boxOf('list'), 120)
    scrollTo(boxOf('list'), 0)

    expect(store.current.size).toBe(0)
  })

  it('keeps nothing when something that is no box scrolls, inside a box or not', () => {
    const store = storeOf(['home', 'list', 60])
    rooms.set('list', 500)
    show(store, { root: 'frame' })
    const before = store.current
    const inner = boxOf('list').appendChild(document.createElement('p'))

    scrollTo(inner, 30)
    scrollTo(document.querySelector('button')!, 30)

    expect(store.current).toBe(before)
  })

  it('adds to what the store holds at that moment, not to what it held at the first draw', () => {
    const store = storeOf()
    show(store)
    store.current = new Map([['from elsewhere', 9]])

    scrollTo(boxOf('list'), 120)

    expect([...store.current]).toEqual([['from elsewhere', 9], [scrollKey('demo', 'home', 'list'), 120]])
  })

  it('keeps it under the realm and page of the newest draw', () => {
    const store = storeOf()
    const { redraw } = show(store, { realm: null, page: 'home' })
    redraw({ realm: 'other', page: 'plan' })

    scrollTo(boxOf('list'), 120)

    expect([...store.current]).toEqual([[scrollKey('other', 'plan', 'list'), 120]])
  })

  it('does not take a half-way stop for the place while the box is on its way', () => {
    const store = storeOf(['home', 'list', 500])
    rooms.set('list', 200)
    show(store)
    expect(boxOf('list').scrollTop).toBe(200)

    scrollEvent(boxOf('list'))

    expect(keptOf(store, 'home', 'list')).toBe(500)
  })

  it('keeps the place again once the box has got there', () => {
    const store = storeOf(['home', 'list', 500])
    rooms.set('list', 800)
    show(store)

    scrollTo(boxOf('list'), 640)

    expect(keptOf(store, 'home', 'list')).toBe(640)
  })

  it('hears scrolling through one listener, on the root', () => {
    show(storeOf(), { boxes: ['list', 'pane', 'notes'] })

    expect(listening('scroll')).toEqual([rootOf()])
  })
})

describe('the first draw', () => {
  it('puts each box with a kept place back there', () => {
    rooms.set('list', 1000).set('pane', 1000).set('frame', 1000)
    show(storeOf(['home', 'list', 300], ['home', 'pane', 45], ['home', 'frame', 20]), { root: 'frame', boxes: ['list', 'pane'] })

    expect([boxOf('list').scrollTop, boxOf('pane').scrollTop, rootOf().scrollTop]).toEqual([300, 45, 20])
    expect(frames.size, 'frames that wait once every box is there').toBe(0)
  })

  it('leaves a box with no kept place where it is', () => {
    rooms.set('list', 1000)
    show(storeOf(['plan', 'list', 300]), { at: 80 })

    expect(boxOf('list').scrollTop).toBe(80)
    expect(frames.size).toBe(0)
  })
})

describe('a box on its way', () => {
  it('goes as far as it can, and on in the next frames as its content loads, until it is there', () => {
    rooms.set('list', 200)
    show(storeOf(['home', 'list', 500]))
    expect(boxOf('list').scrollTop).toBe(200)
    expect(frames.size).toBe(1)

    rooms.set('list', 350)
    playFrame(16)
    expect(boxOf('list').scrollTop).toBe(350)
    expect(frames.size).toBe(1)

    rooms.set('list', 500)
    playFrame(32)
    expect(boxOf('list').scrollTop).toBe(500)
    expect(frames.size, 'frames that wait once the box is there').toBe(0)
  })

  it('keeps one frame waiting, however many boxes are on their way', async () => {
    show(storeOf(['home', 'list', 500], ['home', 'pane', 500], ['home', 'notes', 500], ['home', 'late', 500]), { boxes: ['list', 'pane', 'notes'] })
    expect(frames.size, 'after the first draw').toBe(1)

    playFrame(16)
    expect(frames.size, 'after a frame').toBe(1)

    rootOf().append(newBox('late'))
    await noticed()
    expect(frames.size, 'after one more box appeared').toBe(1)

    rooms.set('list', 500)
    playFrame(32)
    expect(frames.size, 'with one box there and three on their way').toBe(1)
  })

  it('goes on trying until 3 seconds have passed, then is left where it is', () => {
    const store = storeOf(['home', 'list', 500])
    rooms.set('list', 200)
    show(store)

    for (const at of [1000, 2000, 2998]) playFrame(at)
    rooms.set('list', 300)
    playFrame(2999)
    expect(boxOf('list').scrollTop, 'just before 3 seconds').toBe(300)

    rooms.set('list', 1000)
    playFrame(3001)
    expect(boxOf('list').scrollTop, 'just after 3 seconds').toBe(300)
    expect(frames.size).toBe(0)

    scrollTo(boxOf('list'), 310)
    expect(keptOf(store, 'home', 'list'), 'the place it is scrolled to after that').toBe(310)
  })

  it('has its own 3 seconds from when it started, not from the first draw', async () => {
    now = 50_000
    show(storeOf(['home', 'list', 500], ['home', 'late', 500]))
    playFrame(52_000)
    rootOf().append(newBox('late'))
    await noticed()

    playFrame(53_001)
    rooms.set('list', 1000).set('late', 400)
    playFrame(54_999)

    expect(boxOf('list').scrollTop, 'the one that started first').toBe(0)
    expect(boxOf('late').scrollTop, 'the one that started 2 seconds later').toBe(400)
  })

  it.each(TAKES_OVER)('is left where it is when the person takes over with %s, and so is every other', type => {
    const store = storeOf(['home', 'list', 500], ['home', 'pane', 500])
    rooms.set('list', 200).set('pane', 100)
    show(store, { boxes: ['list', 'pane'] })

    fire(boxOf('list'), type)
    expect(frames.size, 'frames that wait when no box is on its way').toBe(0)

    rooms.set('list', 1000).set('pane', 1000)
    playFrame(16)
    expect([boxOf('list').scrollTop, boxOf('pane').scrollTop]).toEqual([200, 100])

    scrollTo(boxOf('pane'), 130)
    expect(keptOf(store, 'home', 'pane')).toBe(130)
  })

  it.each(TAKES_OVER)('hears %s anywhere in the root, even where a handler stops it', type => {
    rooms.set('list', 200)
    show(storeOf(['home', 'list', 500]))
    const button = document.querySelector('button')!
    button.addEventListener(type, event => event.stopPropagation())

    fire(button, type)
    rooms.set('list', 1000)
    playFrame(16)

    expect(boxOf('list').scrollTop).toBe(200)
  })

  it.each(TAKES_OVER)('goes on after a %s outside the root', type => {
    rooms.set('list', 200)
    show(storeOf(['home', 'list', 500]))

    fire(document.body, type)
    rooms.set('list', 1000)
    playFrame(16)

    expect(boxOf('list').scrollTop).toBe(500)
  })

  it('is left where it is when something else scrolled it on', () => {
    rooms.set('list', 200)
    show(storeOf(['home', 'list', 500]))

    boxOf('list').scrollTop = 202
    rooms.set('list', 1000)
    playFrame(16)

    expect(boxOf('list').scrollTop).toBe(202)
    expect(frames.size).toBe(0)
  })

  it.each([201, 150, 0])('goes on when it is at %d after it was set to 200: 1 above or anything below is fine', at => {
    rooms.set('list', 200)
    show(storeOf(['home', 'list', 500]))

    boxOf('list').scrollTop = at
    rooms.set('list', 1000)
    playFrame(16)

    expect(boxOf('list').scrollTop).toBe(500)
  })

  it('compares with where it was set last, not where it was set first', () => {
    rooms.set('list', 200)
    show(storeOf(['home', 'list', 500]))
    rooms.set('list', 300)
    playFrame(16)
    rooms.set('list', 400)
    playFrame(32)
    expect(boxOf('list').scrollTop).toBe(400)

    boxOf('list').scrollTop = 402
    rooms.set('list', 1000)
    playFrame(48)

    expect(boxOf('list').scrollTop).toBe(402)
  })

  it('ends when it is no longer in the page, and the others go on', async () => {
    rooms.set('list', 200).set('pane', 200)
    const { redraw } = show(storeOf(['home', 'list', 500], ['home', 'pane', 500]), { boxes: ['list', 'pane'] })
    const gone = boxOf('list')
    redraw({ boxes: ['pane'] })
    await noticed()

    rooms.set('list', 1000).set('pane', 1000)
    playFrame(16)

    expect(gone.scrollTop).toBe(200)
    expect(boxOf('pane').scrollTop).toBe(500)
    expect(frames.size).toBe(0)
  })
})

describe('a box that appears later', () => {
  it('goes back to its place, with no frame played', async () => {
    rooms.set('pane', 1000)
    const { redraw } = show(storeOf(['home', 'pane', 300]))
    redraw({ boxes: ['list', 'pane'] })
    await noticed()

    expect(boxOf('pane').scrollTop).toBe(300)
  })

  it('is found deep inside what was added, beside plain text', async () => {
    rooms.set('pane', 1000).set('notes', 1000)
    show(storeOf(['home', 'pane', 300], ['home', 'notes', 90]))
    const section = document.createElement('section')
    section.append('Words', document.createElement('div'))
    section.lastElementChild!.append(newBox('pane'), newBox('notes'))

    rootOf().append('Some text', section)
    await noticed()

    expect([boxOf('pane').scrollTop, boxOf('notes').scrollTop]).toEqual([300, 90])
  })

  it('is left where it is when it has no kept place', async () => {
    rooms.set('pane', 1000)
    show(storeOf(['home', 'list', 300]))
    const pane = newBox('pane')
    pane.scrollTop = 80

    rootOf().append(pane)
    await noticed()

    expect(pane.scrollTop).toBe(80)
  })

  it('goes back each time it appears', async () => {
    rooms.set('pane', 1000)
    const store = storeOf(['home', 'pane', 300])
    const { redraw } = show(store, { boxes: ['pane'] })
    scrollTo(boxOf('pane'), 420)
    redraw({ boxes: [] })
    await noticed()
    redraw({ boxes: ['pane'] })
    await noticed()

    expect(boxOf('pane').scrollTop).toBe(420)
  })

  it('goes to its place on the page of the newest draw', async () => {
    rooms.set('pane', 1000)
    const { redraw } = show(storeOf(['home', 'pane', 300], ['plan', 'pane', 70]))
    redraw({ page: 'plan' })
    rootOf().append(newBox('pane'))
    await noticed()

    expect(boxOf('pane').scrollTop).toBe(70)
  })

  it('moves no box that was already there', async () => {
    rooms.set('list', 1000).set('pane', 1000)
    show(storeOf(['home', 'list', 300], ['home', 'pane', 300]))
    const list = boxOf('list')
    list.scrollTop = 80

    list.append(document.createElement('p'))
    rootOf().append(newBox('pane'))
    await noticed()

    expect(boxOf('pane').scrollTop).toBe(300)
    expect(list.scrollTop).toBe(80)
  })
})

describe('a box that gets another name', () => {
  it('goes to the place kept under its new name, the root too', async () => {
    rooms.set('notes', 1000).set('wide', 1000)
    show(storeOf(['home', 'notes', 300], ['home', 'wide', 90]), { root: 'frame' })

    boxOf('list').setAttribute('data-scroll', 'notes')
    rootOf().setAttribute('data-scroll', 'wide')
    await noticed()

    expect([boxOf('notes').scrollTop, rootOf().scrollTop]).toEqual([300, 90])
  })

  it('drops the place it was on its way to for the new one', async () => {
    rooms.set('list', 200)
    show(storeOf(['home', 'list', 500], ['home', 'notes', 300]))
    boxOf('list').setAttribute('data-scroll', 'notes')
    rooms.set('notes', 1000)
    await noticed()
    playFrame(16)

    expect(boxOf('notes').scrollTop).toBe(300)
    expect(frames.size).toBe(0)
  })

  it('goes to its top when nothing is kept under the new name, and is not on its way', async () => {
    rooms.set('list', 200).set('other', 1000)
    show(storeOf(['home', 'list', 500]))
    boxOf('list').setAttribute('data-scroll', 'other')
    await noticed()
    playFrame(16)

    expect(boxOf('other').scrollTop).toBe(0)
    expect(frames.size).toBe(0)
  })

  it('is left where it is when it is given the name it has', async () => {
    rooms.set('list', 1000)
    show(storeOf(['home', 'list', 300]))
    boxOf('list').scrollTop = 80

    boxOf('list').setAttribute('data-scroll', 'list')
    await noticed()

    expect(boxOf('list').scrollTop).toBe(80)
  })
})

describe('another realm or page', () => {
  it('sends every box to its place there, before the browser paints', () => {
    rooms.set('list', 1000).set('pane', 1000)
    const { redraw } = show(storeOf(['home', 'list', 300], ['plan', 'list', 70], ['plan', 'pane', 50]), { boxes: ['list', 'pane'] })
    const seen: number[] = []

    redraw({ page: 'plan', boxes: ['list', 'pane'], onLaidOut: () => seen.push(boxOf('list').scrollTop, boxOf('pane').scrollTop) })

    expect(seen, 'where the boxes are in the layout effect after the hook').toEqual([70, 50])
  })

  it('counts a change of the realm alone', () => {
    rooms.set('list', 1000)
    const store: ScrollStore = { current: new Map([[scrollKey(null, 'home', 'list'), 300], [scrollKey('demo', 'home', 'list'), 70]]) }
    const { redraw } = show(store, { realm: null })
    expect(boxOf('list').scrollTop).toBe(300)
    redraw({ realm: 'demo' })

    expect(boxOf('list').scrollTop).toBe(70)
  })

  it('sends a box with no kept place there to its top at once', () => {
    rooms.set('list', 200)
    const store = storeOf(['home', 'list', 500])
    const { redraw } = show(store)
    const seen: number[] = []
    redraw({ page: 'plan', onLaidOut: () => seen.push(boxOf('list').scrollTop) })

    expect(seen, 'in the layout effect after the hook').toEqual([0])
    expect(frames.size, 'the way to its old place is dropped').toBe(0)

    rooms.set('list', 1000)
    playFrame(16)
    expect(boxOf('list').scrollTop).toBe(0)

    scrollTo(boxOf('list'), 33)
    expect(keptOf(store, 'plan', 'list')).toBe(33)
    expect(keptOf(store, 'home', 'list')).toBe(500)
  })

  it('drops the place a box was on its way to, and gives the new one its own 3 seconds', () => {
    const { redraw } = show(storeOf(['home', 'list', 500], ['plan', 'list', 300]))
    playFrame(2000)
    redraw({ page: 'plan' })
    expect(frames.size).toBe(1)

    playFrame(3001)
    rooms.set('list', 1000)
    playFrame(4999)

    expect(boxOf('list').scrollTop).toBe(300)
    expect(frames.size).toBe(0)
  })

  it('puts boxes back again after the person took over on the page before', () => {
    rooms.set('list', 200)
    const { redraw } = show(storeOf(['home', 'list', 500], ['plan', 'list', 400]))
    fire(boxOf('list'), 'wheel')
    redraw({ page: 'plan' })
    rooms.set('list', 1000)
    playFrame(16)

    expect(boxOf('list').scrollTop).toBe(400)
  })

  it('finds the same place on coming back', () => {
    rooms.set('list', 1000)
    const { redraw } = show(storeOf())
    scrollTo(boxOf('list'), 640)
    redraw({ page: 'plan' })
    expect(boxOf('list').scrollTop).toBe(0)
    redraw({ page: 'home' })

    expect(boxOf('list').scrollTop).toBe(640)
  })
})

describe('a draw that changes neither realm nor page', () => {
  it('puts nothing back', () => {
    rooms.set('list', 1000)
    const { redraw } = show(storeOf(['home', 'list', 300]))
    boxOf('list').scrollTop = 80
    redraw({ boxes: ['list', 'pane'] })

    expect(boxOf('list').scrollTop).toBe(80)
  })

  it('does not start the 3 seconds again for a box on its way', () => {
    const { redraw } = show(storeOf(['home', 'list', 500]))
    playFrame(2000)
    redraw({ boxes: ['list', 'pane'] })
    rooms.set('list', 1000)
    playFrame(3001)

    expect(boxOf('list').scrollTop).toBe(0)
  })

  it('adds no listener and no observer again', () => {
    const { redraw } = show(storeOf())
    const before = added
    for (let i = 0; i < 5; i++) redraw({ boxes: ['list', `pane ${i}`] })

    expect(added).toBe(before)
    expect(observed).toEqual([rootOf()])
  })
})

describe('the way out', () => {
  it('takes every listener, the observer and the waiting frame along', () => {
    const { redraw, leave } = show(storeOf(['home', 'list', 500], ['plan', 'list', 500]))
    redraw({ page: 'plan' })
    expect(observed).toEqual([rootOf()])
    expect(frames.size).toBe(1)
    expect(listening('scroll')).toEqual([rootOf()])
    leave()

    expect(HEARD.flatMap(listening), 'listeners left').toEqual([])
    expect(observed, 'what is still observed').toEqual([])
    expect(frames.size, 'frames left').toBe(0)
  })
})

// Chromium moves a box on when something loads above what it shows. That would
// push a box just put back away from its place.
describe('what loads above a box that was put back', () => {
  const isHeld = (box: HTMLElement) => box.style.getPropertyValue('overflow-anchor') === 'none'
  beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))
  afterEach(() => void vi.useRealTimers())

  it('does not push it on for 3 seconds, there or still on its way, and may again after', () => {
    rooms.set('list', 1000)
    show(storeOf(['home', 'list', 300], ['home', 'pane', 300]), { boxes: ['list', 'pane', 'notes'] })
    expect(['list', 'pane', 'notes'].map(name => isHeld(boxOf(name)))).toEqual([true, true, false])

    vi.advanceTimersByTime(SETTLES_WITHIN_MS - 1)
    expect([isHeld(boxOf('list')), isHeld(boxOf('pane'))]).toEqual([true, true])
    vi.advanceTimersByTime(1)
    expect([isHeld(boxOf('list')), isHeld(boxOf('pane'))]).toEqual([false, false])
  })

  it.each(TAKES_OVER)('may push it on again once the person takes over with %s', type => {
    rooms.set('list', 1000)
    show(storeOf(['home', 'list', 300]))
    fire(boxOf('list'), type)

    expect(isHeld(boxOf('list'))).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('has 3 seconds from the last time it was put back', () => {
    rooms.set('list', 1000)
    const { redraw } = show(storeOf(['home', 'list', 300], ['plan', 'list', 70]))
    vi.advanceTimersByTime(2000)
    redraw({ page: 'plan' })
    vi.advanceTimersByTime(2000)
    expect(isHeld(boxOf('list'))).toBe(true)
    vi.advanceTimersByTime(1000)
    expect(isHeld(boxOf('list'))).toBe(false)
  })

  it('leaves no timer behind', () => {
    rooms.set('list', 1000)
    const { leave } = show(storeOf(['home', 'list', 300]))
    expect(vi.getTimerCount()).toBe(1)
    leave()

    expect(vi.getTimerCount()).toBe(0)
  })
})
