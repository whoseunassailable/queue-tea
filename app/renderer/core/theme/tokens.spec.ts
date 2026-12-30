import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

import { describe, expect, it } from 'vitest'

// Reads the window's style sheets as text, the way the lint reads imports:
// a custom property that no sheet defines falls back to nothing, and the
// screen quietly loses its colour or its spacing.
const RENDERER = join(__dirname, '..', '..')

const filesUnder = (folder: string, ending: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return filesUnder(path, ending)

    return entry.name.endsWith(ending) ? [path] : []
  })

const sheets = filesUnder(RENDERER, '.css').map(path => ({ name: relative(RENDERER, path), text: readFileSync(path, 'utf8') }))
const components = [...filesUnder(RENDERER, '.tsx'), ...filesUnder(RENDERER, '.ts')].filter(path => !/\.spec\.tsx?$/.test(path)).map(path => readFileSync(path, 'utf8'))
const tokens = readFileSync(join(__dirname, 'tokens.css'), 'utf8')

const defined = new Set(sheets.flatMap(sheet => [...sheet.text.matchAll(/(--[\w-]+)\s*:/g)].map(match => match[1]!)))
// Set on an element by a component, such as the title strip's height.
const setInline = new Set(components.flatMap(text => [...text.matchAll(/['"](--[\w-]+)['"]\s*:/g)].map(match => match[1]!)))
const uses = sheets.flatMap(sheet => [...sheet.text.matchAll(/var\((--[\w-]+)\s*(?:,\s*([^)]*))?\)/g)].map(match => ({ sheet: sheet.name, name: match[1]!, fallback: match[2]?.trim() ?? null })))

describe('the design tokens', () => {
  it('defines every custom property a style sheet uses', () => {
    const missing = uses.filter(use => !defined.has(use.name) && !setInline.has(use.name)).map(use => `${use.sheet}: ${use.name}`)

    expect([...new Set(missing)]).toEqual([])
  })

  it('defines every custom property a drawing paints with', () => {
    const painted = components.flatMap(text => [...text.matchAll(/var\((--[\w-]+)/g)].map(match => match[1]!))

    expect(painted.filter(name => !defined.has(name) && !setInline.has(name))).toEqual([])
  })

  it('keeps no movement that nothing uses', () => {
    const styles = sheets.map(sheet => sheet.text.replace(/\/\*[\s\S]*?\*\//g, '')).join('\n')
    const named = [...styles.matchAll(/@keyframes\s+([\w-]+)/g)].map(match => match[1]!)
    const played = new Set([...styles.matchAll(/animation(?:-name)?\s*:([^;}]*)/g)].flatMap(match => match[1]!.split(/[\s,]+/)))

    expect(named.length).toBeGreaterThan(0)
    expect(named.filter(name => !played.has(name))).toEqual([])
  })

  it("never hides a token behind a colour of its own, which wouldn't follow the sky", () => {
    const hidden = uses.filter(use => use.fallback !== null && /^#|^rgb/.test(use.fallback)).map(use => `${use.sheet}: var(${use.name}, ${use.fallback})`)

    expect(hidden).toEqual([])
  })

  it('keeps the scroll bar\'s room on every page, so the toolbar never moves between sections', () => {
    const app = sheets.find(sheet => sheet.name.endsWith('app.css'))!.text
    const main = app.match(/^\.rm \.main \{([^}]*)\}/m)?.[1] ?? ''

    expect(main).toMatch(/scrollbar-gutter:\s*stable/)
  })

  it('names the spacing, type, corner, width, layer and status tokens the screens share', () => {
    const names = [...tokens.matchAll(/(--[\w-]+)\s*:/g)].map(match => match[1])

    for (const name of ['--space-1', '--space-2', '--space-3', '--space-4', '--space-6', '--pad-panel', '--pad-sheet', '--text-small', '--text-body', '--text-section', '--radius', '--radius-pill', '--width-sheet', '--width-detail', '--layer-scrim', '--shadow-menu', '--accent', '--danger', '--success']) {
      expect(names).toContain(name)
    }
  })

  it('loads the tokens before the theme and the app’s own styles', () => {
    const main = readFileSync(join(RENDERER, 'main.tsx'), 'utf8')
    const order = ['tokens.css', 'jade_peaks.css', 'app.css'].map(name => main.indexOf(`./core/theme/${name}`))

    expect(order.every(at => at >= 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
  })
})

// Marcellus draws 1 as I and 0 as O, so "2026" reads as "2O26". The title
// token puts a digits-only face from Nunito Sans in front of it; a sheet that
// names Marcellus itself skips that face, and its figures break again.
describe('figures in titles', () => {
  const withoutComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '')
  const faces = [...tokens.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(match => match[1]!).filter(face => /font-family:\s*'QT Figures'/.test(face))

  it('names --font-title wherever a title is drawn, never Marcellus itself', () => {
    const direct = sheets.filter(sheet => !sheet.name.endsWith('tokens.css') && /Marcellus/.test(withoutComments(sheet.text))).map(sheet => sheet.name)
    const inline = filesUnder(RENDERER, '.tsx')
      .filter(path => !path.endsWith('.spec.tsx'))
      .filter(path => /Marcellus/.test(readFileSync(path, 'utf8')))
      .map(path => relative(RENDERER, path))

    expect([...direct, ...inline]).toEqual([])
  })

  it('puts the figures face before Marcellus in the title token', () => {
    const title = tokens.match(/--font-title:\s*([^;]+);/)?.[1] ?? ''

    expect(title.split(',').map(name => name.trim().replace(/'/g, '')).slice(0, 2)).toEqual(['QT Figures', 'Marcellus'])
  })

  it('serves the digits and % from Nunito Sans at every weight the window loads', () => {
    const main = readFileSync(join(RENDERER, 'main.tsx'), 'utf8')
    const weights = [...main.matchAll(/@fontsource\/nunito-sans\/(\d+)\.css/g)].map(match => match[1]!)

    expect(weights.length).toBeGreaterThan(0)
    for (const weight of weights) {
      const face = faces.find(text => new RegExp(`font-weight:\\s*${weight}\\b`).test(text))
      expect(face, `a QT Figures face at ${weight}`).toBeDefined()
      expect(face).toContain(`@fontsource/nunito-sans/files/nunito-sans-latin-${weight}-normal.woff2`)
      expect(face).toMatch(/unicode-range:\s*U\+0025,\s*U\+0030-0039;/)
    }
  })
})
