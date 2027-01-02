// Where each box that scrolls was left, by the realm, the page and the box.
export type Scrolls = ReadonlyMap<string, number>

// The newest places kept; the oldest go first.
export const MOST_SCROLLS = 300

export const scrollKey = (realm: string | null, page: string, box: string): string => JSON.stringify([realm, page, box])

// The places with this one added as the newest. A box at its top needs none.
export const withScroll = (all: Scrolls, key: string, top: number): Scrolls => {
  const place = Math.round(top)
  const isKept = Number.isFinite(place) && place > 0
  if (!isKept && !all.has(key)) return all
  const others = [...all].filter(([other]) => other !== key)

  return new Map([...others, ...(isKept ? [[key, place] as const] : [])].slice(-MOST_SCROLLS))
}

export const scrollOf = (all: Scrolls, key: string): number => all.get(key) ?? 0

const distanceOf = (value: number): number => (Number.isFinite(value) ? Math.max(0, value) : 0)

// How far towards the wanted place a box can go with the room it has now, and
// whether that is all the way. What it shows may still be loading.
export const stepTo = (wanted: number, room: number): { top: number; isThere: boolean } => {
  const to = distanceOf(wanted)
  const most = distanceOf(room)

  return { top: Math.min(to, most), isThere: to <= most }
}
