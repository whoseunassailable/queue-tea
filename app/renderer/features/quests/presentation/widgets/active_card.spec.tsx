// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/preact'
import { afterEach, expect, it } from 'vitest'

import { activeQuest } from '../../../../test_support'
import type { QuestActions } from '../state_management/flow_keys'
import { ActiveCard } from './active_card'

afterEach(cleanup)

// Claude's own count of files differs from git's, which Changes shows.
it('counts no changed files', () => {
  render(<ActiveCard active={activeQuest({ improvingMessages: 1, filesChanged: 2 })} session={{ state: 'none', allowance: null }} actions={{} as QuestActions} kind="full" />)
  expect(screen.getByText('1 improving message')).toBeTruthy()
  expect(screen.queryByText(/files? changed/)).toBeNull()
})

it('says when it is due', () => {
  render(<ActiveCard active={activeQuest({ due: '2001-02-03' })} session={{ state: 'none', allowance: null }} actions={{} as QuestActions} kind="full" />)
  expect(screen.getByText('Overdue since 3 Feb 2001')).toBeTruthy()
})
