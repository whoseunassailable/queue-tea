// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { ProjectView } from '../../../../shared/engine_api'
import { App } from '../../../app/app'
import { t } from '../../../l10n/en'
import { activeQuest, fakeEngine, projectView, quest } from '../../../test_support'
import { createWorkspace } from '../../workspace/state_management/workspace_store'
import { pickedSelectorOf } from './pages/quests_page'

// Narrower, the details float over the board; closing them gives focus back to
// whatever opened them, the quest in hand's card as much as a row of the board.
const KEY = 'a-000001'
const ACTIVE = activeQuest({ id: 'active', title: 'Active one' })
const VIEW: ProjectView = {
  ...(projectView(KEY, { ready: [{ kind: 'quest', quest: quest({ id: 'first', title: 'First quest' }) }, { kind: 'quest', quest: quest({ id: 'second', title: 'Second quest' }) }], canStart: 2 }) as Extract<ProjectView, { kind: 'readable' }>),
  active: ACTIVE,
  activeQuests: [ACTIVE],
}

const open = async () => {
  const { engine } = fakeEngine({ readProject: async () => ({ ok: true, data: VIEW }) })
  const workspace = createWorkspace(engine)
  await act(async () => {
    render(<App workspace={workspace} engine={engine} />)
    await workspace.start()
  })
}

const closeDetails = async () => {
  const close = await screen.findByRole('button', { name: t.narrow.closeDetail })
  // The way to close sits inside the details it closes.
  expect(close.closest('.ld-detail')).not.toBeNull()
  await act(() => void fireEvent.click(close))
}

beforeEach(() => {
  window.innerWidth = 1100
  window.location.hash = '#/quests'
})
afterEach(() => {
  cleanup()
  window.innerWidth = 1280
})

describe("closing the floating details on Quests", () => {
  it('gives focus back to the quest in hand when its details were open', async () => {
    await open()
    const title = screen.getByRole('button', { name: t.detail.openActive('Active one') })
    await act(() => void fireEvent.click(title))
    await closeDetails()

    await waitFor(() => expect(document.querySelector('.ld-detail')).toBeNull())
    expect(document.activeElement).toBe(title)
  })

  it("gives focus back to the board's picked row", async () => {
    await open()
    await act(() => void fireEvent.click(screen.getByText('Second quest')))
    await closeDetails()

    await waitFor(() => expect(document.querySelector('.ld-detail')).toBeNull())
    expect(document.activeElement).toBe(screen.getByText('Second quest').closest('button'))
  })

  it("finds the quest in hand's card by its id, quotes and all", () => {
    expect(pickedSelectorOf(null)).toBe('.qrow.sel .qrow-open')
    const selector = pickedSelectorOf('a"b\\c')
    document.body.innerHTML = '<section class="active-q" aria-labelledby="active-title-a&quot;b\\c"><button class="title-btn">x</button></section>'

    expect(document.querySelector(selector)?.textContent).toBe('x')
    document.body.innerHTML = ''
  })
})
