import { describe, expect, it } from 'vitest'

import { isInside, partsOf } from './safe_path'

describe('a path from the window', () => {
  it.each([['', []], ['src/a b.ts', ['src', 'a b.ts']], ['.env', ['.env']], ['.github/x.yml', ['.github', 'x.yml']], ['naïve/…/x', ['naïve', '…', 'x']]])('takes %j', (path, parts) => {
    expect(partsOf(path)).toEqual(parts)
  })

  it.each([
    '../x', 'a/../../x', 'a/./b', '/etc/passwd', 'a//b', 'a/', 'C:/x', 'C:x', 'a\\b', '..\\x', '//server/share', 'a\0b', 'file.ts:stream',
    '.git/config', '.GIT/hooks/pre-commit', 'sub/.git/config', 'git~1/config', 'nul', 'CON.txt', 'a/com1', 'name.', 'name ', 7, null, undefined, 'x'.repeat(4_001),
  ])('refuses %j', path => {
    expect(partsOf(path)).toBeNull()
  })
})

describe('staying inside the folder', () => {
  it('knows a neighbour with the same start from what is inside', () => {
    expect(isInside('/code/app', '/code/app/src/a.ts', false)).toBe(true)
    expect(isInside('/code/app', '/code/app', false)).toBe(true)
    expect(isInside('/code/app', '/code/app2/a.ts', false)).toBe(false)
    expect(isInside('/code/app', '/code', false)).toBe(false)
  })

  it('compares as each computer does', () => {
    expect(isInside('D:\\Code\\App', 'd:/code/app/a.ts', true)).toBe(true)
    expect(isInside('/Code/App', '/code/app/a.ts', false)).toBe(false)
  })
})
