import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

import { describe, expect, it } from 'vitest'

import { t } from '../../l10n/en'
import { clockTime } from './clock'

// A moment built from this computer's own clock, so the test reads the same
// in any time zone: 5 Dec 2026, 09:05:07.
const MORNING = new Date(2026, 11, 5, 9, 5, 7).getTime()
const EVENING = new Date(2026, 11, 5, 21, 50, 58).getTime()

describe("the app's one clock", () => {
  it('tells hours and minutes on a 24-hour clock, two digits each', () => {
    expect(clockTime(MORNING)).toBe('09:05')
    expect(clockTime(EVENING)).toBe('21:50')
  })

  it('adds the seconds only when asked', () => {
    expect(clockTime(MORNING, true)).toBe('09:05:07')
  })

  it('reads a moment written as text the same as one in milliseconds', () => {
    expect(clockTime(new Date(EVENING).toISOString())).toBe('21:50')
  })

  it('is the clock Branches tells the time on, like Notes and the mana card', () => {
    expect(t.branches.observed(EVENING)).toBe('Local observation · 21:50')
    expect(t.branches.space.measured(EVENING)).toBe('Measured 21:50')
    expect(t.designs.savedAt(EVENING)).toBe('Saved 21:50')
    expect(t.branches.logAt(MORNING)).toBe('09:05:07')
    expect(t.branches.checkRanAt(EVENING)).toBe('5 Dec 2026, 21:50')
    expect(t.notebook.history.savedAt(new Date(MORNING).toISOString())).toBe('5 Dec 2026, 09:05:07')
  })
})

// The drift this stops: a screen that asks the browser for the time in the
// computer's own locale gets "9:50:58 AM" while the rest of the app says 09:50.
const RENDERER = join(__dirname, '..', '..')
const sources = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return sources(path)

    return /\.tsx?$/.test(entry.name) && !/\.spec\.tsx?$/.test(entry.name) ? [path] : []
  })

describe('telling the time', () => {
  it('goes through the one clock everywhere in the window', () => {
    const own = sources(RENDERER)
      .filter(path => /toLocaleTimeString\(|toTimeString\(|new Date\([^)]*\)\.toLocaleString\(/.test(readFileSync(path, 'utf8')))
      .map(path => relative(RENDERER, path))

    expect(own).toEqual([])
  })
})
