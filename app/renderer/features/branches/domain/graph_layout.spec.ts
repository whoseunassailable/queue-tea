import { expect, it } from 'vitest'

import { shortLine } from './graph_layout'

it('ends a long message at a word, with a sign that it goes on', () => {
  expect(shortLine('fixed the board')).toBe('fixed the board')
  expect(shortLine('tested lesson picking, workflows and local models', 30)).toBe('tested lesson picking,…')
  expect(shortLine('x'.repeat(40), 30)).toBe(`${'x'.repeat(29)}…`)
})
