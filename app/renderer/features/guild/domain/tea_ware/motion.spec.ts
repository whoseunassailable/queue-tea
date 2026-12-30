import { describe, expect, it } from 'vitest'

import { ARM, armOf, BLINK_MS, FLOOR, footOn, hopAt, LEG, legOf, lidsAt, onBody, shakeAt } from './motion'

const across = (steps: number) => Array.from({ length: steps + 1 }, (_, i) => i / steps)
const far = (a: readonly [number, number], b: readonly [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1])

describe('a hop', () => {
  it('starts and ends standing', () => {
    for (const u of [0, 1]) {
      expect(hopAt(u).drop).toBeCloseTo(0, 5)
      expect(hopAt(u).stretch).toBeCloseTo(1, 5)
      expect(hopAt(u).air).toBe(0)
    }
  })

  it('crouches, leaves the floor once, then lands in a crouch', () => {
    const poses = across(200).map(hopAt)
    const flights = poses.filter((pose, i) => pose.air > 0 && (poses[i - 1]?.air ?? 0) === 0)

    expect(flights).toHaveLength(1)
    expect(Math.max(...poses.map(p => p.air))).toBeGreaterThan(30)
    expect(hopAt(0.2).drop).toBeGreaterThan(5)
    expect(hopAt(0.8).drop).toBeGreaterThan(5)
  })

  it('never jumps between two frames', () => {
    const poses = across(400).map(hopAt)
    poses.slice(1).forEach((pose, i) => {
      expect(Math.abs(pose.drop - poses[i]!.drop)).toBeLessThan(2)
      expect(Math.abs(pose.stretch - poses[i]!.stretch)).toBeLessThan(0.03)
    })
  })
})

describe('a shake', () => {
  it('starts and ends upright, and leans both ways between', () => {
    const turns = across(100).map(shakeAt)

    expect(turns[0]).toBeCloseTo(0, 5)
    expect(turns.at(-1)).toBeCloseTo(0, 5)
    expect(Math.max(...turns)).toBeGreaterThan(2)
    expect(Math.min(...turns)).toBeLessThan(-2)
  })
})

describe('a blink', () => {
  it('shuts the eyes and opens them again', () => {
    expect(lidsAt(0)).toBe(1)
    expect(lidsAt(70)).toBeLessThan(0.2)
    expect(lidsAt(BLINK_MS)).toBe(1)
  })
})

describe('limbs', () => {
  it('draws an arm from the shoulder to the hand, bent outwards, and straight at full reach', () => {
    const bent = armOf([170, 160], [180, 180], 1)
    expect(bent.from).toEqual([170, 160])
    expect(bent.to).toEqual([180, 180])
    expect(bent.bend[0]).toBeGreaterThan(175)

    const reach = armOf([170, 160], [170 + ARM, 160], 1)
    expect(reach.bend[0]).toBeCloseTo(170 + ARM / 2, 5)
    expect(reach.bend[1]).toBeCloseTo(160, 5)
  })

  it('mirrors one side to the other', () => {
    const [left, right] = [armOf([70, 160], [60, 180], -1), armOf([170, 160], [180, 180], 1)]

    expect(240 - left.bend[0]).toBeCloseTo(right.bend[0], 5)
    expect(left.bend[1]).toBeCloseTo(right.bend[1], 5)
  })

  it('keeps a foot flat on the floor, however far it turns', () => {
    for (const turn of [-14, 0, 10, 22]) {
      const foot = footOn(142, 0, turn)
      const lowest = [-11, 21.5].map(x => foot.y + x * Math.sin((turn * Math.PI) / 180))
      expect(Math.max(...lowest)).toBeLessThanOrEqual(FLOOR + 0.01)
    }
    expect(footOn(142, 0, 0).y).toBe(FLOOR)
  })

  it('lifts the foot rather than stretching the leg', () => {
    const leg = legOf([137, 140], footOn(142, 0, 0), 1)

    expect(far(leg.joint.from, leg.joint.to)).toBeLessThanOrEqual(LEG + 0.01)
    expect(leg.foot.y).toBeLessThan(FLOOR)
  })

  it('carries a point on the cup with the cup', () => {
    expect(onBody({ drop: 0, stretch: 1, turn: 0 }, [150, 160])).toEqual([150, 160])
    const [x, y] = onBody({ drop: 10, stretch: 0.9, turn: 0 }, [150, 184])
    expect(x).toBeCloseTo(120 + 30 / 0.9, 5)
    expect(y).toBeCloseTo(194 + 10 - 9, 5)
  })
})
