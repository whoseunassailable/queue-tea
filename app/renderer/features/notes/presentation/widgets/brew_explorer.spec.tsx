// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { cleanup, render } from '@testing-library/preact'
import { afterEach, describe, expect, it } from 'vitest'

import { BREW_MOODS } from '../../domain/notes_view'
import { BrewExplorer } from './brew_explorer'

afterEach(cleanup)

const drawn = (mood: (typeof BREW_MOODS)[number], size?: number) => render(<BrewExplorer mood={mood} size={size} />).container.querySelector('svg')!

// The stylesheet with its no-preference blocks taken out, and those blocks alone.
const motionSplit = (css: string) => {
  const opener = /@media\s*\(prefers-reduced-motion:\s*no-preference\)\s*\{/g
  let outside = ''
  let inside = ''
  let from = 0
  for (const match of css.matchAll(opener)) {
    const start = match.index
    let depth = 0
    let end = start + match[0].length - 1
    for (; end < css.length; end++) {
      if (css[end] === '{') depth++
      if (css[end] === '}' && --depth === 0) break
    }
    outside += css.slice(from, start)
    inside += css.slice(start, end + 1)
    from = end + 1
  }

  return { outside: outside + css.slice(from), inside }
}

describe('BrewQuest’s explorer', () => {
  it.each(BREW_MOODS)('in %s, keeps the size it was given and says its mood', mood => {
    const svg = drawn(mood, 88)
    expect(svg.getAttribute('width')).toBe('88')
    expect(svg.getAttribute('height')).toBe('88')
    expect(svg.getAttribute('viewBox')).toBe('20 40 200 200')
    expect(svg.getAttribute('data-mood')).toBe(mood)
    expect(svg.getAttribute('aria-hidden')).toBe('true')
  })

  it('is idle unless told otherwise, at the card’s 44 px', () => {
    const svg = render(<BrewExplorer />).container.querySelector('svg')!
    expect(svg.getAttribute('data-mood')).toBe('idle')
    expect(svg.getAttribute('width')).toBe('44')
  })

  it.each(BREW_MOODS)('in %s, clips the explorer at both display sizes', mood => {
    for (const size of [44, 64]) {
      const svg = drawn(mood, size)
      expect(svg.getAttribute('width')).toBe(String(size))
      expect(svg.getAttribute('height')).toBe(String(size))
      expect(svg.getAttribute('overflow')).toBe('hidden')
      expect(svg.querySelector('.nt-explorer-map path')).toBeTruthy()
      expect(svg.querySelector('.nt-explorer-pot path')).toBeTruthy()
    }
  })

  it.each([44, 64])('draws seven distinct still faces at %i px', size => {
    const stills = BREW_MOODS.map(mood => {
      const svg = drawn(mood, size)
      const markup = svg.querySelector('.nt-explorer-face')!.innerHTML
      cleanup()

      return markup
    })
    expect(new Set(stills).size).toBe(BREW_MOODS.length)
  })

  it('moves in every mood only where motion is welcome, and clips to its box', () => {
    const css = readFileSync(resolve(__dirname, '../notes.css'), 'utf8')
    const theme = readFileSync(resolve(__dirname, '../../../../core/theme/jade_peaks.css'), 'utf8')
    expect(theme).toMatch(/\.rm\.calm \*[^{}]*\{[^}]*animation:\s*none\s*!important/)
    const { outside, inside } = motionSplit(css)
    // Outside a no-preference block, no rule for the explorer sets an animation.
    const stillRules = outside.split('}').filter(rule => rule.includes('.nt-explorer'))
    expect(stillRules.length).toBeGreaterThan(0)
    for (const rule of stillRules) expect(rule).not.toMatch(/animation\s*:/)
    for (const mood of BREW_MOODS) expect(inside).toContain(`.nt-explorer[data-mood='${mood}']`)
    expect(outside).toMatch(/\.rm \.nt-explorer \{[^}]*overflow: hidden/)
  })
})
