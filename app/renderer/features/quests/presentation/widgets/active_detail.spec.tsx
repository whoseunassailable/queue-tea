// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/preact'
import { afterEach, expect, it } from 'vitest'

import { t } from '../../../../l10n/en'
import { activeQuest, fakeEngine } from '../../../../test_support'
import type { QuestEdits } from '../state_management/quest_edits'
import { ActiveDetail } from './active_detail'

afterEach(cleanup)
const show = async (hasTitle?: boolean) => {
  await act(async () => {
    render(<ActiveDetail engine={fakeEngine().engine} realm="demo" active={activeQuest({ title: 'Parser' })} isSaved={false} edits={{} as QuestEdits} {...(hasTitle === undefined ? {} : { hasTitle })} />)
  })
}

it('says which quest it is about', async () => {
  await show()
  expect(screen.getByRole('heading', { name: 'Parser' })).toBeTruthy()
  expect(screen.getByText(t.quest.active)).toBeTruthy()
})

it('doesn’t say it again under a card that did', async () => {
  await show(false)
  expect(screen.queryByText('Parser')).toBeNull()
  expect(screen.queryByText(t.quest.active)).toBeNull()
  expect(screen.getByRole('heading', { name: t.helpers.label })).toBeTruthy()
})
