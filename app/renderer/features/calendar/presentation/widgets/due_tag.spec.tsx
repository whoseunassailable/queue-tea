// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/preact'
import { afterEach, expect, it } from 'vitest'

import { DueTag } from './due_tag'

const TODAY = '2027-01-01'
const shown = (due: string | null) => {
  const { container } = render(<DueTag due={due} today={TODAY} />)
  const tag = container.querySelector('.due-tag')

  return tag === null ? null : [tag.textContent, tag.className]
}

afterEach(cleanup)

it('says when a quest is due, and louder the nearer it is', () => {
  expect(shown('2026-12-31')).toEqual(['Overdue since 31 Dec', 'due-tag overdue'])
  expect(shown('2027-01-01')).toEqual(['Due today', 'due-tag soon'])
  expect(shown('2027-01-02')).toEqual(['Due tomorrow', 'due-tag soon'])
  expect(shown('2027-01-04')).toEqual(['Due Mon 4 Jan', 'due-tag soon'])
  expect(shown('2027-01-05')).toEqual(['Due Tue 5 Jan', 'due-tag'])
  expect(shown('2028-02-01')).toEqual(['Due 1 Feb 2028', 'due-tag'])
})

it('says nothing of a quest without a day', () => expect(shown(null)).toBeNull())
