import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { SAVE_ON_LEAVING_MS } from '../../../core/constants'
import { createLeaving } from './leaving'
import type { LeavingAnswer } from './leaving'

// after: what is still unsaved once the window saved its own files, then every one.
const leavingWith = (after: { own: string[]; every: string[] }, answer: LeavingAnswer = 'stay') => {
  const parts = { saveAll: vi.fn((isEvery: boolean) => leaving.heard(isEvery ? after.every : after.own, true)), ask: vi.fn(async () => answer), tellUnsaved: vi.fn(async () => {}) }
  const leaving = createLeaving(parts)

  return { ...parts, leaving }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('leaving with files that aren’t saved', () => {
  it('lets go at once when everything is saved', async () => {
    const { leaving, saveAll, ask } = leavingWith({ own: [], every: [] })
    leaving.heard(['a.ts'], false)
    leaving.heard([], false)
    expect(leaving.hasUnsaved()).toBe(false)
    expect(await leaving.mayGo()).toBe(true)
    expect(saveAll).not.toHaveBeenCalled()
    expect(ask).not.toHaveBeenCalled()
  })

  it('saves what saves by itself, and asks nothing when that was all', async () => {
    const { leaving, saveAll, ask } = leavingWith({ own: [], every: [] })
    leaving.heard(['a.ts'], false)
    expect(leaving.hasUnsaved()).toBe(true)
    expect(await leaving.mayGo()).toBe(true)
    expect(saveAll.mock.calls).toEqual([[false]])
    expect(ask).not.toHaveBeenCalled()
  })

  it('asks about the rest, and stays when told to', async () => {
    const { leaving, ask, saveAll } = leavingWith({ own: ['b.ts'], every: [] })
    leaving.heard(['a.ts', 'b.ts'], false)
    expect(await leaving.mayGo()).toBe(false)
    expect(ask).toHaveBeenCalledWith(['b.ts'])
    expect(saveAll).toHaveBeenCalledTimes(1)
    expect(leaving.hasUnsaved()).toBe(true)
  })

  it('saves every file when told to, and goes', async () => {
    const { leaving, saveAll, tellUnsaved } = leavingWith({ own: ['b.ts'], every: [] }, 'save')
    leaving.heard(['b.ts'], false)
    expect(await leaving.mayGo()).toBe(true)
    expect(saveAll.mock.calls).toEqual([[false], [true]])
    expect(tellUnsaved).not.toHaveBeenCalled()
  })

  it('stays when a file couldn’t be saved, and says which', async () => {
    const { leaving, tellUnsaved } = leavingWith({ own: ['a.ts', 'b.ts'], every: ['b.ts'] }, 'save')
    leaving.heard(['a.ts', 'b.ts'], false)
    expect(await leaving.mayGo()).toBe(false)
    expect(tellUnsaved).toHaveBeenCalledWith(['b.ts'])
  })

  it('goes without them when told to, and still knows them in case something else stops it', async () => {
    const { leaving, ask } = leavingWith({ own: ['a.ts'], every: ['a.ts'] }, 'drop')
    leaving.heard(['a.ts'], false)
    expect(await leaving.mayGo()).toBe(true)
    expect(leaving.hasUnsaved()).toBe(true)
    expect(ask).toHaveBeenCalledTimes(1)
  })

  it('asks when the window doesn’t answer, instead of waiting for ever', async () => {
    const ask = vi.fn(async () => 'drop' as const)
    const leaving = createLeaving({ saveAll: () => {}, ask, tellUnsaved: async () => {} })
    leaving.heard(['a.ts'], false)
    const may = leaving.mayGo()
    // Another file said meanwhile is no answer.
    leaving.heard(['a.ts', 'b.ts'], false)
    await vi.advanceTimersByTimeAsync(SAVE_ON_LEAVING_MS - 1)
    expect(ask).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(await may).toBe(true)
    expect(ask).toHaveBeenCalledWith(['a.ts', 'b.ts'])
  })
})
