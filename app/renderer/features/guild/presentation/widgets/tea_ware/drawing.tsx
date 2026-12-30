import { CAST } from '../../../domain/tea_ware/cast'
import type { CastId } from '../../../domain/tea_ware/cast'
import type { Frame } from '../../../domain/tea_ware/mover'
import { faceOf } from '../../../domain/tea_ware/pose'
import type { FaceName } from '../../../domain/tea_ware/pose'
import { CENTRE, short } from '../../../domain/tea_ware/vessel'
import { FaceOf, MarkOf } from './face'
import { partsOf } from './frame_parts'
import { OUTFITS } from './outfits'
import { paintOf } from './paint'
import type { Sky } from './paint'
import { cupEdge, Fine, ShoeOf, ToolOf, url } from './pieces'
import type { Ids, Pen } from './pieces'

// The whole drawing fits one box for all; the simplified one, with no arms,
// fills a closer one of its own.
export const boxOf = (id: CastId, isSmall: boolean): string => {
  if (!isSmall) return '0 0 240 240'
  const [x, y, side] = CAST[id].closeUp

  return `${x} ${y} ${side} ${side}`
}

const Gradients = ({ ids, outline }: { ids: Ids; outline: string }) => (
  <defs>
    <clipPath id={ids.cup}>
      <path d={outline} />
    </clipPath>
    <linearGradient id={ids.shade}>
      <stop offset="0" stop-color="#A8672C" stop-opacity="0.2" />
      <stop offset="0.13" stop-color="#A8672C" stop-opacity="0" />
      <stop offset="0.6" stop-color="#A8672C" stop-opacity="0" />
      <stop offset="1" stop-color="#A8672C" stop-opacity="0.36" />
    </linearGradient>
    <linearGradient id={ids.base} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.62" stop-color="#8C4E1E" stop-opacity="0" />
      <stop offset="1" stop-color="#8C4E1E" stop-opacity="0.26" />
    </linearGradient>
    <linearGradient id={ids.inner}>
      <stop offset="0" stop-color="#DDB787" />
      <stop offset="0.5" stop-color="#EED3AC" />
      <stop offset="1" stop-color="#F7E4C6" />
    </linearGradient>
    <linearGradient id={ids.tea}>
      <stop offset="0" stop-color="#AF581F" />
      <stop offset="0.55" stop-color="#C9742A" />
      <stop offset="1" stop-color="#E5962F" />
    </linearGradient>
  </defs>
)

// An arm or a leg: its edge, then its colour, on one curve.
const LimbOf = ({ pen, name, colour, width }: { pen: Pen; name: 'arm-0' | 'arm-1' | 'leg-0' | 'leg-1'; colour: string; width: number }) => (
  <>
    <path data-part={name} {...pen.parts[name]} fill="none" stroke={pen.p.edge} stroke-width={pen.isSmall ? 14.5 : 12.4} />
    <path data-part={name} {...pen.parts[name]} fill="none" stroke={colour} stroke-width={width} stroke-linecap="round" />
  </>
)

type Props = { id: CastId; frame: Frame; face: FaceName; sky: Sky; name: string; isSmall: boolean; hasMark: boolean }

// One helper, from the floor up: its shadow, legs and shoes, the cup in its
// clothes, its face and hat, then its arms and what they hold.
export const TeaWare = ({ id, frame, face, sky, name, isSmall, hasMark }: Props) => {
  const character = CAST[id]
  const v = character.vessel
  const p = paintOf(character.cloth, sky)
  const ids: Ids = { cup: `${name}-cup`, shade: `${name}-shade`, base: `${name}-base`, inner: `${name}-inner`, tea: `${name}-tea` }
  const parts = partsOf(character, { ...frame, face })
  const pen: Pen = { v, p, ids, isSmall, parts }
  const outfit = OUTFITS[id](pen)
  const mark = faceOf(face).mark

  return (
    <>
      <Gradients ids={ids} outline={v.outline} />
      <ellipse data-part="shadow" {...parts.shadow} cx={CENTRE} cy="227" ry="5.5" fill={p.floor} />
      {(['leg-0', 'leg-1'] as const).map(leg => (
        <LimbOf key={leg} pen={pen} name={leg} colour={outfit.trousers ?? p.cup} width={outfit.trousers === undefined ? 10 : 11.4} />
      ))}
      {(['foot-0', 'foot-1'] as const).map((foot, i) => (
        <g key={foot} data-part={foot} {...parts[foot]}>
          <ShoeOf kind={character.shoe} p={i === 0 && outfit.leftShoe !== undefined ? paintOf(outfit.leftShoe, sky) : p} />
        </g>
      ))}
      <g data-part="body" {...parts.body} style="isolation:isolate">
        {outfit.back}
        <g clip-path={url(ids.cup)}>
          <path d={v.outline} fill={p.cup} />
          <Fine pen={pen}>
            <ellipse cx={short(CENTRE - v.widthAt(v.top + 34) * 0.8)} cy={v.top + 34} rx="5" ry="15" fill={p.white} opacity="0.75" />
          </Fine>
          {outfit.clothes}
          <g style="mix-blend-mode:multiply">
            <path d={v.outline} fill={url(ids.shade)} />
            <path d={v.outline} fill={url(ids.base)} />
            <path d={`M-60 -60H320V320H-60Z${v.outline}`} fill={p.shade} fill-rule="evenodd" opacity="0.24" transform="translate(-15 -7)" />
          </g>
        </g>
        <path d={v.outline} fill="none" {...cupEdge(pen)} />
        {outfit.top}
        {outfit.front}
        <FaceOf name={face} character={character} outfit={outfit} pen={pen} />
        {outfit.hat !== undefined && (
          <g data-part="hat" {...parts.hat}>
            {outfit.hat}
          </g>
        )}
        {hasMark && mark !== undefined && <MarkOf mark={mark} pen={pen} />}
      </g>
      {!isSmall && (
        <>
          {character.holds.map((tool, i) => tool === 'ribbon' && (
            <path key={i} data-part={`ribbon-${i}`} {...parts[`ribbon-${i as 0 | 1}`]} fill="none" stroke={i === 0 ? p.ribbon : p.cloth} stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" />
          ))}
          {([0, 1] as const).map(i => (
            <g key={i}>
              <LimbOf pen={pen} name={`arm-${i}`} colour={p.cup} width={10} />
              {outfit.sleeve !== undefined && <path data-part={`sleeve-${i}`} {...parts[`sleeve-${i}`]} fill="none" stroke={outfit.sleeve} stroke-width="13" stroke-linecap="round" />}
            </g>
          ))}
          {([1, 0] as const).map(i => (
            <g key={i}>
              <g data-part={`tool-${i}`} {...parts[`tool-${i}`]}>
                <ToolOf kind={character.holds[i]} pen={pen} />
              </g>
              <g data-part={`hand-${i}`} {...parts[`hand-${i}`]}>
                <ellipse rx="7.6" ry="7.2" fill={p.cup} {...cupEdge(pen)} />
                <ellipse cx={i === 1 ? -5 : 5} cy="-4.5" rx="3.2" ry="4" transform={`rotate(${i === 1 ? -28 : 28})`} fill={p.cup} {...cupEdge(pen)} />
              </g>
            </g>
          ))}
        </>
      )}
    </>
  )
}
