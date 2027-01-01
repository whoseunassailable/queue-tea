import { describe, expect, it } from 'vitest'

import { keyLabel } from './key_label'

describe('a key in the words of the system', () => {
  it('stays as it is on the Mac', () => {
    expect(keyLabel('⇧⌘N', true)).toBe('⇧⌘N')
  })

  it.each([
    ['⌘↩', 'Ctrl+Enter'],
    ['⇧⌘N', 'Ctrl+Shift+N'],
    ['⌥⌘T', 'Ctrl+Alt+T'],
    ['⌘.', 'Ctrl+.'],
    ['⌫', 'Delete'],
    ['↩ run · ⌘↩ start or open · ↑↓ move · esc close', 'Enter run · Ctrl+Enter start or open · ↑↓ move · esc close'],
    ['Arrows nudge 1 px · ⇧ arrows 10 px · ⇧1 fits', 'Arrows nudge 1 px · Shift+arrows 10 px · Shift+1 fits'],
  ])('off the Mac, %s reads %s', (text, said) => {
    expect(keyLabel(text, false)).toBe(said)
  })
})
