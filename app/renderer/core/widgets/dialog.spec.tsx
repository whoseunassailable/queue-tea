// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { useState } from 'preact/hooks'
import { afterEach, describe, expect, it } from 'vitest'

import { Dialog } from './dialog'
import { Field } from './field'

// A page as the app draws one: a sidebar, a heading, the button that opens the
// dialog, the toasts, and the dialog beside them while it's open.
const Page = ({ hasOpener = true, check = () => undefined }: { hasOpener?: boolean; check?: (name: string) => string | undefined }) => {
  const [isOpen, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [isTouched, setTouched] = useState(false)
  const error = isTouched ? check(name) : undefined

  return (
    <div class="rm">
      <nav class="side">
        <a href="#/home">Home</a>
      </nav>
      <div class="main">
        <h1>Quests</h1>
        {(hasOpener || !isOpen) && (
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
        )}
      </div>
      <div class="toasts" data-over-dialogs>
        <button type="button">Undo</button>
      </div>
      {isOpen && (
        <Dialog title="Name it" onCancel={() => setOpen(false)} onSubmit={() => (check(name) === undefined ? setOpen(false) : setTouched(true))}>
          <button type="button">Pick a colour</button>
          <Field label="Name" isRequired value={name} error={error} onInput={setName} />
          <button type="submit">Save</button>
        </Dialog>
      )}
    </div>
  )
}
const opener = () => screen.getByRole('button', { name: 'Open' })
const open = () => {
  opener().focus()
  fireEvent.click(opener())
}

afterEach(cleanup)

describe('a dialog', () => {
  it('makes the page behind it inert while it is open, but not the toasts over it', () => {
    render(<Page />)
    open()

    expect(document.querySelector('.side')?.hasAttribute('inert')).toBe(true)
    expect(document.querySelector('.main')?.hasAttribute('inert')).toBe(true)
    expect(document.querySelector('.toasts')?.hasAttribute('inert')).toBe(false)
    expect(screen.getByRole('dialog').closest('[inert]')).toBe(null)
  })

  it('gives focus back to what opened it on Escape, and the page is live again', async () => {
    render(<Page />)
    open()
    expect(document.activeElement?.textContent).toBe('Pick a colour')

    fireEvent.keyDown(window, { key: 'Escape' })

    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    expect(document.activeElement).toBe(opener())
    expect(document.querySelectorAll('[inert]')).toHaveLength(0)
  })

  it('puts focus on the page heading when what opened it has gone', async () => {
    render(<Page hasOpener={false} />)
    open()

    fireEvent.keyDown(window, { key: 'Escape' })

    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Quests' }))
  })

  it('on a submit its checks stop, focuses the first field in error, so its message is read', async () => {
    render(<Page check={name => (name === '' ? 'Name is required.' : undefined)} />)
    open()
    const save = screen.getByRole('button', { name: 'Save' })
    save.focus()

    fireEvent.click(save)

    const name = screen.getByLabelText('Name *')
    await waitFor(() => expect(document.activeElement).toBe(name))
    expect(name.getAttribute('aria-describedby')).toBe(screen.getByText('Name is required.').id)
  })

  it('on a submit that goes through, gives focus back to what opened it', async () => {
    render(<Page check={() => undefined} />)
    open()

    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    expect(document.activeElement).toBe(opener())
  })
})
