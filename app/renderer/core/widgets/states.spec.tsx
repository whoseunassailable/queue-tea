// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { t } from '../../l10n/en'
import { ActionLine, Empty, Failed, Loading, Notice } from './states'

afterEach(cleanup)

describe('the states a waiting view shows', () => {
  it('loading says what is happening beside a progress circle', () => {
    render(<Loading line="Reading your queue…" />)

    const state = screen.getByRole('status')
    expect(state.textContent).toBe('Reading your queue…')
    expect(state.querySelector('.spinner')).not.toBeNull()
  })

  it('failed says what went wrong and tries again', () => {
    const retry = vi.fn()
    render(<Failed message="Couldn't read the record." onRetry={retry} />)

    expect(screen.getByRole('alert').textContent).toContain("Couldn't read the record.")
    expect(screen.queryByRole('heading')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: t.failed.tryAgain }))
    expect(retry).toHaveBeenCalledOnce()
  })

  it('failed can carry a title and another way to put it right, beside Try again', () => {
    render(
      <Failed title="Couldn't read Notes" message="The folder is missing." onRetry={() => {}}>
        <button type="button">Show in Finder</button>
      </Failed>,
    )

    expect(screen.getByRole('heading', { name: "Couldn't read Notes" })).toBeTruthy()
    const actions = screen.getByRole('button', { name: t.failed.tryAgain }).parentElement!
    expect([...actions.querySelectorAll('button')].map(button => button.textContent)).toEqual([t.failed.tryAgain, 'Show in Finder'])
  })

  it('empty says nothing was found and what to try next', () => {
    render(<Empty title="Nothing on the quest board" line="Add one here." />)

    expect(screen.getByRole('heading', { name: 'Nothing on the quest board' })).toBeTruthy()
    expect(screen.getByText('Add one here.')).toBeTruthy()
  })

  it('empty in the slot form takes the full width, and names the header action in bold', () => {
    render(<Empty isSlot title="Your shelf is empty" line={<ActionLine parts={{ before: 'Add one with ', action: 'Add a book', after: '.' }} />} />)

    const slot = document.querySelector('.state')!
    expect(slot.classList.contains('state-slot')).toBe(true)
    expect(slot.querySelector('.state-art, .state-hint, .state-actions')).toBeNull()
    expect(slot.querySelector('.state-line')!.textContent).toBe('Add one with Add a book.')
    expect(slot.querySelector('.state-line b')!.textContent).toBe('Add a book')
  })

  it('a slot can carry art, a hint and centred actions', () => {
    render(
      <Empty isSlot title="No notes yet" line="Jot one down." art={<svg />} hint="Notes are plain Markdown.">
        <button type="button">New note</button>
      </Empty>,
    )

    const slot = document.querySelector('.state-slot')!
    expect(slot.querySelector('.state-art svg')).not.toBeNull()
    expect(slot.querySelector('.state-art')!.getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByText('Notes are plain Markdown.').classList.contains('state-hint')).toBe(true)
    expect(screen.getByRole('button', { name: 'New note' }).parentElement!.classList.contains('state-actions')).toBe(true)
  })

  it('empty outside a slot keeps its plain form', () => {
    render(<Empty title="Nothing here" line="Add one." art={<svg />} hint="Ignored here." />)

    const state = document.querySelector('.state')!
    expect(state.classList.contains('state-slot')).toBe(false)
    expect(state.querySelector('.state-art, .state-hint')).toBeNull()
  })

  it('failed in the slot form marks its title, and still tries again', () => {
    const retry = vi.fn()
    render(<Failed isSlot title="Couldn't read the branch history" message="Check the folder, then try again." onRetry={retry} />)

    const slot = screen.getByRole('alert')
    expect(slot.classList.contains('state-slot')).toBe(true)
    expect(slot.classList.contains('is-failed')).toBe(true)
    expect(screen.getByRole('heading', { name: "Couldn't read the branch history" }).querySelector('.state-mark')!.getAttribute('aria-hidden')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: t.failed.tryAgain }))
    expect(retry).toHaveBeenCalledOnce()
  })

  it('a notice says which part failed in one row, with a way to try again', () => {
    const retry = vi.fn()
    render(<Notice line="Couldn't check git for this quest." onRetry={retry} />)

    const notice = screen.getByRole('alert')
    expect(notice.classList.contains('state-notice')).toBe(true)
    expect(notice.textContent).toBe(`!Couldn't check git for this quest.${t.failed.tryAgain}`)
    fireEvent.click(screen.getByRole('button', { name: t.failed.tryAgain }))
    expect(retry).toHaveBeenCalledOnce()
  })
})
