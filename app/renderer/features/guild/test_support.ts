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

type Matrix = readonly [a: number, b: number, c: number, d: number, x: number, y: number]
type Spot = readonly [x: number, y: number]

const numbersIn = (text: string): number[] => (text.match(/-?\d*\.?\d+/g) ?? []).map(Number)

const times = ([a, b, c, d, x, y]: Matrix, [e, f, g, h, u, v]: Matrix): Matrix => [a * e + c * f, b * e + d * f, a * g + c * h, b * g + d * h, a * u + c * v + x, b * u + d * v + y]

// An SVG transform, as the one matrix it comes to.
const matrixOf = (transform: string): Matrix =>
  [...transform.matchAll(/(\w+)\(([^)]*)\)/g)].reduce<Matrix>((whole, [, kind, inside]) => {
    const [p = 0, q, r] = numbersIn(inside!)
    if (kind === 'translate') return times(whole, [1, 0, 0, 1, p, q ?? 0])
    if (kind === 'scale') return times(whole, [p, 0, 0, q ?? p, 0, 0])
    if (kind !== 'rotate') throw new Error(`no reading for ${kind}`)
    const [cos, sin] = [Math.cos((p * Math.PI) / 180), Math.sin((p * Math.PI) / 180)]
    const about = times(times([1, 0, 0, 1, q ?? 0, r ?? 0], [cos, sin, -sin, cos, 0, 0]), [1, 0, 0, 1, -(q ?? 0), -(r ?? 0)])

    return times(whole, about)
  }, [1, 0, 0, 1, 0, 0])

const CURVE_STEPS = 12
const TAKES: Readonly<Record<string, number>> = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6 }

// Points along a path of lines and curves, close enough together to find its edge.
const alongPath = (d: string): Spot[] => {
  const points: Spot[] = []
  let [x, y] = [0, 0]
  for (const [, letter, inside] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const kind = letter!.toUpperCase()
    if (kind === 'Z') continue
    const takes = TAKES[kind]
    if (takes === undefined) throw new Error(`no reading for the path command ${letter}`)
    const all = numbersIn(inside!)
    for (let i = 0; i < all.length; i += takes) {
      const [fromX, fromY] = letter === kind ? [0, 0] : [x, y]
      const given = all.slice(i, i + takes)
      if (kind === 'H') x = fromX + given[0]!
      else if (kind === 'V') y = fromY + given[0]!
      else {
        const bends: Spot[] = [[x, y]]
        for (let at = 0; at < takes; at += 2) bends.push([fromX + given[at]!, fromY + given[at + 1]!])
        for (let step = 1; step < CURVE_STEPS && takes > 2; step++) {
          // De Casteljau: halfway points of halfway points, down to one.
          let level = bends
          while (level.length > 1) level = level.slice(1).map((to, k): Spot => [level[k]![0] + ((to[0] - level[k]![0]) * step) / CURVE_STEPS, level[k]![1] + ((to[1] - level[k]![1]) * step) / CURVE_STEPS])
          points.push(level[0]!)
        }
        ;[x, y] = bends.at(-1)!
      }
      points.push([x, y])
    }
  }

  return points
}

const ROUND = Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12)
const alongShape = (shape: Element): Spot[] => {
  const of = (name: string) => Number(shape.getAttribute(name) ?? 0)
  if (shape.localName === 'path') return alongPath(shape.getAttribute('d')!)
  if (shape.localName === 'rect') return [[of('x'), of('y')], [of('x') + of('width'), of('y')], [of('x'), of('y') + of('height')], [of('x') + of('width'), of('y') + of('height')]]
  const [rx, ry] = shape.localName === 'circle' ? [of('r'), of('r')] : [of('rx'), of('ry')]

  return ROUND.map(a => [of('cx') + rx * Math.cos(a), of('cy') + ry * Math.sin(a)])
}

// How low a part of a drawing reaches in the drawing's own box, its lines'
// thickness included. jsdom lays nothing out, so it is worked out from the shapes.
export const lowestOf = (part: Element): number => {
  const below = (element: Element, outer: Matrix): number => {
    const own = times(outer, matrixOf(element.getAttribute('transform') ?? ''))
    if (element.localName === 'g') return Math.max(-Infinity, ...[...element.children].map(child => below(child, own)))
    const stroke = element.getAttribute('stroke')
    const edge = stroke === null || stroke === 'none' ? 0 : Number(element.getAttribute('stroke-width') ?? 1) / 2

    return Math.max(...alongShape(element).map(([x, y]) => own[1] * x + own[3] * y + own[5])) + edge
  }

  return below(part, [1, 0, 0, 1, 0, 0])
}
