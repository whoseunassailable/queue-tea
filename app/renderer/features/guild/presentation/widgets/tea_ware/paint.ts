// The helpers' colours. Fixed ones are written out, since the logo files load
// as images and can't read the page's; the few that follow the sky are named in
// tea_ware.css, and a logo has its own in their place.

export type Sky = { cup: string; rim: string; edge: string; floor: string; steam: string; accent: string }

export const APP_SKY: Sky = { cup: 'var(--tw-cup)', rim: 'var(--tw-rim)', edge: 'var(--tw-edge)', floor: 'var(--tw-floor)', steam: 'var(--tw-steam)', accent: 'var(--m)' }

// One logo serves day chips, night chips and both of GitHub's themes, so its
// edge is dark enough to hold a cream cup on white.
export const LOGO_SKY: Sky = { cup: '#FAEEDB', rim: '#FFF9EF', edge: '#94683A', floor: 'none', steam: 'none', accent: '#94683A' }

export const FIXED = {
  ink: '#2B1D18',
  shoe: '#3A2A2A',
  cheek: '#F6A09A',
  tongue: '#F27C7C',
  white: '#FFFFFF',
  linen: '#FFFDF8',
  paper: '#FFF6E3',
  words: '#CBB48F',
  handle: '#F6E4C8',
  shade: '#C08A55',
  leather: '#8F5A36',
  brass: '#F0C35A',
  metal: '#C6CCD6',
  metalEdge: '#8C94A3',
  metalIn: '#A3ABB9',
  wood: '#C58F57',
  stick: '#B9804C',
  navy: '#3C4468',
  navyLight: '#4E5885',
  navyEdge: '#2C3252',
  pink: '#F19AA0',
  yellow: '#F6CC5C',
  yellowEdge: '#B5812A',
  blue: '#8FC3EA',
  drop: '#8FD3FF',
  dropEdge: '#3F8FC4',
  foam: '#FFF8EA',
  foamLine: '#E9D2AB',
  coat: '#DFD8F7',
  coatSleeve: '#D6CEF2',
  coatLine: '#A196D0',
  heart: '#E9607F',
  ribbon: '#F2B8C2',
  frame: '#7A4B22',
  gold: '#D9A441',
  glass: '#DDF0FF',
  glassEdge: '#B9D3E8',
  goggle: '#BFE8FF',
} as const

export type Paint = Sky & typeof FIXED & { cloth: string; clothDark: string; clothLight: string; trousers: string }

const partsOf = (hex: string): number[] => [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16))

// `share` of the first colour and the rest of the second, as #RRGGBB.
export const blend = (a: string, b: string, share: number): string => {
  const [from, to] = [partsOf(a), partsOf(b)]

  return `#${from.map((part, i) => Math.round(part * share + to[i]! * (1 - share)).toString(16).padStart(2, '0')).join('')}`.toUpperCase()
}

export const paintOf = (cloth: string, sky: Sky): Paint => ({
  ...sky,
  ...FIXED,
  cloth,
  clothDark: blend(cloth, FIXED.ink, 0.68),
  clothLight: blend(cloth, '#FFF6E6', 0.42),
  trousers: blend(cloth, FIXED.ink, 0.9),
})
