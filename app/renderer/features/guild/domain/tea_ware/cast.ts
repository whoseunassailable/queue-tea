import type { HelperId } from '../../../../../../types'
import type { FaceName, Spot } from './pose'
import { vessel } from './vessel'
import type { Point, Vessel } from './vessel'

// Who the helpers are, in numbers: the cup each one is, where its face and
// arms sit, what it holds and how it carries itself. What they wear is drawn
// in presentation/widgets/tea_ware/outfits.tsx.

// Tea-ch is no quest helper, but stands in the Guild Hall with them.
export type CastId = HelperId | 'tea-ch'
export type Shoe = 'boot' | 'clog' | 'slipper' | 'sneaker' | 'dress' | 'loafer'
export type Tool = 'chain' | 'pencil' | 'book' | 'pen' | 'tube' | 'spoon' | 'pointer' | 'ribbon'

// How far each tool hangs below the hand that holds it, at any angle it swings to.
export const TOOL_REACH: Readonly<Record<Tool, number>> = { chain: 60.5, pencil: 29, book: 15, pen: 14, tube: 8, spoon: 55.5, pointer: 16, ribbon: 28 }

// A small thing it does now and then while it waits.
type Habit = {
  ms: number
  face?: FaceName
  hands: readonly [Spot | null, Spot | null]
  isDrawing?: boolean
  isHopping?: boolean
  isTippingHat?: boolean
}

export type Character = {
  cloth: string
  vessel: Vessel
  face: { y: number; scale: number; mouthDrop: number }
  shoulder: number
  // How far out from the middle its shoulders are.
  reachFrom: number
  shoe: Shoe
  holds: readonly [Tool | null, Tool | null]
  rest: readonly [Spot, Spot]
  // Its tool hand sitting down, when the tool is too long to hang.
  low: Spot
  // The square its simplified drawing fills: left, top and side.
  closeUp: readonly [x: number, y: number, side: number]
  // What hangs loose from it (a chain, a tassel) swings about this point.
  loose: Point
  base: FaceName
  // How fast its eyes follow, 0..1 a frame, and how far it leans that way.
  gaze: number
  lean: number
  blink: readonly [least: number, most: number]
  habit: Habit
}

const HAND_DOWN: Spot = [8, 22]
const LAP: Spot = [10, 20]

type Sketch = Omit<Character, 'reachFrom' | 'low' | 'loose' | 'face'> & { low?: Spot; loose?: Point; face: { y: number; scale?: number; mouthDrop?: number } }

const character = ({ low = LAP, loose = [0, 0], face, ...rest }: Sketch): Character => ({
  ...rest,
  low,
  loose,
  face: { scale: 1, mouthDrop: 0, ...face },
  // The arm starts just inside the cup's edge, so no gap shows.
  reachFrom: rest.vessel.widthAt(rest.shoulder) - 5,
})

export const CAST: Readonly<Record<CastId, Character>> = {
  'commit-chai-n': character({
    cloth: '#3F9DB2',
    vessel: vessel([[94, 53], [130, 53], [165, 53], [190, 52]], 192, 26),
    face: { y: 136 },
    closeUp: [59, 79, 150],
    shoulder: 163,
    shoe: 'boot',
    holds: ['chain', null],
    rest: [[22, -12], HAND_DOWN],
    low: [22, -14],
    base: 'smile',
    gaze: 0.16,
    lean: 5,
    blink: [2600, 5200],
    habit: { ms: 1200, hands: [[28, -30], null] },
  }),
  'mocha-mockup': character({
    cloth: '#4FAF8B',
    vessel: vessel([[110, 63], [130, 61], [155, 52], [175, 43], [190, 38]], 191, 34),
    face: { y: 143 },
    closeUp: [40, 45, 184],
    shoulder: 163,
    shoe: 'clog',
    holds: ['pencil', null],
    rest: [[27, 0], [9, 20]],
    base: 'cat',
    gaze: 0.1,
    lean: 7,
    blink: [2200, 4600],
    habit: { ms: 1700, hands: [[30, -8], null], isDrawing: true },
  }),
  'chai-pter': character({
    cloth: '#DDA43C',
    vessel: vessel([[80, 48], [92, 44], [130, 42], [165, 40], [190, 38]], 192, 17),
    face: { y: 128, scale: 0.92, mouthDrop: 5 },
    closeUp: [38, 66, 163],
    shoulder: 160,
    shoe: 'slipper',
    holds: ['book', 'pen'],
    rest: [[24, 4], [15, 10]],
    base: 'smile',
    gaze: 0.07,
    lean: 3,
    blink: [3400, 6400],
    habit: { ms: 1100, hands: [null, [-16, -28]] },
  }),
  'tea-dd': character({
    cloth: '#8D7CDB',
    vessel: vessel([[74, 25], [94, 26], [112, 36], [140, 51], [170, 60], [190, 62]], 192, 22),
    face: { y: 143, scale: 0.95 },
    closeUp: [37, 63, 166],
    shoulder: 166,
    shoe: 'sneaker',
    holds: ['tube', null],
    rest: [[20, -6], [12, 14]],
    base: 'happy',
    gaze: 0.3,
    lean: 6,
    blink: [1500, 3400],
    habit: { ms: 1000, hands: [[24, -26], null], isHopping: true },
  }),
  'tea-concile': character({
    cloth: '#DC7388',
    vessel: vessel([[99, 50], [130, 51], [160, 46], [190, 38]], 191, 42),
    face: { y: 137 },
    closeUp: [32, 54, 175],
    shoulder: 164,
    shoe: 'sneaker',
    holds: ['ribbon', 'ribbon'],
    rest: [[27, 5], [27, 5]],
    base: 'smile',
    gaze: 0.12,
    lean: 4,
    blink: [2800, 5600],
    habit: { ms: 1500, face: 'joy', hands: [[-20, 14], [-20, 14]] },
  }),
  'tea-cide': character({
    cloth: '#5D87D4',
    vessel: vessel([[108, 47], [135, 48], [162, 43], [190, 36]], 191, 36),
    face: { y: 143, scale: 0.95 },
    closeUp: [44, 68, 161],
    shoulder: 164,
    shoe: 'dress',
    holds: ['spoon', null],
    rest: [[23, 6], [4, 18]],
    low: [22, -10],
    base: 'skeptic',
    gaze: 0.2,
    lean: 3,
    blink: [3000, 6000],
    habit: { ms: 1200, hands: [null, [-8, -34]], isTippingHat: true },
  }),
  'tea-ch': character({
    cloth: '#9CBF4B',
    vessel: vessel([[102, 51], [135, 52], [165, 48], [190, 42]], 191, 40),
    face: { y: 139 },
    closeUp: [48, 54, 175],
    shoulder: 164,
    shoe: 'loafer',
    holds: ['pointer', null],
    rest: [[24, 0], HAND_DOWN],
    loose: [163, 79],
    base: 'smile',
    gaze: 0.09,
    lean: 3,
    blink: [3200, 6000],
    habit: { ms: 1300, face: 'happy', hands: [[30, -14], null] },
  }),
}

export const CAST_IDS = Object.keys(CAST) as CastId[]
