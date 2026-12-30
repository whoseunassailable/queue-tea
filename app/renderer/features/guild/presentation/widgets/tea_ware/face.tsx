import type { Character } from '../../../domain/tea_ware/cast'
import { faceOf } from '../../../domain/tea_ware/pose'
import type { Brows, Eyes, FaceName, Mark, Mouth } from '../../../domain/tea_ware/pose'
import { CENTRE } from '../../../domain/tea_ware/vessel'
import type { Outfit } from './outfits'
import { Fine, HEART, Line } from './pieces'
import type { Pen } from './pieces'

// The face, about its own middle: wide-set eyes, low on the cup, the mouth
// between them, as on the app's icon.
const EYE_OUT = 20
const SMALL_FACE = 1.32

const MOUTHS: Readonly<Record<Mouth, { d: string; isFilled?: boolean }>> = {
  smile: { d: 'M-7 8Q0 15.5 7 8' },
  open: { d: 'M-9 6Q0 8 9 6Q9 18 0 18.5Q-9 18 -9 6Z', isFilled: true },
  small: { d: 'M0 8C3.4 8 3.4 15 0 15C-3.4 15 -3.4 8 0 8Z', isFilled: true },
  flat: { d: 'M-6 11.5L6 11.5' },
  wobble: { d: 'M-8 12Q-4 8 0 12Q4 16 8 12' },
  smirk: { d: 'M-6.5 11.5Q1 14 7.5 7.5' },
  cat: { d: 'M-8 8.5Q-4 14.5 0 8.5Q4 14.5 8 8.5' },
}

const BROWS: Readonly<Record<Brows, readonly [left: string, right: string]>> = {
  focus: ['translate(2 3) rotate(20)', 'translate(-2 3) rotate(-20)'],
  worry: ['translate(0 -2) rotate(-20)', 'translate(0 -2) rotate(20)'],
  one: ['translate(0 1) rotate(6)', 'translate(0 -5) rotate(-10)'],
}

const Eye = ({ eyes, pen }: { eyes: Eyes; pen: Pen }) => {
  const { p, isSmall } = pen
  if (eyes !== 'open') return <Line d={eyes === 'happy' ? 'M-7 2.5Q0 -8 7 2.5' : 'M-7 0Q0 5.5 7 0'} colour={p.ink} width={isSmall ? 3.8 : 3} />

  return (
    <g data-part="pupil" {...pen.parts.pupil}>
      <g data-part="lids" {...pen.parts.lids}>
        <ellipse rx="7" ry="8.4" fill={p.ink} />
        <circle cx="1.6" cy="-3.6" r="2.5" fill={p.white} />
        <Fine pen={pen}>
          <circle cx="-2.4" cy="3.4" r="1.1" fill={p.white} opacity="0.7" />
        </Fine>
      </g>
    </g>
  )
}

export const FaceOf = ({ name, character, outfit, pen }: { name: FaceName; character: Character; outfit: Outfit; pen: Pen }) => {
  const { p, isSmall } = pen
  const face = faceOf(name)
  const mouth = MOUTHS[face.mouth]
  const brows = face.brows === undefined ? null : BROWS[face.brows]

  return (
    <g data-part="face" {...pen.parts.face}>
      <g transform={`translate(${CENTRE} ${character.face.y}) scale(${character.face.scale * (isSmall ? SMALL_FACE : 1)})`}>
        <Fine pen={pen}>
          <ellipse cx="-29.5" cy="12" rx="7.6" ry="5.4" fill={p.cheek} opacity={face.cheeks} />
          <ellipse cx="29.5" cy="12" rx="7.6" ry="5.4" fill={p.cheek} opacity={face.cheeks} />
        </Fine>
        {[-1, 1].map((side, i) => (
          <g key={side}>
            <g transform={`translate(${side * EYE_OUT} 0)`}>
              <Eye eyes={face.eyes} pen={pen} />
            </g>
            {brows !== null && (
              <g transform={`translate(${side * EYE_OUT} -15) ${brows[i]}`}>
                <Line d="M-6 1Q0 -2.5 6 1" colour={p.ink} width={2.8} />
              </g>
            )}
          </g>
        ))}
        {outfit.onCheek}
        <g transform={`translate(0 ${character.face.mouthDrop})`}>
          <path d={mouth.d} fill={mouth.isFilled === true ? p.ink : 'none'} stroke={p.ink} stroke-width={mouth.isFilled === true ? 1.4 : isSmall ? 3.8 : 3} stroke-linecap="round" stroke-linejoin="round" />
          {face.mouth === 'open' && <path d="M-5.2 15.6Q0 10 5.2 15.6Q3 18 0 18Q-3 18 -5.2 15.6Z" fill={p.tongue} />}
        </g>
        {outfit.onFace}
      </g>
    </g>
  )
}

const SPARK = 'M0 -7L1.8 -1.8L7 0L1.8 1.8L0 7L-1.8 1.8L-7 0L-1.8 -1.8Z'

// The mark beside the head. Shapes, not letters, so nothing reads them out.
const markOf = (mark: Mark, pen: Pen) => {
  const { p } = pen
  if (mark === 'sparkle') {
    return ['translate(4 -4) scale(1.3)', 'translate(-128 6)'].map(place => <path key={place} d={SPARK} transform={place} fill={p.yellow} stroke={p.yellowEdge} stroke-width="1" stroke-linejoin="round" />)
  }
  if (mark === 'sweat') return <path d="M0 -6C3 -1 4 2 0 4.5C-4 2 -3 -1 0 -6Z" transform="translate(-10 14) scale(1.7)" fill={p.drop} stroke={p.dropEdge} stroke-width="0.8" />
  if (mark === 'question') {
    return (
      <>
        <Line d="M-6 -8A7 7 0 1 1 4 -1.5Q1 0.5 1 4" colour={p.accent} width={4.4} />
        <circle cx="1" cy="11.5" r="2.8" fill={p.accent} />
      </>
    )
  }

  return (
    <>
      <Line d="M-6 2H3L-6 12H3" colour={p.accent} width={3} />
      <Line d="M9 -14H15L9 -7H15" colour={p.accent} width={2.4} />
    </>
  )
}
// High enough to clear a hat's brim and a raised hand.
const MARK_LOWEST = 60

export const MarkOf = ({ mark, pen }: { mark: Mark; pen: Pen }) => (
  <g data-mark={mark} transform={`translate(${CENTRE + 66} ${Math.min(pen.v.top - 22, MARK_LOWEST)})`}>
    <g class="tw-mark">{markOf(mark, pen)}</g>
  </g>
)

export const Heart = ({ p }: { p: Pen['p'] }) => (
  <g transform="translate(120 175) scale(1.55)">
    <path d={HEART} fill={p.heart} stroke={p.clothDark} stroke-opacity="0.7" stroke-width="1.1" />
    <Line d="M-4.5 -4q1 -2.5 3 -2" colour={p.white} width={1.8} opacity={0.8} />
  </g>
)
