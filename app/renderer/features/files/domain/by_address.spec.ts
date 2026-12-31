import { expect, it, vi } from 'vitest'

import { byAddress } from './by_address'

const model = (address: string, plain = address) => ({ uri: { toString: vi.fn((isPlain?: boolean) => (isPlain === true ? plain : address)) } })

it('finds a file by its address, written either way', () => {
  const find = byAddress()
  const [a, b] = [model('place://x/a%20b.ts', 'place://x/a b.ts'), model('place://x/c.ts')]
  expect(find([a, b], 'place://x/a%20b.ts')).toBe(a)
  expect(find([a, b], 'place://x/a b.ts')).toBe(a)
  expect(find([a, b], 'place://x/c.ts')).toBe(b)
  expect(find([a, b], 'place://x/node_modules/c.ts')).toBeNull()
})

it('writes each address once, however often it is asked', () => {
  const find = byAddress()
  const a = model('a')
  for (let i = 0; i < 100; i += 1) find([a], `nowhere ${i}`)
  expect(a.uri.toString.mock.calls.length).toBeLessThanOrEqual(2)
})

it('sees a file that came, went or took another one’s place', () => {
  const find = byAddress()
  const [a, b, c] = [model('a'), model('b'), model('a')]
  expect(find([a], 'b')).toBeNull()
  expect(find([a, b], 'b')).toBe(b)
  expect(find([b], 'a')).toBeNull()
  find([a, b], 'a')
  expect(find([c, b], 'a')).toBe(c)
})
