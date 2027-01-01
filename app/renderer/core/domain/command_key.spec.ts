import { afterEach, describe, expect, it, vi } from 'vitest'

import { isCommand } from './command_key'

const press = (key: string, over: Partial<KeyboardEvent> = {}) => ({ key, metaKey: false, ctrlKey: false, altKey: false, ...over })

afterEach(() => vi.unstubAllGlobals())

describe('a command key', () => {
  it('is ⌘ or Ctrl', () => {
    expect(isCommand(press('k', { metaKey: true }))).toBe(true)
    expect(isCommand(press('Enter', { ctrlKey: true }))).toBe(true)
    expect(isCommand(press('k'))).toBe(false)
  })

  it('is not AltGr, which types a letter and arrives as Ctrl with Alt', () => {
    expect(isCommand(press('e', { ctrlKey: true, altKey: true }))).toBe(false)
  })

  it('is not Ctrl with a letter on the Mac, where a text field uses it', () => {
    vi.stubGlobal('navigator', { platform: 'MacIntel' })

    expect(isCommand(press('k', { ctrlKey: true }))).toBe(false)
    expect(isCommand(press('k', { metaKey: true }))).toBe(true)
    expect(isCommand(press('Enter', { ctrlKey: true }))).toBe(true)
  })
})
