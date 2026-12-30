import type { ComponentChildren, JSX } from 'preact'

import type { Shoe, Tool } from '../../../domain/tea_ware/cast'
import { CENTRE, short } from '../../../domain/tea_ware/vessel'
import type { Vessel } from '../../../domain/tea_ware/vessel'
import type { Parts } from './frame_parts'
import type { Paint } from './paint'

// The pieces the characters are put together from: handles, rims, steam,
// shoes and what they hold.

export type Ids = { cup: string; shade: string; base: string; inner: string; tea: string }
export type Pen = { v: Vessel; p: Paint; ids: Ids; isSmall: boolean; parts: Parts }

export const HEART = 'M0 6.5C-10 -1 -6.5 -10.5 0 -4.5C6.5 -10.5 10 -1 0 6.5Z'

export const url = (id: string): string => `url(#${id})`

// A line with round ends, which is most of the detail.
export const Line = ({ d, colour, width, dash, opacity }: { d: string; colour: string; width: number; dash?: string; opacity?: number }) => (
  <path d={d} fill="none" stroke={colour} stroke-width={width} stroke-linecap="round" stroke-linejoin="round" stroke-dasharray={dash} opacity={opacity} />
)

// The thin darker edge a coloured piece has.
export const edge = (p: Paint) => ({ stroke: p.clothDark, 'stroke-opacity': 0.7, 'stroke-width': 1.1, 'stroke-linejoin': 'round' }) as const
export const cupEdge = ({ p, isSmall }: Pen) => ({ stroke: p.edge, 'stroke-width': isSmall ? 3 : 1.3, 'stroke-linejoin': 'round' }) as const

// Detail that turns to noise at small sizes.
export const Fine = ({ pen, children }: { pen: Pen; children: ComponentChildren }) => (pen.isSmall ? null : <>{children}</>)

const WISP = 'M0 0C-9 -8 8 -15 1 -27C-3 -34 0 -40 7 -43C-6 -45 -14 -35 -8 -24C-3 -15 -13 -9 -5 0C-4 2 -1 2 0 0Z'
export const Wisp = ({ p, x, y, scale, isFlipped = false }: { p: Paint; x: number; y: number; scale: number; isFlipped?: boolean }) => (
  <g class="tw-wisp">
    <path d={WISP} transform={`translate(${x} ${y}) scale(${isFlipped ? -scale : scale} ${scale})`} fill={p.steam} opacity="0.9" />
  </g>
)
export const Steam = ({ pen, y }: { pen: Pen; y: number }) => (
  <Fine pen={pen}>
    <g>
      <Wisp p={pen.p} x={CENTRE - 24} y={y} scale={0.62} />
      <Wisp p={pen.p} x={CENTRE + 4} y={y - 3} scale={1} />
      <Wisp p={pen.p} x={CENTRE + 31} y={y + 1} scale={0.55} isFlipped />
    </g>
  </Fine>
)

export const Rim = ({ pen }: { pen: Pen }) => {
  const { v, p, ids } = pen
  const [y, r, k] = [v.top, v.rim, v.rim * 0.2]

  return (
    <>
      <ellipse cx={CENTRE} cy={y} rx={r} ry={short(k)} fill={p.rim} {...cupEdge(pen)} />
      <ellipse cx={CENTRE} cy={y + 1} rx={short(r * 0.88)} ry={short(k * 0.8)} fill={url(ids.inner)} />
      <ellipse cx={CENTRE} cy={short(y + 2.6)} rx={short(r * 0.83)} ry={short(k * 0.64)} fill={url(ids.tea)} />
      <Fine pen={pen}>
        <ellipse cx={short(CENTRE - r * 0.42)} cy={short(y + 1)} rx={short(r * 0.17)} ry="1.5" fill={p.white} opacity="0.6" />
        <ellipse cx={short(CENTRE + r * 0.4)} cy={short(y + 4)} rx={short(r * 0.2)} ry="2" fill={p.white} opacity="0.6" />
      </Fine>
    </>
  )
}

// A handle on the right, from one height on the cup to a lower one.
export const Handle = ({ pen, from, to, out }: { pen: Pen; from: number; to: number; out: number }) => {
  const { v, p, isSmall } = pen
  const [a, b] = [CENTRE + v.edgeAt(from) - 4, CENTRE + v.edgeAt(to) - 4]
  const d = `M${short(a)} ${from}C${short(a + out * 1.35)} ${from - 5} ${short(b + out * 1.45)} ${to + 6} ${short(b)} ${to}`

  return (
    <>
      <Line d={d} colour={p.edge} width={isSmall ? 17 : 14.8} />
      <Line d={d} colour={p.handle} width={isSmall ? 11.4 : 12.2} />
      <Fine pen={pen}>
        <g transform="translate(-1 -2.4)">
          <Line d={d} colour={p.white} width={3} opacity={0.55} />
        </g>
      </Fine>
    </>
  )
}

// A right shoe: its sole on the floor line, its toe to the right.
const SHOES: Readonly<Record<Shoe, (p: Paint) => JSX.Element>> = {
  boot: p => (
    <>
      <path d="M-9 -22H7V-12C15 -12 19 -8 19 -2H-9Z" fill={p.leather} stroke={p.leather} stroke-width="3" stroke-linejoin="round" />
      <path d="M-10.5 -4H20V-1.5Q20 0 18 0H-8.5Q-10.5 0 -10.5 -2Z" fill={p.shoe} />
      <rect x="-10.5" y="-25" width="19" height="6.5" rx="3.2" fill={p.cloth} />
      <Line d="M1 -15L7 -14M2 -11L9 -10.5" colour={p.paper} width={1.5} />
    </>
  ),
  sneaker: p => (
    <>
      <path d="M-9 -15Q-1 -19 6 -15Q9 -10 15 -9Q20 -7 20 -2H-9Z" fill={p.cloth} stroke={p.cloth} stroke-width="3" stroke-linejoin="round" />
      <path d="M12 -9.5Q20 -8 20 -2H11Q9 -6 12 -9.5Z" fill={p.linen} />
      <rect x="-10.5" y="-4" width="31.5" height="4" rx="2" fill={p.linen} />
      <Line d="M1 -13L6 -15M4 -10.5L9 -12.5" colour={p.paper} width={1.5} />
    </>
  ),
  loafer: p => (
    <>
      <path d="M-9 -12Q-3 -9 4 -12Q9 -9 14 -8Q20 -6 20 -2H-9Z" fill={p.navy} stroke={p.navy} stroke-width="3" stroke-linejoin="round" />
      <path d="M-10 -3H20.5Q21 0 18 0H-8Q-10 0 -10 -3Z" fill={p.shoe} />
      <path d="M3 -12L10 -9.5L8 -5.5L1 -7.5Z" fill={p.cloth} />
    </>
  ),
  slipper: p => (
    <>
      <path d="M-10 -9Q-4 -13 5 -13C15 -13 21 -7 20 -2H-10Z" fill={p.cloth} stroke={p.cloth} stroke-width="3" stroke-linejoin="round" />
      <path d="M-11 -3H20.5Q21 0 17 0H-8Q-11 0 -11 -3Z" fill={p.clothLight} />
      <circle cx="10" cy="-12" r="4.2" fill={p.clothLight} />
      <ellipse cx="-4" cy="-11" rx="7.5" ry="3.2" fill={p.clothLight} />
    </>
  ),
  dress: p => (
    <>
      <path d="M-9 -12H5Q8 -8 15 -7.5Q20 -6 20 -1H-9Z" fill={p.shoe} stroke={p.shoe} stroke-width="3" stroke-linejoin="round" />
      <path d="M-9 -17H6L8 -8Q3 -5 -1 -6L-9 -7Z" fill={p.linen} />
      <path d="M-10 -2.5H20.5Q20 0 18 0H-10Z" fill={p.shoe} />
      <circle cx="3" cy="-13" r="1" fill={p.shoe} />
      <circle cx="4" cy="-9.5" r="1" fill={p.shoe} />
    </>
  ),
  clog: p => (
    <>
      <path d="M-9 -10Q-2 -15 6 -14C16 -13 20 -7 20 -3H-9Z" fill={p.cloth} stroke={p.cloth} stroke-width="3" stroke-linejoin="round" />
      <path d="M-10 -4.5H20.5V-1.5Q20 0 18 0H12L9 -1.5H1L-1 0H-8Q-10 0 -10 -2Z" fill={p.wood} />
      <circle cx="-4" cy="-8" r="1.3" fill={p.wood} />
    </>
  ),
}
export const ShoeOf = ({ kind, p }: { kind: Shoe; p: Paint }) => SHOES[kind](p)

const starPath = (r: number): string =>
  `M${Array.from({ length: 10 }, (_, i) => {
    const [a, reach] = [-Math.PI / 2 + (i * Math.PI) / 5, i % 2 === 1 ? r * 0.48 : r]

    return `${short(Math.cos(a) * reach)} ${short(Math.sin(a) * reach)}`
  }).join('L')}Z`

// What they hold, with the hand at 0,0 and up as -y.
const TOOLS: Readonly<Record<Exclude<Tool, 'ribbon'>, (pen: Pen) => JSX.Element>> = {
  chain: ({ p, parts }) => (
    <g data-part="loose" {...parts.loose}>
      {[[9, 4, 6], [18, 1.8, 5.5], [27, 4, 6]].map(([cy, rx, ry]) => (
        <ellipse key={cy} cx="0" cy={cy} rx={rx} ry={ry} fill="none" stroke={p.cloth} stroke-width="2.8" />
      ))}
      <path d="M-8 32L8 32L13 37V55Q13 59 9 59H-9Q-13 59 -13 55V37Z" fill={p.cloth} {...edge(p)} />
      <Line d="M-4 40V52M-4 48Q5 48 5 42" colour={p.paper} width={2.2} />
      {[[-4, 39.5], [-4, 53], [5, 41]].map(([cx, cy]) => (
        <circle key={`${cx} ${cy}`} cx={cx} cy={cy} r="2.7" fill={p.paper} />
      ))}
    </g>
  ),
  pencil: ({ p }) => (
    <>
      <path d="M-5 -36H5V16H-5Z" fill={p.cloth} {...edge(p)} />
      <Line d="M0 -36V16" colour={p.clothLight} width={2} />
      <rect x="-5" y="16" width="10" height="4" fill={p.metal} stroke={p.metalEdge} stroke-width="0.9" />
      <path d="M-5 20H5V24Q5 28 0 28Q-5 28 -5 24Z" fill={p.pink} />
      <path d="M-5 -36L0 -50L5 -36Z" fill={p.paper} stroke={p.edge} stroke-width="1.1" stroke-linejoin="round" />
      <path d="M-1.8 -45L0 -50L1.8 -45Z" fill={p.shoe} />
    </>
  ),
  book: ({ p }) => (
    <g transform="translate(-2 -12)">
      <path d="M-24 -13Q-12 -17 0 -11Q12 -17 24 -13V12Q12 8 0 14Q-12 8 -24 12Z" fill={p.clothDark} {...edge(p)} />
      <path d="M-21.5 -14.5Q-11 -19 0 -12.5V10.5Q-11 5 -21.5 9ZM21.5 -14.5Q11 -19 0 -12.5V10.5Q11 5 21.5 9Z" fill={p.paper} />
      <Line d="M-17 -10Q-10 -12.5 -4 -9M-17 -4.5Q-10 -7 -4 -3.5M-17 1Q-10 -1.5 -4 2M17 -10Q10 -12.5 4 -9M17 -4.5Q10 -7 4 -3.5" colour={p.words} width={1.6} />
      <path d="M10 6h5v15l-2.5 -3l-2.5 3z" fill={p.cloth} />
    </g>
  ),
  pen: ({ p }) => (
    <g transform="rotate(24)">
      <path d="M-2.6 -26Q0 -30 2.6 -26V5H-2.6Z" fill={p.clothDark} {...edge(p)} />
      <path d="M-2.6 -14H2.6V-10H-2.6Z" fill={p.cloth} />
      <path d="M-2.6 5H2.6L0 13Z" fill={p.metal} stroke={p.metalEdge} stroke-width="0.9" />
    </g>
  ),
  tube: ({ p }) => (
    <g transform="rotate(-8)">
      <path d="M-7 -40V-2Q-7 6 0 6Q7 6 7 -2V-40Z" fill={p.glass} fill-opacity="0.5" stroke={p.glassEdge} stroke-width="1.4" />
      <path d="M-5.5 -24Q0 -21 5.5 -24V-2Q5.5 4.5 0 4.5Q-5.5 4.5 -5.5 -2Z" fill={p.cloth} />
      <rect x="-9.5" y="-43" width="19" height="5" rx="2.5" fill={p.glass} stroke={p.glassEdge} stroke-width="1.4" />
      <g>
        <circle class="tw-bubble" cx="-2" cy="-15" r="2" fill={p.white} opacity="0.75" />
        <circle class="tw-bubble" cx="2.5" cy="-9" r="1.5" fill={p.white} opacity="0.75" />
        <circle class="tw-bubble" cx="0" cy="-20" r="1.3" fill={p.white} opacity="0.75" />
      </g>
      <Line d="M-4 -35V-8" colour={p.white} width={1.8} opacity={0.8} />
    </g>
  ),
  spoon: ({ p }) => (
    <>
      <Line d="M0 -12V38" colour={p.metalEdge} width={5.6} />
      <Line d="M0 -12V38" colour={p.metal} width={4} />
      <ellipse cx="0" cy="45" rx="7" ry="10" fill={p.metal} stroke={p.metalEdge} stroke-width="0.9" />
      <ellipse cx="-0.5" cy="44" rx="4.2" ry="6.8" fill={p.metalIn} />
      <circle cx="0" cy="-14" r="5" fill={p.cloth} {...edge(p)} />
    </>
  ),
  pointer: ({ p }) => (
    <>
      <Line d="M3 14L-9 -46" colour={p.stick} width={4} />
      <path d={starPath(9)} transform="translate(-10 -52)" fill={p.cloth} {...edge(p)} />
    </>
  ),
}
export const ToolOf = ({ kind, pen }: { kind: Tool | null; pen: Pen }) => (kind === null || kind === 'ribbon' ? null : TOOLS[kind](pen))
