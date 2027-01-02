// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { cleanup, render } from '@testing-library/preact'
import { afterEach, describe, expect, it } from 'vitest'

import { CAST, CAST_IDS } from '../domain/tea_ware/cast'
import { stillFrame } from '../domain/tea_ware/mover'
import { FACES } from '../domain/tea_ware/pose'
import type { FaceName } from '../domain/tea_ware/pose'
import { TeaWare } from './widgets/tea_ware/drawing'
import { APP_SKY } from './widgets/tea_ware/paint'

afterEach(cleanup)

const read = (path: string) => readFileSync(join(__dirname, path), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\r/g, '')
const css = read('tea_ware.css')
const theme = read('../../../core/theme/jade_peaks.css')
const MOVING = /@media \(prefers-reduced-motion: no-preference\) \{([\s\S]*?)\n\}/g

describe("the helpers' own styles", () => {
  it('move nothing for anyone who asked for less motion', () => {
    const welcome = [...css.matchAll(MOVING)].map(match => match[1]!).join('\n')
    const always = css.replace(MOVING, '').replace(/@keyframes[^\n]*/g, '')

    for (const moving of ['tw-wisp', 'tw-bubble', 'tw-mark']) expect(welcome).toContain(moving)
    expect(always).toContain('.bot')
    expect(always).not.toMatch(/animation|transition|[{;\s]transform\s*:/)
  })

  it('move nothing in Calm mode, a press on the bench included', () => {
    expect(theme).toMatch(/\.rm\.calm \*[^{}]*\{[^}]*animation:\s*none\s*!important/)
    // Calm mode stops animations by itself; anything else that moves has to leave it out.
    const moves = css.split('\n').filter(rule => /\{[^}]*[{;\s]transform\s*:/.test(rule) && !rule.trim().startsWith('@keyframes'))

    expect(moves.length).toBeGreaterThan(0)
    for (const rule of moves) expect(rule).toContain(':not(.calm)')
  })

  it('style every loose piece that is drawn, and none that is not', () => {
    const drawn = new Set<string>()
    for (const id of CAST_IDS) {
      for (const face of Object.keys(FACES) as FaceName[]) {
        const { container, unmount } = render(<svg><TeaWare id={id} frame={stillFrame(CAST[id], 'idle')} face={face} sky={APP_SKY} name={id} isSmall={false} hasMark /></svg>)
        for (const element of container.querySelectorAll('svg [class]')) drawn.add(element.getAttribute('class')!)
        unmount()
      }
    }

    expect([...new Set([...css.matchAll(/\.(tw-[\w-]+)/g)].map(match => match[1]!))].sort()).toEqual([...drawn].sort())
  })

  it('leave the pointer to the button a helper stands on, and show that button hovered and focused', () => {
    expect(css).toMatch(/\.rm \.bot \{[^}]*pointer-events: none/)
    expect(theme).toMatch(/\.rm \.bench-bot:hover,\s*\.rm \.bench-bot:focus-visible\s*\{[^}]*background:\s*var\(--mb\)/)
    expect(theme).toMatch(/\.rm :focus-visible\s*\{[^}]*outline:\s*2px solid/)
  })
})
