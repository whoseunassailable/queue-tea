import { TOOL_REACH } from './cast'
import type { Character } from './cast'
import { ARM, armOf, BLINK_MS, clamp, FLOOR, footOn, footX, HOP_MS, hipOf, hopAt, legOf, lidsAt, onBody, SHAKE_MS, shakeAt, within } from './motion'
import type { Body, Limb, Placed, Side } from './motion'
import { faceOf, NAP, POSES } from './pose'
import type { BotState, FaceName, Look, Reach, Spot } from './pose'
import { CENTRE } from './vessel'
import type { Point } from './vessel'

// One helper at one moment: everything the drawing needs to place its parts.
export type Frame = {
  face: FaceName
  body: Body
  shadow: { width: number; opacity: number }
  arms: readonly [Limb, Limb]
  hands: readonly [Point, Point]
  tools: readonly [Placed, Placed]
  legs: readonly [Limb, Limb]
  feet: readonly [Placed, Placed]
  hat: { lift: number; turn: number }
  // Degrees that what hangs loose (a chain, a tassel) swings.
  swing: number
  look: Look
  tilt: number
  // How open the eyes are, 0..1.
  lids: number
}

export type Senses = { look: Look | null; isAsleep: boolean }

export type Mover = { become: (state: BotState) => void; step: (now: number, senses: Senses) => Frame }

type Pair<T> = readonly [T, T]
type Limbs = Pick<Frame, 'arms' | 'hands' | 'legs' | 'feet'>

const SIDES: Pair<Side> = [-1, 1]
const AHEAD: Look = [0, 0]
const SIT_DROP = 13
const SIT_FOOT_TURN = -14
const WORK_MS = 95
const TILT = { turn: 4.5, ms: 3400 }
// The longest step the springs take, so a window left in the background doesn't fling them.
const MOST_SECONDS = 0.034

const pairOf = <T>(make: (side: Side, i: 0 | 1) => T): Pair<T> => [make(-1, 0), make(1, 1)]

const shoulderOf = (character: Character, side: Side): Point => [CENTRE + side * character.reachFrom, character.shoulder]

// How low a hand may go before what it holds touches the floor.
const lowestHand = (character: Character, i: 0 | 1): number => {
  const tool = character.holds[i]

  return FLOOR - (tool === null ? 0 : TOOL_REACH[tool])
}

// Where a hand wants to be, out and down from its shoulder. `beat` is where the
// working hand is in its round, or null when nothing moves.
const spotOf = (character: Character, reach: Reach, i: 0 | 1, beat: number | null): Spot => {
  const rest = character.rest[i]
  if (reach === 'rest') return rest
  if (reach === 'low') return character.low
  if (reach === 'chin') return [15 - character.reachFrom, character.face.y + 25 - character.shoulder]
  if (reach !== 'work') return reach
  // At work a hand that holds something is raised to where the eyes look, and
  // two of them take turns.
  if (character.holds[i] === null) return rest
  const at = beat === null ? 0 : beat + i * Math.PI

  return [rest[0] - 3 + 3 * Math.cos(at), rest[1] - 6 + 4 * Math.sin(at)]
}

// The hand a body carries there, no further than its arm and never so low that
// its tool goes through the floor.
const handAt = (character: Character, body: Body, spot: Spot, i: 0 | 1): Point => {
  const side = SIDES[i]
  const shoulder = onBody(body, shoulderOf(character, side))
  const wanted = onBody(body, [CENTRE + side * (character.reachFrom + spot[0]), character.shoulder + spot[1]])

  return reachable(character, shoulder, wanted, i)
}

const reachable = (character: Character, shoulder: Point, wanted: Point, i: 0 | 1): Point => {
  const [x, y] = within(shoulder, wanted, ARM)
  const lowest = lowestHand(character, i)
  if (y <= lowest) return [x, y]
  // Raised off the floor it may be out of reach again, so it comes in level.
  const span = Math.sqrt(Math.max(0, ARM * ARM - (lowest - shoulder[1]) ** 2))

  return [clamp(x, shoulder[0] - span, shoulder[0] + span), lowest]
}

const limbsOf = (character: Character, body: Body, hands: Pair<Point>, sit: number, air: number): Limbs => {
  const legs = pairOf(side => {
    const lift = Math.max(0, air - 1)
    const foot = footOn(footX(side, sit, air > 0), lift, Math.min(22, lift * 0.9) + SIT_FOOT_TURN * sit)

    return legOf(hipOf(body, side), foot, side)
  })

  return {
    hands,
    arms: pairOf((side, i) => armOf(onBody(body, shoulderOf(character, side)), hands[i], side)),
    legs: [legs[0].joint, legs[1].joint],
    feet: [legs[0].foot, legs[1].foot],
  }
}

const placed = ([x, y]: Point, turn: number): Placed => ({ x, y, turn })

// A helper with nothing moving: what Calm mode, Reduce Motion, a logo and the
// first drawing show. Its hands, face and seat still say its state.
export const stillFrame = (character: Character, state: BotState): Frame => {
  const pose = POSES[state]
  const face = pose.face ?? character.base
  const sit = pose.isSitting === true ? 1 : 0
  const body: Body = { drop: SIT_DROP * sit, stretch: 1, turn: 0 }
  const hands = pairOf((_, i) => handAt(character, body, spotOf(character, pose.hands[i], i, null), i))

  return {
    face,
    body,
    shadow: { width: 52, opacity: 1 },
    ...limbsOf(character, body, hands, sit, 0),
    tools: [placed(hands[0], 0), placed(hands[1], 0)],
    hat: { lift: 0, turn: 0 },
    swing: 0,
    look: faceOf(face).look ?? AHEAD,
    tilt: faceOf(face).tilt ?? 0,
    lids: 1,
  }
}

const toward = (from: number, to: number, share: number): number => from + (to - from) * Math.min(1, share)

type Hand = { x: number; y: number; dx: number; dy: number }

// A helper that moves. It is told its state and, each frame, the time and what
// it can sense; it answers with where every part is now. Hands are on springs,
// so they follow the body through a hop instead of being stuck to it.
export const createMover = (character: Character, random: () => number = Math.random): Mover => {
  const anyFrom = (least: number, most: number) => least + random() * (most - least)
  let state: BotState = 'idle'
  let onceFrom: number | null = null
  let isOnceDue = false
  let hopFrom: number | null = null
  let last: number | null = null
  let [nextBlink, nextHabit] = [0, 0]
  let blinkFrom: number | null = null
  let habitUntil = 0
  let [lookX, lookY, tilt, sit] = [0, 0, 0, 0]
  let [dropLag, turnLag, swing, swingSpeed] = [0, 0, 0, 0]
  const phase = random() * 6
  const start = stillFrame(character, 'idle')
  const hands: Pair<Hand> = [
    { x: start.hands[0][0], y: start.hands[0][1], dx: 0, dy: 0 },
    { x: start.hands[1][0], y: start.hands[1][1], dx: 0, dy: 0 },
  ]

  const become = (next: BotState) => {
    if (next === state) return
    state = next
    isOnceDue = POSES[next].once !== undefined
    onceFrom = null
    habitUntil = 0
  }

  // Take up a pose at once, for a state that does not move.
  const settle = (frame: Frame) => {
    hands.forEach((hand, i) => Object.assign(hand, { x: frame.hands[i as 0 | 1][0], y: frame.hands[i as 0 | 1][1], dx: 0, dy: 0 }))
    ;[lookX, lookY, tilt, sit, swing, swingSpeed] = [0, 0, 0, frame.body.drop / SIT_DROP, 0, 0]
    ;[dropLag, turnLag, hopFrom, blinkFrom] = [frame.body.drop, 0, null, null]
  }

  const lidsNow = (now: number): number => {
    if (blinkFrom === null && now > nextBlink) blinkFrom = now
    if (blinkFrom === null) return 1
    const into = now - blinkFrom
    if (into >= BLINK_MS) {
      blinkFrom = null
      // Now and then, twice in a row.
      nextBlink = now + (random() < 0.15 ? 160 : anyFrom(...character.blink))
    }

    return lidsAt(into)
  }

  const step = (now: number, senses: Senses): Frame => {
    if (last === null) {
      nextBlink = now + anyFrom(...character.blink)
      nextHabit = now + anyFrom(3500, 9000)
    }
    const seconds = clamp((now - (last ?? now)) / 1000, 0, MOST_SECONDS)
    last = now
    if (state === 'stopped') {
      const frame = stillFrame(character, state)
      settle(frame)

      return frame
    }
    const pose = POSES[state]
    if (isOnceDue) {
      isOnceDue = false
      onceFrom = now
      if (pose.once === 'hop') hopFrom ??= now
    }
    const isNapping = state === 'idle' && senses.isAsleep
    if (state === 'idle' && !isNapping && now > nextHabit) {
      nextHabit = now + anyFrom(6000, 12_000)
      habitUntil = now + character.habit.ms
      if (character.habit.isHopping === true) hopFrom ??= now
    }
    const habit = !isNapping && now < habitUntil ? character.habit : null
    const name = isNapping ? NAP.face : (pose.face ?? habit?.face ?? character.base)
    const face = faceOf(name)

    const look = face.look ?? (face.eyes === 'closed' ? AHEAD : (senses.look ?? AHEAD))
    const gaze = 1 - (1 - character.gaze) ** (seconds * 60)
    lookX = toward(lookX, look[0], gaze)
    lookY = toward(lookY, look[1], gaze)
    tilt = toward(tilt, (face.tilt ?? 0) * (lookX >= 0 ? 1 : -1), seconds * 12)
    sit = toward(sit, isNapping ? 1 : 0, seconds * 5)
    if (sit < 0.001) sit = 0

    let body: Body = { drop: SIT_DROP * sit, stretch: 1, turn: 0 }
    let air = 0
    if (pose.isLively) {
      const breath = Math.sin((now / 1000 + phase) * (sit > 0.5 ? 1.1 : 1.75))
      body = { drop: body.drop - 0.8 * breath, stretch: 1 + 0.009 * breath, turn: lookX * character.lean * (1 - sit) }
    }
    if (pose.isTilting === true) body.turn += TILT.turn * Math.sin((now / TILT.ms) * Math.PI * 2)
    if (pose.once === 'shake' && onceFrom !== null) body.turn += shakeAt((now - onceFrom) / SHAKE_MS)
    if (hopFrom !== null) {
      const hop = hopAt((now - hopFrom) / HOP_MS)
      body = { drop: body.drop + hop.drop, stretch: body.stretch * hop.stretch, turn: body.turn }
      air = hop.air
      if (now - hopFrom >= HOP_MS) hopFrom = null
    }

    const reaches = isNapping ? NAP.hands : pose.hands
    const at = pairOf((side, i) => {
      const own = habit?.hands[i] ?? null
      const wave = own !== null && habit?.isDrawing === true ? [5 * Math.cos(now / 130), 6 * Math.sin(now / 130)] : AHEAD
      const spot: Spot = own === null ? spotOf(character, reaches[i], i, now / WORK_MS) : [own[0] + wave[0]!, own[1] + wave[1]!]
      const wanted = handAt(character, body, spot, i)
      const hand = hands[i]
      // Two half steps keep the spring steady at a slow frame rate.
      for (let half = 0; half < 2; half++) {
        const dt = seconds / 2
        hand.dx += ((wanted[0] - hand.x) * 260 - hand.dx * 20) * dt
        hand.dy += ((wanted[1] - hand.y) * 260 - hand.dy * 20) * dt
        hand.x += hand.dx * dt
        hand.y += hand.dy * dt
      }
      const held = reachable(character, onBody(body, shoulderOf(character, side)), [hand.x, hand.y], i)
      ;[hand.x, hand.y] = held

      return held
    })

    dropLag = toward(dropLag, body.drop, seconds * 14)
    turnLag = toward(turnLag, body.turn, seconds * 9)
    const tip = habit?.isTippingHat === true ? 3 * Math.sin(now / 70) : 0
    const pull = character.holds[0] === 'chain' ? hands[0].dx * 0.16 : 0
    swingSpeed += ((-body.turn * 1.6 - pull - swing) * 60 - swingSpeed * 3.2) * seconds
    swing = clamp(swing + swingSpeed * seconds, -38, 38)
    const sway = pairOf((_, i) => clamp(hands[i].dx * 0.06, -14, 14))

    return {
      face: name,
      body,
      shadow: { width: 52 - air * 0.5, opacity: 1 - air / 70 },
      ...limbsOf(character, body, at, sit, air),
      tools: [placed(at[0], character.holds[0] === 'chain' ? 0 : sway[0]), placed(at[1], sway[1])],
      hat: { lift: clamp(dropLag - body.drop, -9, 1) - Math.abs(tip), turn: (turnLag - body.turn) * 0.5 + tip },
      swing,
      look: [lookX, lookY],
      tilt,
      lids: pose.isLively && face.eyes === 'open' ? lidsNow(now) : 1,
    }
  }

  return { become, step }
}
