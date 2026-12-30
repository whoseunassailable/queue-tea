import { vi } from 'vitest'

export type FakeScreen = {
  show: (...elements: Element[]) => void
  hide: (...elements: Element[]) => void
  // Frames asked for and not yet drawn.
  waiting: () => number
  play: (frames: number) => void
  wait: (ms: number) => void
  watched: () => number
  restore: () => void
}

const FRAME_MS = 1000 / 60

// A window that draws a frame only when the test says so, and says what is on
// screen only when told. jsdom has no IntersectionObserver of its own.
export const fakeScreen = (): FakeScreen => {
  let now = 1000
  let asked = 0
  const frames = new Map<number, FrameRequestCallback>()
  const seen = new Map<Element, (isOn: boolean) => void>()

  class Watcher {
    private readonly tell: IntersectionObserverCallback
    constructor(tell: IntersectionObserverCallback) {
      this.tell = tell
    }
    observe(element: Element) {
      seen.set(element, isOn => this.tell([{ target: element, isIntersecting: isOn } as unknown as IntersectionObserverEntry], this as unknown as IntersectionObserver))
    }
    unobserve(element: Element) {
      seen.delete(element)
    }
    disconnect() {
      seen.clear()
    }
  }
  vi.stubGlobal('IntersectionObserver', Watcher)
  const [ask, cancel, clock] = [
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(draw => {
      frames.set(++asked, draw)

      return asked
    }),
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(id => void frames.delete(id)),
    vi.spyOn(performance, 'now').mockImplementation(() => now),
  ]

  return {
    show: (...elements) => elements.forEach(element => seen.get(element)?.(true)),
    hide: (...elements) => elements.forEach(element => seen.get(element)?.(false)),
    waiting: () => frames.size,
    play: count => {
      for (let i = 0; i < count; i++) {
        now += FRAME_MS
        const due = [...frames.values()]
        frames.clear()
        for (const draw of due) draw(now)
      }
    },
    wait: ms => {
      now += ms
    },
    watched: () => seen.size,
    restore: () => {
      vi.unstubAllGlobals()
      for (const spy of [ask, cancel, clock]) spy.mockRestore()
    },
  }
}
