// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { Choices } from '../../../../../shared/engine_api'
import { App } from '../../../../app/app'
import { t } from '../../../../l10n/en'
import { fakeEngine } from '../../../../test_support'
import { createWorkspace } from '../../../workspace/state_management/workspace_store'

const CHOICES: Choices = { features: [], lone: [], parents: [], waitFor: [] }

// The New quest sheet, opened from the top bar's button with focus on it.
const open = async () => {
  const { engine } = fakeEngine({ readChoices: async () => ({ ok: true, data: CHOICES }) })
  const workspace = createWorkspace(engine)
  await act(async () => {
    render(<App workspace={workspace} engine={engine} />)
    await workspace.start()
  })
  const button = document.querySelector<HTMLButtonElement>(`.top button[aria-label="${t.actions.newQuest}"]`)!
  button.focus()
  fireEvent.click(button)
  const sheet = await screen.findByRole('dialog')
  await within(sheet).findByRole('checkbox', { name: t.form.alone })

  return { button, sheet }
}

beforeEach(() => {
  window.location.hash = '#/quests'
})
afterEach(cleanup)

describe('the New quest sheet', () => {
  it('submitted empty from its button, puts focus on the Title field, whose error describes it', async () => {
    const { sheet } = await open()
    // As the keyboard does it: Tab to Add to the board, then press it.
    const add = within(sheet).getByRole('button', { name: t.actions.add })
    add.focus()

    fireEvent.click(add)

    const title = within(sheet).getByLabelText(`${t.form.title} *`)
    await waitFor(() => expect(document.activeElement).toBe(title))
    expect(document.getElementById(title.getAttribute('aria-describedby')!)?.textContent).toBe(t.form.titleRequired)
  })

  it('covers the sidebar and toolbar while open, and gives focus back to its button on Escape', async () => {
    const { button } = await open()

    expect(document.querySelector('.main')?.closest('[inert]')).not.toBe(null)
    expect(screen.getByRole('dialog').closest('[inert]')).toBe(null)
    fireEvent.keyDown(window, { key: 'Escape' })

    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    expect(document.activeElement).toBe(button)
    expect(document.querySelectorAll('[inert]')).toHaveLength(0)
  })
})
