import { describe, expect, it } from 'vitest'

import { clockTime, dayAndTime, isClaudeOut } from './format'

const NOW = Date.parse('2026-10-27T17:50:00Z')

describe('the day and time of a record', () => {
  // 1 Jan 2027, 00:30 here, as a computer ahead of this one wrote it down.
  const at = new Date(2027, 0, 1, 0, 30).getTime()
  const elsewhere = `${new Date(at + 14 * 3_600_000).toISOString().slice(0, 19)}+14:00`

  it('is this computer’s own, whatever clock it was written by', () => {
    expect(dayAndTime(elsewhere)).toBe('1 Jan 00:30')
    expect(dayAndTime(new Date(at).toISOString())).toBe('1 Jan 00:30')
  })

  it('is the time the rest of the app says', () => {
    expect(dayAndTime(elsewhere)).toContain(clockTime(at))
  })
})

describe("whether Claude's allowance is used up", () => {
  it('is used up at 100% while the reset is still ahead', () => {
    expect(isClaudeOut({ percent: 100, resetsAt: '2026-10-27T19:00:00Z' }, NOW)).toBe(true)
  })

  it('counts a reading over 100% as used up too', () => {
    expect(isClaudeOut({ percent: 104, resetsAt: '2026-10-27T19:00:00Z' }, NOW)).toBe(true)
  })

  it('is used up at 100% when the reset is not known', () => {
    expect(isClaudeOut({ percent: 100, resetsAt: null }, NOW)).toBe(true)
  })

  it('is not used up at 99%', () => {
    expect(isClaudeOut({ percent: 99, resetsAt: '2026-10-27T19:00:00Z' }, NOW)).toBe(false)
  })

  it('is not used up once the reset has passed, or at the moment it comes', () => {
    expect(isClaudeOut({ percent: 100, resetsAt: '2026-10-27T17:00:00Z' }, NOW)).toBe(false)
    expect(isClaudeOut({ percent: 100, resetsAt: '2026-10-27T17:50:00Z' }, NOW)).toBe(false)
  })

  it('is not used up when nothing is known of the allowance', () => {
    expect(isClaudeOut(null, NOW)).toBe(false)
  })
})
