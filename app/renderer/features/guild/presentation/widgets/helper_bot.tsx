import { useEffect, useId, useRef, useState } from 'preact/hooks'

import { useStill } from '../../../../core/widgets/calm'
import { CAST } from '../../domain/tea_ware/cast'
import type { CastId } from '../../domain/tea_ware/cast'
import { createMover, stillFrame } from '../../domain/tea_ware/mover'
import type { Mover } from '../../domain/tea_ware/mover'
import { stateOf } from '../../domain/tea_ware/pose'
import type { BotState, FaceName, Look } from '../../domain/tea_ware/pose'
import { helperStage } from '../state_management/bot_stage'
import { boxOf, TeaWare } from './tea_ware/drawing'
import { partsOf, placeParts } from './tea_ware/frame_parts'
import { APP_SKY } from './tea_ware/paint'
import '../tea_ware.css'

// Below this many pixels the arms, the tool and the fine lines only blur.
const FULL_FROM_PX = 48
// The pointer counts as far off to one side this many drawing widths away.
const FAR = 0.8

// Which way the pointer is from the middle of the drawing, or null when there
// is no pointer yet or no size to look from.
const lookFrom = (box: DOMRect, pointer: readonly [number, number] | null): Look | null => {
  if (pointer === null || box.width === 0) return null
  const [dx, dy] = [pointer[0] - (box.left + box.width / 2), pointer[1] - (box.top + box.height * 0.58)]
  const away = Math.hypot(dx, dy)
  if (away === 0) return null
  const far = Math.min(1, away / (box.width * FAR))

  return [(dx / away) * far, (dy / away) * far]
}

// One helper as a living piece of tea-ware. Its mood (idle, working, done,
// failed, stopped, asking) sets its face, its hands and how it moves. Calm mode
// and reduced motion keep it still, with the mood showing.
export const HelperBot = ({ id, mood, size = 120 }: { id: CastId; mood: string; size?: number }) => {
  const character = CAST[id]
  const state = stateOf(mood)
  const isStill = useStill()
  const name = useId()
  const svg = useRef<SVGSVGElement>(null)
  const mover = useRef<Mover | null>(null)
  const still = stillFrame(character, state)
  // The face it is making while it moves. A new state starts from its own.
  const [moving, setMoving] = useState<{ state: BotState; face: FaceName } | null>(null)
  const face = !isStill && moving?.state === state ? moving.face : still.face
  const shown = useRef({ state, face })
  shown.current = { state, face }

  useEffect(() => mover.current?.become(state), [state])
  useEffect(() => {
    const element = svg.current
    if (isStill || element === null) return
    const own = createMover(character)
    own.become(shown.current.state)
    mover.current = own
    let box = element.getBoundingClientRect()
    const leave = helperStage.join({
      element,
      measure: () => {
        box = element.getBoundingClientRect()
      },
      draw: (now, scene) => {
        const frame = own.step(now, { look: lookFrom(box, scene.pointer), isAsleep: scene.isAway })
        if (frame.face !== shown.current.face) setMoving({ state: shown.current.state, face: frame.face })
        placeParts(element, partsOf(character, frame))
      },
    })

    return () => {
      leave()
      mover.current = null
      placeParts(element, partsOf(character, stillFrame(character, shown.current.state)))
    }
  }, [character, isStill])

  const isSmall = size < FULL_FROM_PX

  return (
    <svg ref={svg} class={`bot ${mood}`} data-helper={id} viewBox={boxOf(id, isSmall)} width={size} height={size} aria-hidden="true">
      <TeaWare id={id} frame={still} face={face} sky={APP_SKY} name={name} isSmall={isSmall} hasMark={!isSmall} />
    </svg>
  )
}
