import type { JSX } from 'preact'

import type { CastId } from '../../../domain/tea_ware/cast'
import { short } from '../../../domain/tea_ware/vessel'
import type { Point } from '../../../domain/tea_ware/vessel'
import { Heart } from './face'
import { cupEdge, edge, Fine, Handle, Line, Rim, Steam, url, Wisp } from './pieces'
import type { Pen } from './pieces'

// What each character wears, in the layers the cup is drawn in.
export type Outfit = {
  // Behind the cup.
  back?: JSX.Element
  // Wrapped on it, and shaded with it.
  clothes?: JSX.Element
  // Its rim, and what rises from it.
  top?: JSX.Element
  // On its front, under the face.
  front?: JSX.Element
  // Sits loose, and trails the body.
  hat?: JSX.Element
  onFace?: JSX.Element
  onCheek?: JSX.Element
  sleeve?: string
  trousers?: string
  // The left shoe, when the pair doesn't match.
  leftShoe?: string
}

const mirrored = (points: readonly Point[]): Point[] => points.map(([u, y]) => [-u, y])

// The same cloth on both sides of the front.
const BothSides = ({ pen, points, fill }: { pen: Pen; points: readonly Point[]; fill: string }) => <path d={pen.v.patch(points) + pen.v.patch(mirrored(points))} fill={fill} />

const Lens = ({ pen, x, r, colour, width }: { pen: Pen; x: number; r: number; colour: string; width: number }) => (
  <>
    <circle cx={x} cy="0" r={r} fill={pen.p.white} fill-opacity="0.05" stroke={colour} stroke-width={width} />
    <Fine pen={pen}>
      <Line d={`M${short(x - r * 0.5)} ${short(-r * 0.45)}q${short(r * 0.3)} ${short(-r * 0.3)} ${short(r * 0.6)} ${short(-r * 0.3)}`} colour={pen.p.white} width={1.8} opacity={0.8} />
    </Fine>
  </>
)

const commitChaiN = (pen: Pen): Outfit => {
  const { v, p } = pen
  const buttons = [-0.87, 0.87].map(u => v.at(u, 160))

  return {
    trousers: p.trousers,
    back: <rect x="163" y="108" width="35" height="50" rx="17.5" fill="none" stroke={p.cloth} stroke-width="9" />,
    clothes: (
      <>
        <path d={v.band(159, 215)} fill={p.cloth} />
        <BothSides pen={pen} points={[[-0.97, 88], [-0.8, 88], [-0.78, 165], [-0.97, 165]]} fill={p.cloth} />
        <path d={v.patch([[-0.3, 168], [0.3, 168], [0.27, 180], [0, 184], [-0.27, 180]])} fill={p.clothDark} />
        <Fine pen={pen}>
          <Line d={v.line([[-1, 162.5], [1, 162.5]]) + v.line([[-0.26, 170], [0.26, 170]])} colour={p.clothLight} width={1.1} dash="3 2.6" />
        </Fine>
        {buttons.map(([x, y]) => (
          <circle key={x} cx={short(x)} cy={short(y)} r="3" fill={p.brass} />
        ))}
      </>
    ),
    top: (
      <>
        <Steam pen={pen} y={82} />
        <Rim pen={pen} />
      </>
    ),
  }
}

const mochaMockup = (pen: Pen): Outfit => {
  const { v, p } = pen

  return {
    back: <Handle pen={pen} from={122} to={154} out={25} />,
    clothes: (
      <>
        <path d={v.patch([[-0.68, 158], [0.68, 158], [0.8, 215], [-0.8, 215]])} fill={p.cloth} />
        <Line d={v.line([[-1.02, 158], [-0.68, 158]]) + v.line([[0.68, 158], [1.02, 158]])} colour={p.clothDark} width={3} />
        <Fine pen={pen}>
          <Line d={v.line([[-0.64, 161], [0.64, 161]])} colour={p.clothLight} width={1.1} dash="3 2.6" />
        </Fine>
        <path d="M97 176q5 -5 8 0q5 1 2 6q-5 5 -9 1q-5 -3 -1 -7z" fill={p.pink} />
        <circle cx="138" cy="176" r="3.6" fill={p.yellow} />
        <circle cx="144" cy="181" r="1.7" fill={p.yellow} />
        <path d="M120 181q4 -3 6 1q1 5 -4 5q-5 -1 -2 -6z" fill={p.blue} />
      </>
    ),
    top: (
      <>
        <ellipse cx="120" cy="110" rx="63" ry="12.6" fill={p.rim} {...cupEdge(pen)} />
        <path d="M66 111C62 101 74 95 82 98C86 87 103 84 111 91C120 83 138 85 142 95C153 91 168 97 172 106C176 113 168 117 160 117Q120 126 80 117C72 117 68 115 66 111Z" fill={p.foam} {...cupEdge(pen)} />
        <Fine pen={pen}>
          <Line d="M84 106Q92 100 100 105M140 103Q149 99 157 106M112 112Q120 107 129 112" colour={p.foamLine} width={2} />
        </Fine>
      </>
    ),
    hat: (
      <>
        <path d="M94 91Q118 101 146 87L144 94Q118 107 96 98Z" fill={p.clothDark} />
        <path d="M80 85C76 67 104 55 130 58C154 61 166 73 158 83C150 94 116 98 98 95C88 93 82 91 80 85Z" fill={p.cloth} {...edge(p)} />
        <Fine pen={pen}>
          <Line d="M91 79Q103 67 124 66" colour={p.clothLight} width={3} opacity={0.75} />
        </Fine>
        <Line d="M121 58Q121 51 126 49" colour={p.clothDark} width={3.4} />
      </>
    ),
    onCheek: (
      <Fine pen={pen}>
        <path d="M31 1q6 -3 9 1q-1 4 -8 3z" fill={p.cloth} opacity="0.85" />
      </Fine>
    ),
  }
}

const chaiPter = (pen: Pen): Outfit => {
  const { v, p } = pen
  const zigzag = [161, 167.5, 174, 180.5].map(y => v.line(Array.from({ length: 23 }, (_, i): Point => [-1.05 + i * 0.0955, y + (i % 2 === 1 ? 3 : 0)])))
  const ribs = Array.from({ length: 17 }, (_, i) => v.line([[-0.96 + i * 0.12, 149.5], [-0.96 + i * 0.12, 155.5]]))

  return {
    sleeve: p.trousers,
    clothes: (
      <>
        <path d={v.band(151, 215)} fill={p.cloth} />
        <Fine pen={pen}>
          <Line d={zigzag.join('')} colour={p.clothDark} width={1.2} opacity={0.45} />
        </Fine>
        <path d={v.band(149, 156)} fill={p.clothLight} />
        <Fine pen={pen}>
          <Line d={ribs.join('')} colour={p.cloth} width={1.4} opacity={0.7} />
        </Fine>
        <path d={v.patch([[-0.09, 156], [0.09, 156], [0.09, 215], [-0.09, 215]])} fill={p.clothLight} />
        <circle cx="120" cy="172" r="2.5" fill={p.wood} />
        <circle cx="120" cy="182" r="2.5" fill={p.wood} />
      </>
    ),
    top: (
      <>
        <Steam pen={pen} y={69} />
        <Rim pen={pen} />
      </>
    ),
    onFace: (
      <>
        <Lens pen={pen} x={-20} r={13} colour={p.frame} width={2.6} />
        <Lens pen={pen} x={20} r={13} colour={p.frame} width={2.6} />
        <Line d="M-7 -1.5Q0 -5 7 -1.5" colour={p.frame} width={2.6} />
      </>
    ),
  }
}

const teaDd = (pen: Pen): Outfit => {
  const { v, p, ids } = pen
  const pocket: Point[] = [[-0.72, 171], [-0.45, 171], [-0.45, 184], [-0.72, 184], [-0.72, 171]]

  return {
    sleeve: p.coatSleeve,
    clothes: (
      <>
        <path d={v.patch([[-1.06, 134], [-0.8, 141], [-0.05, 163], [-0.035, 215], [-1.06, 215]]) + v.patch([[1.06, 134], [0.8, 141], [0.05, 163], [0.035, 215], [1.06, 215]])} fill={p.coat} />
        <BothSides pen={pen} points={[[-0.8, 141], [-0.05, 163], [-0.27, 168], [-0.4, 162], [-0.52, 164], [-0.76, 154]]} fill={p.cloth} />
        <Fine pen={pen}>
          <Line d={v.line(pocket) + v.line(mirrored(pocket))} colour={p.coatLine} width={1.3} />
        </Fine>
        <circle cx="112" cy="184" r="1.7" fill={p.clothDark} />
      </>
    ),
    top: (
      <>
        <Fine pen={pen}>
          <g>
            {[[112, 60, 4.5], [126, 50, 3.4], [117, 40, 2.6]].map(([cx, cy, r]) => (
              <circle key={cx} class="tw-bubble" cx={cx} cy={cy} r={r} fill={p.clothLight} stroke={p.cloth} stroke-width="1.4" />
            ))}
          </g>
        </Fine>
        <rect x="90" y="69" width="60" height="11" rx="5.5" fill={p.cup} {...cupEdge(pen)} />
        <ellipse cx="120" cy="72.5" rx="28" ry="5" fill={p.rim} {...cupEdge(pen)} />
        <ellipse cx="120" cy="73.3" rx="23" ry="3.3" fill={url(ids.tea)} />
      </>
    ),
    hat: (
      <>
        <path d="M92.5 96Q120 106 147.5 96L149.5 106Q120 117 90 106Z" fill={p.clothDark} />
        {[91, 121].map(x => (
          <g key={x}>
            <rect x={x} y="93" width="28" height="22" rx="10" fill={p.cloth} {...edge(p)} />
            <rect x={x + 4} y="97" width="20" height="14" rx="6.5" fill={p.goggle} />
          </g>
        ))}
        <Fine pen={pen}>
          <Line d="M99 102q3 -3 7 -2.5M129 102q3 -3 7 -2.5" colour={p.white} width={1.8} opacity={0.8} />
        </Fine>
      </>
    ),
  }
}

const teaConcile = (pen: Pen): Outfit => {
  const { v, p } = pen

  return {
    leftShoe: p.ribbon,
    back: (
      <>
        <Handle pen={pen} from={112} to={148} out={29} />
        <g transform="translate(240 0) scale(-1 1)">
          <Handle pen={pen} from={112} to={148} out={29} />
        </g>
      </>
    ),
    clothes: (
      <>
        <path d={v.patch([[-1.06, 157], [0, 157], [0, 168], [-1.06, 168]])} fill={p.clothLight} />
        <path d={v.patch([[1.06, 157], [0, 157], [0, 168], [1.06, 168]])} fill={p.cloth} />
      </>
    ),
    top: (
      <>
        <Fine pen={pen}>
          <g>
            <g class="tw-wisp">
              <Line d="M108 87C100 76 132 70 124 56C120 48 114 46 120 38" colour={p.clothLight} width={5} />
              <Line d="M132 87C140 76 108 70 116 56C120 48 126 46 120 38" colour={p.cloth} width={5} />
            </g>
          </g>
        </Fine>
        <Rim pen={pen} />
      </>
    ),
    front: <Heart p={p} />,
  }
}

const teaCide = (pen: Pen): Outfit => {
  const { v, p, ids } = pen

  return {
    trousers: p.navyLight,
    back: <Handle pen={pen} from={120} to={150} out={24} />,
    clothes: (
      <>
        <path d={v.patch([[-0.7, 156], [0.7, 156], [0.2, 200], [-0.2, 200]])} fill={p.linen} />
        <BothSides pen={pen} points={[[-1.06, 142], [-0.8, 147], [-0.02, 182], [-0.02, 215], [-1.06, 215]]} fill={p.cloth} />
        <BothSides pen={pen} points={[[-0.8, 147], [-0.02, 182], [-0.3, 181], [-0.72, 163]]} fill={p.clothDark} />
      </>
    ),
    front: (
      <g transform="translate(120 172)">
        <path d="M0 0L-13 -7Q-16 0 -13 7ZM0 0L13 -7Q16 0 13 7Z" fill={p.navy} />
        <rect x="-3.5" y="-4" width="7" height="8" rx="2.5" fill={p.navyLight} />
      </g>
    ),
    hat: (
      <g transform="rotate(-6 120 100)">
        <Fine pen={pen}>
          <g>
            <Wisp p={p} x={168} y={88} scale={0.5} isFlipped />
          </g>
        </Fine>
        <ellipse cx="120" cy="103" rx="66" ry="12.5" fill={p.rim} {...cupEdge(pen)} />
        <ellipse cx="120" cy="101" rx="53" ry="9" fill={url(ids.inner)} opacity="0.55" />
        <path d="M89 99L91 79Q120 71 149 79L151 99Q120 111 89 99Z" fill={p.cup} {...cupEdge(pen)} />
        <ellipse cx="120" cy="79" rx="29" ry="5.8" fill={p.rim} {...cupEdge(pen)} />
        <path d="M89 99L90 89Q120 99 150 89L151 99Q120 111 89 99Z" fill={p.cloth} />
        <path d="M146 90l7 -4l-1 7l3 6l-9 -2z" fill={p.clothDark} />
      </g>
    ),
    onFace: (
      <>
        <Lens pen={pen} x={20} r={12.5} colour={p.gold} width={2.8} />
        <Fine pen={pen}>
          <Line d="M31 6Q38 18 30 30" colour={p.gold} width={1.6} dash="1.5 2.6" />
        </Fine>
      </>
    ),
  }
}

const teaCh = (pen: Pen): Outfit => {
  const { v, p, parts } = pen

  return {
    sleeve: p.navyLight,
    trousers: p.navyLight,
    back: <Handle pen={pen} from={114} to={155} out={29} />,
    clothes: (
      <>
        <path d={v.patch([[-0.7, 150], [0.7, 150], [0.3, 200], [-0.3, 200]])} fill={p.linen} />
        <path d="M115.5 167h9l-2 5l3 9l-5.5 7l-5.5 -7l3 -9z" fill={p.cloth} />
        <BothSides pen={pen} points={[[-1.06, 138], [-0.8, 144], [-0.12, 178], [-0.12, 215], [-1.06, 215]]} fill={p.navy} />
        <Line d={[-1, 1].map(side => v.line([[1.03 * side, 138], [0.8 * side, 144], [0.12 * side, 178], [0.12 * side, 212]])).join('')} colour={p.cloth} width={2.4} />
      </>
    ),
    hat: (
      <>
        <ellipse cx="120" cy="102" rx="53" ry="10.5" fill={p.rim} {...cupEdge(pen)} />
        <path d="M73 101C73 88 94 81 120 81C146 81 167 88 167 101C160 111 80 111 73 101Z" fill={p.cup} {...cupEdge(pen)} />
        <path d="M94 74V89Q120 99 146 89V74Z" fill={p.navy} />
        <Line d="M94 88Q120 98 146 88" colour={p.cloth} width={2.4} />
        <path d="M66 73.5L119 89Q120 89.3 121 89L174 73.5V76L121 92Q120 92.3 119 92L66 76Z" fill={p.navy} />
        <path d="M66 72L119 57Q120 56.7 121 57L174 72Q175 73 174 73.5L121 89Q120 89.3 119 89L66 73.5Q65 73 66 72Z" fill={p.navyLight} stroke={p.navyEdge} stroke-width="1.1" stroke-linejoin="round" />
        <circle cx="120" cy="72.5" r="3" fill={p.cloth} />
        <Line d="M120 72.5Q146 73 163 79" colour={p.cloth} width={2.4} />
        <g data-part="loose" {...parts.loose}>
          <Line d="M163 79V92" colour={p.cloth} width={2.4} />
          <path d="M159 91h8l2 15h-12z" fill={p.cloth} {...edge(p)} />
        </g>
      </>
    ),
  }
}

export const OUTFITS: Readonly<Record<CastId, (pen: Pen) => Outfit>> = {
  'commit-chai-n': commitChaiN,
  'mocha-mockup': mochaMockup,
  'chai-pter': chaiPter,
  'tea-dd': teaDd,
  'tea-concile': teaConcile,
  'tea-cide': teaCide,
  'tea-ch': teaCh,
}
