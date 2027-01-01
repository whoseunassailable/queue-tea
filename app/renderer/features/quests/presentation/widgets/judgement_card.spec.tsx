// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/preact'
import { afterEach, expect, it } from 'vitest'

import { t } from '../../../../l10n/en'
import { activeQuest } from '../../../../test_support'
import type { QuestActions } from '../state_management/flow_keys'
import { JudgementCard } from './judgement_card'

afterEach(cleanup)
const show = (hasOpen?: boolean) =>
  render(<JudgementCard active={activeQuest({ review: { at: '2026-12-30T10:00:00+01:00', checked: null } })} session={{ state: 'none', allowance: null }} actions={{} as QuestActions} kind="compact" {...(hasOpen === undefined ? {} : { hasOpen })} />)
const names = () => screen.getAllByRole('button').map(button => button.textContent)

it('offers the way to the session beside its two answers', () => {
  show()
  expect(names()).toEqual([t.judgement.yes, t.judgement.no, t.actions.openClaude])
})

it('leaves that out where the page has its own', () => {
  show(false)
  expect(names()).toEqual([t.judgement.yes, t.judgement.no])
})
