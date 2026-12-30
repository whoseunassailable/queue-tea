import { describe, expect, it } from 'vitest'

import { CENTRE, vessel } from './vessel'

const cup = vessel([[90, 50], [130, 48], [165, 44], [190, 36]], 192, 30)
const pointsOf = (path: string) => [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)] as const)

describe('the vessel every outfit is drawn on', () => {
  it('passes through each ring of its profile, and holds the end rings past them', () => {
    for (const [y, half] of [[90, 50], [130, 48], [165, 44], [190, 36]] as const) expect(cup.widthAt(y)).toBeCloseTo(half, 5)
    expect(cup.widthAt(0)).toBe(50)
    expect(cup.widthAt(500)).toBe(36)
  })

  it('rounds its base off to nothing at the bottom', () => {
    expect(cup.edgeAt(150)).toBe(cup.widthAt(150))
    expect(cup.edgeAt(185)).toBeLessThan(cup.widthAt(185))
    expect(cup.edgeAt(192)).toBe(0)
  })

  it('has the same outline on both sides, from the rim to the bottom', () => {
    const points = pointsOf(cup.outline)
    const left = points.slice(0, points.length / 2)
    const right = points.slice(points.length / 2).reverse()

    expect(left[0]).toEqual([CENTRE - 50, 90])
    left.forEach(([x, y], i) => {
      expect(right[i]![0] - CENTRE).toBeCloseTo(CENTRE - x, 5)
      expect(right[i]![1]).toBe(y)
    })
    expect(cup.outline.endsWith('Z')).toBe(true)
  })

  it('wraps cloth round the front: its edges meet the silhouette and its middle hangs lower', () => {
    const [edge, middle] = [cup.at(1, 160), cup.at(0, 160)]

    expect(edge[0]).toBeCloseTo(CENTRE + cup.widthAt(160), 5)
    expect(edge[1]).toBeCloseTo(160, 5)
    expect(middle[1]).toBeGreaterThan(edge[1])
    // Past the edge there is no more cup to draw on.
    expect(cup.at(1.4, 160)).toEqual(edge)
  })
})
