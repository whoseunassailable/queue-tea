import type { Character } from '../../../domain/tea_ware/cast'
import { bodyTransform, mix, onBody } from '../../../domain/tea_ware/motion'
import type { Limb, Placed, Side } from '../../../domain/tea_ware/motion'
import type { Frame } from '../../../domain/tea_ware/mover'
import { faceOf } from '../../../domain/tea_ware/pose'
import { CENTRE } from '../../../domain/tea_ware/vessel'
import type { Point } from '../../../domain/tea_ware/vessel'

// The attributes that place each moving part. The first drawing is made with
// them and every later frame only sets them again, so the still helper and the
// moving one can't drift apart.
export type PartName =
  | 'shadow' | 'body' | 'hat' | 'loose' | 'face' | 'pupil' | 'lids'
  | 'leg-0' | 'leg-1' | 'foot-0' | 'foot-1' | 'arm-0' | 'arm-1' | 'sleeve-0' | 'sleeve-1' | 'hand-0' | 'hand-1' | 'tool-0' | 'tool-1' | 'ribbon-0' | 'ribbon-1'
export type Parts = Readonly<Record<PartName, Readonly<Record<string, string>>>>

// Where Tea-Concile's two ribbons are tied.
const KNOT: Point = [CENTRE, 174]
// How much of the arm a sleeve covers.
const SLEEVE = 0.66

const at = ([x, y]: Point): string => `${x.toFixed(1)} ${y.toFixed(1)}`
const between = (a: Point, b: Point, t: number): Point => [mix(a[0], b[0], t), mix(a[1], b[1], t)]

const curve = ({ from, bend, to }: Limb): string => `M${at(from)}Q${at(bend)} ${at(to)}`

// The first part of a limb's curve, cut where the sleeve ends.
const sleeve = ({ from, bend, to }: Limb): string => {
  const [near, far] = [between(from, bend, SLEEVE), between(bend, to, SLEEVE)]

  return `M${at(from)}Q${at(near)} ${at(between(near, far, SLEEVE))}`
}

const ribbon = (knot: Point, hand: Point, side: Side): string =>
  `M${at(knot)}C${at([knot[0] + side * 16, knot[1] + 20])} ${at([hand[0] - side * 14, hand[1] + 20])} ${at(hand)}` +
  `C${at([hand[0] + side * 7, hand[1] + 8])} ${at([hand[0] + side, hand[1] + 16])} ${at([hand[0] + side * 7, hand[1] + 25])}`

const standing = ({ x, y, turn }: Placed, side: Side = 1): string => `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${side} 1) rotate(${turn.toFixed(1)})`

export const partsOf = (character: Character, frame: Frame): Parts => {
  const [lookX, lookY] = frame.look
  const [wide, tall] = faceOf(frame.face).size ?? [1, 1]
  const knot = onBody(frame.body, KNOT)
  const [px, py] = character.loose

  return {
    shadow: { rx: frame.shadow.width.toFixed(1), opacity: frame.shadow.opacity.toFixed(2) },
    body: { transform: bodyTransform(frame.body) },
    hat: { transform: `translate(0 ${frame.hat.lift.toFixed(1)}) rotate(${frame.hat.turn.toFixed(1)} ${CENTRE} ${character.vessel.top})` },
    loose: { transform: `rotate(${frame.swing.toFixed(1)} ${px} ${py})` },
    face: { transform: `translate(${(lookX * 5).toFixed(2)} ${(lookY * 3.5).toFixed(2)}) rotate(${frame.tilt.toFixed(2)} ${CENTRE} ${character.face.y})` },
    pupil: { transform: `translate(${(lookX * 3.4).toFixed(2)} ${(lookY * 3).toFixed(2)})` },
    lids: { transform: `scale(${wide} ${(tall * frame.lids).toFixed(3)})` },
    'leg-0': { d: curve(frame.legs[0]) },
    'leg-1': { d: curve(frame.legs[1]) },
    'foot-0': { transform: standing(frame.feet[0], -1) },
    'foot-1': { transform: standing(frame.feet[1]) },
    'arm-0': { d: curve(frame.arms[0]) },
    'arm-1': { d: curve(frame.arms[1]) },
    'sleeve-0': { d: sleeve(frame.arms[0]) },
    'sleeve-1': { d: sleeve(frame.arms[1]) },
    'hand-0': { transform: `translate(${at(frame.hands[0])})` },
    'hand-1': { transform: `translate(${at(frame.hands[1])})` },
    'tool-0': { transform: standing(frame.tools[0]) },
    'tool-1': { transform: standing(frame.tools[1]) },
    'ribbon-0': { d: ribbon(knot, frame.hands[0], -1) },
    'ribbon-1': { d: ribbon(knot, frame.hands[1], 1) },
  }
}

// Sets the parts of a drawing already on the page, touching only what changed.
export const placeParts = (svg: Element, parts: Parts): void => {
  for (const element of svg.querySelectorAll('[data-part]')) {
    for (const [name, value] of Object.entries(parts[element.getAttribute('data-part') as PartName])) {
      if (element.getAttribute(name) !== value) element.setAttribute(name, value)
    }
  }
}
