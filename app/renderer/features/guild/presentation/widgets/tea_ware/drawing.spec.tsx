// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/preact'
import { afterEach, describe, expect, it } from 'vitest'

import { CAST, CAST_IDS } from '../../../domain/tea_ware/cast'
import type { CastId } from '../../../domain/tea_ware/cast'
import { FLOOR, HOP_MS } from '../../../domain/tea_ware/motion'
import { createMover, stillFrame } from '../../../domain/tea_ware/mover'
import { BOT_STATES } from '../../../domain/tea_ware/pose'
import type { BotState } from '../../../domain/tea_ware/pose'
import { lowestOf } from '../../../test_support'
import { TeaWare } from './drawing'
import { partsOf, placeParts } from './frame_parts'
import { APP_SKY } from './paint'

afterEach(cleanup)

const FRAME_MS = 1000 / 60
// The middle of the shadow a helper stands on. A line's own edge may reach it, never pass it.
const GROUND = FLOOR + 1
// The attributes that place a part are rounded to a tenth.
const ROUNDING = 0.1

const drawn = (id: CastId) => {
  const frame = stillFrame(CAST[id], 'idle')

  return render(<svg><TeaWare id={id} frame={frame} face={frame.face} sky={APP_SKY} name={id} isSmall={false} hasMark={false} /></svg>).container.querySelector('svg')!
}

// The drawing at each moment of a state, as the page would show it.
const play = (id: CastId, state: BotState, ms: number, every: number, look: (svg: Element) => void) => {
  const svg = drawn(id)
  const mover = createMover(CAST[id], () => 0.5)
  mover.become(state)
  for (let i = 0; i * FRAME_MS < ms; i++) {
    const at = i * FRAME_MS
    const frame = mover.step(1000 + at, { look: [Math.sin(at / 170), Math.cos(at / 230)], isAsleep: at > 9000 })
    if (i % every !== 0) continue
    placeParts(svg, partsOf(CAST[id], frame))
    look(svg)
  }
}

const part = (svg: Element, name: string) => svg.querySelector(`[data-part="${name}"]`)!
const placeOf = (element: Element) => (element.getAttribute('transform')!.match(/-?[\d.]+/g) ?? []).slice(0, 2).map(Number)
const endOf = (limb: Element) => (limb.getAttribute('d')!.match(/-?[\d.]+/g) ?? []).slice(-2).map(Number)

// Each shoe, tool and ribbon that reaches under the floor, and how far.
const underFloor = (svg: Element): string[] =>
  ['foot-0', 'foot-1', 'tool-0', 'tool-1', 'ribbon-0', 'ribbon-1'].flatMap(name => {
    const element = svg.querySelector(`[data-part="${name}"]`)
    const under = element === null ? 0 : lowestOf(element) - GROUND

    return under > ROUNDING ? [`${name} by ${under.toFixed(1)}`] : []
  })

describe.each(CAST_IDS)('%s as it is drawn', id => {
  it('keeps every hand on its arm, tool in its hand and foot on its leg through a whole hop', () => {
    let highest = FLOOR
    play(id, 'done', HOP_MS + 300, 1, svg => {
      for (const i of [0, 1]) {
        const hand = placeOf(part(svg, `hand-${i}`))
        const foot = placeOf(part(svg, `foot-${i}`))
        const ankle = endOf(part(svg, `leg-${i}`))
        highest = Math.min(highest, foot[1]!)

        expect(endOf(part(svg, `arm-${i}`))).toEqual(hand)
        expect(placeOf(part(svg, `tool-${i}`))).toEqual(hand)
        expect(Math.hypot(ankle[0]! - foot[0]!, ankle[1]! - foot[1]!)).toBeLessThan(14)
      }
    })

    expect(highest).toBeLessThan(FLOOR - 20)
  })

  it('draws no shoe, tool or ribbon under the floor through a whole hop', () => {
    const under = new Set<string>()
    play(id, 'done', HOP_MS + 300, 1, svg => underFloor(svg).forEach(found => under.add(found)))

    expect([...under]).toEqual([])
  })

  // Left alone for nine seconds, an idle helper naps too.
  it.each(BOT_STATES)('draws no shoe, tool or ribbon under the floor while %s', state => {
    const under = new Set<string>()
    play(id, state, state === 'idle' ? 12_000 : 4000, 4, svg => underFloor(svg).forEach(found => under.add(found)))

    expect([...under]).toEqual([])
  })
})
