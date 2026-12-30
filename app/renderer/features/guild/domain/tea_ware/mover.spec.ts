import { describe, expect, it } from 'vitest'

import { HELPER_IDS } from '../../../../../../hooks/shared/records/domain/services/helpers'
import { CAST, CAST_IDS, TOOL_REACH } from './cast'
import type { CastId } from './cast'
import { ARM, FLOOR, HOP_MS, LEG, onBody, SHAKE_MS } from './motion'
import { createMover, stillFrame } from './mover'
import type { Frame, Senses } from './mover'
import { BOT_STATES, stateOf } from './pose'
import { CENTRE } from './vessel'
import type { BotState } from './pose'

const AWAKE: Senses = { look: null, isAsleep: false }
const FRAME_MS = 1000 / 60
const SOLE = [-11, 21.5]
const HAND = 9

// A steady stand-in for Math.random, so a failure repeats.
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647

  return seed / 2147483647
}

const film = (id: CastId, state: BotState, ms: number, senses: (at: number) => Senses = () => AWAKE): Frame[] => {
  const mover = createMover(CAST[id], seeded(7))
  mover.become(state)

  return Array.from({ length: Math.ceil(ms / FRAME_MS) }, (_, i) => mover.step(1000 + i * FRAME_MS, senses(i * FRAME_MS)))
}

const far = (a: readonly [number, number], b: readonly [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1])

// What must hold in every frame, whatever the helper is doing.
const expectWhole = (id: CastId, frame: Frame) => {
  const character = CAST[id]
  for (const i of [0, 1] as const) {
    const side = i === 0 ? -1 : 1
    const [arm, leg, foot, hand, tool] = [frame.arms[i], frame.legs[i], frame.feet[i], frame.hands[i], frame.tools[i]]
    const shoulder = onBody(frame.body, [120 + side * character.reachFrom, character.shoulder])

    expect(far(arm.from, shoulder)).toBeLessThan(0.01)
    expect(arm.to).toEqual(hand)
    expect(far(arm.from, arm.to)).toBeLessThanOrEqual(ARM + 0.01)
    expect([tool.x, tool.y]).toEqual(hand)
    // The helper's name stands right beside its 240-wide box.
    expect(hand[0]).toBeGreaterThan(HAND)
    expect(hand[0]).toBeLessThan(240 - HAND)
    expect(hand[1] + (character.holds[i] === null ? 0 : TOOL_REACH[character.holds[i]])).toBeLessThanOrEqual(FLOOR + 0.01)

    expect(far(leg.from, leg.to)).toBeLessThanOrEqual(LEG + 0.01)
    expect(far(leg.to, [foot.x, foot.y])).toBeLessThan(14)
    const turn = (foot.turn * Math.PI) / 180
    for (const x of SOLE) expect(foot.y + x * Math.sin(turn)).toBeLessThanOrEqual(FLOOR + 0.01)
  }
}

describe('the cast', () => {
  it('has a character for every helper, and Tea-ch', () => {
    expect([...CAST_IDS].sort()).toEqual([...HELPER_IDS, 'tea-ch'].sort())
  })

  it.each(CAST_IDS)('fills the close-up box %s is drawn in at small sizes, feet and rim included', id => {
    const { closeUp: [x, y, side], vessel } = CAST[id]

    expect(x).toBeLessThan(CENTRE - vessel.widthAt(150))
    expect(x + side).toBeGreaterThan(CENTRE + vessel.widthAt(150))
    expect(y).toBeLessThan(vessel.top)
    expect(y + side).toBeGreaterThan(FLOOR)
    expect(y + side).toBeLessThan(FLOOR + 6)
  })

  it('reads any mood it does not know as idle', () => {
    expect(BOT_STATES.map(stateOf)).toEqual([...BOT_STATES])
    expect(stateOf('checking')).toBe('idle')
  })
})

describe.each(CAST_IDS)('%s', id => {
  it('keeps its hands, feet and tool attached and above the floor through a whole hop', () => {
    const frames = film(id, 'done', HOP_MS + 1500)

    expect(Math.min(...frames.map(f => f.body.drop))).toBeLessThan(-30)
    for (const frame of frames) expectWhole(id, frame)
  })

  it.each(BOT_STATES)('stays in one piece while %s, habits, naps and a restless pointer included', state => {
    const senses = (at: number): Senses => ({ look: [Math.sin(at / 170), Math.cos(at / 230)], isAsleep: at > 14_000 && at < 18_000 })
    for (const frame of film(id, state, 24_000, senses)) expectWhole(id, frame)
  })

  it('stays in one piece when its state changes mid-hop', () => {
    const mover = createMover(CAST[id], seeded(3))
    let now = 1000
    for (const state of ['done', 'failed', 'working', 'stopped', 'done', 'asking', 'idle'] as const) {
      mover.become(state)
      for (let i = 0; i < 20; i++) expectWhole(id, mover.step((now += FRAME_MS), AWAKE))
    }
  })

  it('stands differently in each state with nothing moving', () => {
    const still = BOT_STATES.map(state => JSON.stringify({ ...stillFrame(CAST[id], state), face: null }))
    const faces = BOT_STATES.map(state => stillFrame(CAST[id], state).face)

    expect(new Set(still).size).toBe(BOT_STATES.length)
    expect(new Set(faces).size).toBe(BOT_STATES.length)
    for (const state of BOT_STATES) expectWhole(id, stillFrame(CAST[id], state))
  })

  it('hops once when done, then settles', () => {
    const frames = film(id, 'done', 12_000)
    const takeoffs = frames.filter((f, i) => f.body.drop < -10 && (frames[i - 1]?.body.drop ?? 0) >= -10)

    expect(takeoffs).toHaveLength(1)
    for (const frame of frames.slice(Math.ceil((HOP_MS + 100) / FRAME_MS))) expect(Math.abs(frame.body.drop)).toBeLessThan(2)
  })

  it('shakes once when stuck, then stands still', () => {
    const frames = film(id, 'failed', 6000)
    const shaking = frames.slice(0, Math.floor(SHAKE_MS / FRAME_MS)).map(f => f.body.turn)
    const after = frames.slice(Math.ceil((SHAKE_MS + 1500) / FRAME_MS))

    expect(Math.max(...shaking)).toBeGreaterThan(2)
    expect(Math.min(...shaking)).toBeLessThan(-2)
    for (const frame of after) expect(frame.body).toEqual({ drop: 0, stretch: 1, turn: 0 })
  })

  it('does not move at all once stopped', () => {
    const frames = film(id, 'stopped', 3000, at => ({ look: [Math.sin(at / 100), 1], isAsleep: false }))

    for (const frame of frames) expect(frame).toEqual(stillFrame(CAST[id], 'stopped'))
  })

  it('works with its tool hand while at work, looking at it', () => {
    const frames = film(id, 'working', 3000, () => ({ look: [1, -1], isAsleep: false })).slice(60)
    const heights = frames.map(f => f.hands[0][1])

    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(3.5)
    expect(frames.at(-1)!.look[0]).toBeLessThan(0)
    expect(frames.at(-1)!.look[1]).toBeGreaterThan(0)
  })

  it('tilts its head slowly both ways while it asks, one hand up', () => {
    const frames = film(id, 'asking', 8000).slice(60)
    const turns = frames.map(f => f.body.turn)

    expect(Math.max(...turns)).toBeGreaterThan(2)
    expect(Math.min(...turns)).toBeLessThan(-2)
    for (const frame of frames) expect(frame.hands[1][1]).toBeLessThan(frame.arms[1].from[1])
  })

  it('looks where the pointer is, and naps when it has been away', () => {
    const watching = film(id, 'idle', 3000, () => ({ look: [1, 0.5], isAsleep: false })).at(-1)!
    expect(watching.look[0]).toBeGreaterThan(0.8)
    expect(watching.look[1]).toBeGreaterThan(0.4)

    const mover = createMover(CAST[id], seeded(5))
    let now = 1000
    const run = (isAsleep: boolean, frames: number) => {
      let last = mover.step(now, { look: null, isAsleep })
      for (let i = 0; i < frames; i++) last = mover.step((now += FRAME_MS), { look: null, isAsleep })

      return last
    }
    const nap = run(true, 120)
    expect(nap.face).toBe('asleep')
    expect(nap.body.drop).toBeGreaterThan(8)
    expect(run(false, 120).face).not.toBe('asleep')
  })

  it('naps in no other state', () => {
    for (const state of ['working', 'done', 'failed', 'asking'] as const) {
      expect(film(id, state, 2000, () => ({ look: null, isAsleep: true })).every(f => f.face !== 'asleep')).toBe(true)
    }
  })

  it('has a habit of its own now and then, and blinks', () => {
    const frames = film(id, 'idle', 30_000)
    const rest = stillFrame(CAST[id], 'idle')
    const strays = frames.filter(f => far(f.hands[0], rest.hands[0]) > 6 || far(f.hands[1], rest.hands[1]) > 6 || Math.abs(f.hat.turn) > 1.5)

    expect(strays.length).toBeGreaterThan(20)
    expect(strays.length).toBeLessThan(frames.length / 2)
    expect(frames.some(f => f.lids < 0.3)).toBe(true)
  })
})
