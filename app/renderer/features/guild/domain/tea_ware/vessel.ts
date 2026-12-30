// A cup is a shape turned on a wheel: a profile of rings gives its half width
// at each height. Clothes are drawn in the cup's own coordinates (across:
// -1..1 round the front, down: the height) and wrapped on that same profile,
// so an outfit always follows the cup it is on.

export type Point = readonly [x: number, y: number]
type Ring = readonly [y: number, halfWidth: number]

export type Vessel = {
  top: number
  rim: number
  // The silhouette, as a closed path.
  outline: string
  widthAt: (y: number) => number
  // The half width with the base rounded off.
  edgeAt: (y: number) => number
  at: (across: number, y: number) => Point
  line: (points: readonly Point[]) => string
  patch: (points: readonly Point[]) => string
  band: (from: number, to: number) => string
}

export const CENTRE = 120

// How round the base's corner is; 2 would be a circle.
const BASE_CURVE = 2.4
const OUTLINE_STEPS = 46
const LINE_STEPS = 10

export const short = (n: number): string => (Math.round(n * 10) / 10).toString()

const joined = (points: readonly Point[]): string => `M${points.map(([x, y]) => `${short(x)} ${short(y)}`).join('L')}`

const slope = (a: Ring, b: Ring): number => (b[1] - a[1]) / (b[0] - a[0])

// A smooth curve through the rings (a cubic Hermite spline).
const between = (rings: readonly Ring[], y: number): number => {
  const first = rings[0]!
  const last = rings.at(-1)!
  if (y <= first[0]) return first[1]
  const i = rings.findIndex((ring, at) => at > 0 && y <= ring[0])
  if (i === -1) return last[1]
  const [from, to] = [rings[i - 1]!, rings[i]!]
  const [before, after] = [rings[i - 2], rings[i + 1]]
  const height = to[0] - from[0]
  const t = (y - from[0]) / height
  const own = slope(from, to)
  const enters = before === undefined ? own : (slope(before, from) + own) / 2
  const leaves = after === undefined ? own : (own + slope(to, after)) / 2

  return (
    (2 * t ** 3 - 3 * t ** 2 + 1) * from[1] +
    (t ** 3 - 2 * t ** 2 + t) * height * enters +
    (-2 * t ** 3 + 3 * t ** 2) * to[1] +
    (t ** 3 - t ** 2) * height * leaves
  )
}

export const vessel = (rings: readonly Ring[], bottom: number, round: number): Vessel => {
  const [top, rim] = rings[0]!
  const widthAt = (y: number) => between(rings, y)
  const edgeAt = (y: number) => {
    const into = (y - (bottom - round)) / round
    if (into <= 0) return widthAt(y)

    return widthAt(y) * Math.max(0, 1 - Math.min(into, 1) ** BASE_CURVE) ** (1 / BASE_CURVE)
  }
  // Seen from a little above, the lower rings look rounder.
  const roundness = (y: number) => 0.17 + (0.07 * (y - top)) / (bottom - top)
  const at = (across: number, y: number): Point => {
    const half = widthAt(y)
    const u = Math.max(-1, Math.min(1, across))

    return [CENTRE + u * half, y + roundness(y) * half * Math.sqrt(1 - u * u)]
  }
  const line = (points: readonly Point[]) =>
    joined(
      points.slice(1).flatMap((to, i) => {
        const from = points[i]!
        const steps = Array.from({ length: LINE_STEPS + 1 }, (_, k) => k / LINE_STEPS).slice(i === 0 ? 0 : 1)

        return steps.map(t => at(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t))
      }),
    )
  const patch = (points: readonly Point[]) => `${line([...points, points[0]!])}Z`
  // Closer steps near the bottom, where the base curves in.
  const side = Array.from({ length: OUTLINE_STEPS + 1 }, (_, i) => {
    const y = top + (bottom - top) * (1 - (1 - i / OUTLINE_STEPS) ** 1.7)

    return [edgeAt(y), y] as const
  })
  const left = side.map(([half, y]): Point => [CENTRE - half, y])
  const right = side.map(([half, y]): Point => [CENTRE + half, y]).reverse()

  return {
    top,
    rim,
    outline: `${joined([...left, ...right])}Z`,
    widthAt,
    edgeAt,
    at,
    line,
    patch,
    band: (from, to) => patch([[-1.06, from], [1.06, from], [1.06, to], [-1.06, to]]),
  }
}
