import { CENTRE } from './vessel'
import type { Point } from './vessel'

// The moves every helper shares, as plain sums in the drawing's 240 x 240 box.

export const FLOOR = 226
export const ARM = 42
export const LEG = 34
export const HOP_MS = 875
export const SHAKE_MS = 700
export const BLINK_MS = 190

const HIP = { out: 17, y: 184 }
const FOOT_OUT = 22
// The ankle, from the middle of the sole.
const ANKLE = { in: 1.5, up: 13 }
// The heel and the toe, from the middle of the sole.
const SOLE = [-11, 21.5] as const
// The body leans and squashes about this point, between the hips and the floor.
const PIVOT_Y = 194
const HOP_HEIGHT = 36
const SHAKE_TURN = 5

export type Body = { drop: number; stretch: number; turn: number }
export type Placed = { x: number; y: number; turn: number }
// A limb as one curve: where it starts, the point it bends towards, where it ends.
export type Limb = { from: Point; bend: Point; to: Point }
export type Side = -1 | 1

const ease = (x: number): number => x * x * (3 - 2 * x)
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t
export const clamp = (x: number, low: number, high: number): number => Math.max(low, Math.min(high, x))
export const radians = (degrees: number): number => (degrees * Math.PI) / 180
export const distance = (a: Point, b: Point): number => Math.hypot(b[0] - a[0], b[1] - a[1])

// A hop from 0 to 1: crouch, push off, a real parabola in the air, land, settle.
export const hopAt = (u: number): Omit<Body, 'turn'> & { air: number } => {
  if (u <= 0 || u >= 1) return { drop: 0, stretch: 1, air: 0 }
  if (u < 0.24) {
    const e = ease(u / 0.24)

    return { drop: 11 * e, stretch: 1 - 0.11 * e, air: 0 }
  }
  if (u < 0.32) {
    const e = (u - 0.24) / 0.08

    return { drop: mix(11, -2, e), stretch: mix(0.89, 1.09, e), air: 0 }
  }
  if (u < 0.7) {
    const w = (u - 0.32) / 0.38
    const air = 4 * HOP_HEIGHT * w * (1 - w)

    return { drop: -2 - air, stretch: 1 + 0.09 * Math.abs(1 - 2 * w) ** 2, air }
  }
  if (u < 0.8) {
    const e = ease((u - 0.7) / 0.1)

    return { drop: mix(-2, 10, e), stretch: mix(1.09, 0.89, e), air: 0 }
  }
  const e = (u - 0.8) / 0.2

  return { drop: 10 * (1 - ease(e)) - 1.5 * Math.sin(e * Math.PI), stretch: mix(0.89, 1, ease(e)) + 0.02 * Math.sin(e * Math.PI), air: 0 }
}

// One shake of the head from 0 to 1, dying away: how far it leans, in degrees.
export const shakeAt = (u: number): number => (u <= 0 || u >= 1 ? 0 : SHAKE_TURN * Math.sin(u * Math.PI * 6) * (1 - u))

// How open the eyes are, this long into a blink: shut fast, held, opened slower.
export const lidsAt = (ms: number): number => {
  if (ms <= 0 || ms >= BLINK_MS) return 1
  if (ms < 55) return 1 - (0.92 * ms) / 55

  return ms < 95 ? 0.08 : 0.08 + (0.92 * (ms - 95)) / 95
}

// Where a point drawn on the cup is once the body has dropped, squashed and
// leaned. Its width is always one over its height, so it keeps its volume.
export const onBody = (body: Body, [x, y]: Point): Point => {
  const [dx, dy] = [(x - CENTRE) / body.stretch, (y - PIVOT_Y) * body.stretch]
  const a = radians(body.turn)

  return [CENTRE + dx * Math.cos(a) - dy * Math.sin(a), PIVOT_Y + body.drop + dx * Math.sin(a) + dy * Math.cos(a)]
}

export const bodyTransform = ({ drop, stretch, turn }: Body): string =>
  `translate(${CENTRE} ${(PIVOT_Y + drop).toFixed(2)}) rotate(${turn.toFixed(2)}) scale(${(1 / stretch).toFixed(4)} ${stretch.toFixed(4)}) translate(${-CENTRE} ${-PIVOT_Y})`

// An arm bends out and down, by as much as its length leaves over.
export const armOf = (shoulder: Point, hand: Point, side: Side): Limb => {
  const reach = distance(shoulder, hand) || 1
  const slack = Math.sqrt(Math.max(0, ARM * ARM - reach * reach)) * 0.62
  const across: Point = [-(hand[1] - shoulder[1]) / reach, (hand[0] - shoulder[0]) / reach]
  const way = across[0] * side * 0.8 + across[1] * 0.6 < 0 ? -1 : 1

  return { from: shoulder, bend: [(shoulder[0] + hand[0]) / 2 + across[0] * way * slack, (shoulder[1] + hand[1]) / 2 + across[1] * way * slack], to: hand }
}

// The hand, brought back to where the arm can reach.
export const within = (from: Point, to: Point, most: number): Point => {
  const reach = distance(from, to)
  if (reach <= most) return to

  return [mix(from[0], to[0], most / reach), mix(from[1], to[1], most / reach)]
}

// A foot this high off the floor. A turned foot dips its heel or its toe, so
// it is lifted until neither goes through the floor.
export const footOn = (x: number, lift: number, turn: number): Placed => {
  const dip = Math.max(...SOLE.map(along => along * Math.sin(radians(turn))))

  return { x, y: FLOOR - Math.max(lift, dip), turn }
}

const ankleOf = (foot: Placed, side: Side): Point => [foot.x - side * ANKLE.in, foot.y - ANKLE.up]

// A leg from the hip to the ankle. One pulled past its length takes the foot
// up with it, so it never stretches or comes away.
export const legOf = (hip: Point, foot: Placed, side: Side): { joint: Limb; foot: Placed } => {
  const wanted = ankleOf(foot, side)
  const across = Math.min(Math.abs(wanted[0] - hip[0]), LEG)
  const lowest = hip[1] + Math.sqrt(LEG * LEG - across * across)
  const placed = wanted[1] > lowest ? { ...foot, y: foot.y - (wanted[1] - lowest) } : foot
  const ankle = ankleOf(placed, side)
  const reach = distance(hip, ankle)
  const slack = Math.sqrt(Math.max(0, LEG * LEG - reach * reach)) * 0.55

  return { joint: { from: hip, bend: [(hip[0] + ankle[0]) / 2 + side * slack, (hip[1] + ankle[1]) / 2], to: ankle }, foot: placed }
}

export const hipOf = (body: Body, side: Side): Point => onBody(body, [CENTRE + side * HIP.out, HIP.y])

// Where a foot stands: a little wider sitting down, tucked in off the floor.
export const footX = (side: Side, sit: number, isInAir: boolean): number => CENTRE + side * (FOOT_OUT + 5 * sit - (isInAir ? 3 : 0))
