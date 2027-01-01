// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, expect, it, vi } from 'vitest'

import { t } from '../../../../l10n/en'
import { activeQuest } from '../../../../test_support'
import type { QuestFlows } from '../state_management/quest_flows'
import { FinishSheet } from './finish_sheet'

afterEach(cleanup)
const show = (files: { unsaved: () => string[]; save: () => Promise<void> }) =>
  render(<FinishSheet realm="demo" realmPath="/code/demo" quest={activeQuest({ title: 'Parser' })} logPath="docs/log.md" flows={{} as QuestFlows} files={files} onClose={() => {}} />)

it('names the files of the quest that aren’t saved, and saves them when asked', async () => {
  let names = ['src/a.ts']
  const save = vi.fn(async () => { names = [] })
  show({ unsaved: () => names, save })
  expect(screen.getByText(t.finish.unsaved(['src/a.ts']))).toBeTruthy()
  await act(async () => void fireEvent.click(screen.getByRole('button', { name: t.finish.saveThem })))
  expect(save).toHaveBeenCalledTimes(1)
  expect(screen.queryByText(/^Not saved in/)).toBeNull()
})

it('says nothing of it when all is saved', () => {
  show({ unsaved: () => [], save: async () => {} })
  expect(screen.queryByRole('button', { name: t.finish.saveThem })).toBeNull()
})
