// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { useEffect, useState } from 'preact/hooks'
import { afterEach, describe, expect, it } from 'vitest'

import { Dialog } from './dialog'
import { Field } from './field'
import { Toasts } from './toasts'
import { useWindowKeys } from './window_keys'

// A page as the app draws one: a sidebar, a heading, the button that opens the
// dialog, the toasts, and the dialog beside them while it's open.
type PageProps = { title?: string | null; hasOpener?: boolean; isElsewhere?: boolean; isLoading?: boolean; check?: (name: string) => string | undefined; onPageKey?: (key: string) => void; onGo?: () => void }

const Page = ({ title = 'Quests', hasOpener = true, isElsewhere = false, isLoading = false, check = () => undefined, onPageKey = () => undefined, onGo }: PageProps) => {
  const [isOpen, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [isTouched, setTouched] = useState(false)
  const error = isTouched ? check(name) : undefined
  // The page's own keys, as Home's and Quests' listen on the window.
  useWindowKeys(event => onPageKey(event.key))

  return (
    <div class="rm">
      <nav class="side">
        <a href="#/home">Home</a>
      </nav>
      <div class="main">
        {title !== null && <h1>{title}</h1>}
        {(hasOpener || !isOpen) && !isElsewhere && (
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
        )}
      </div>
      {onGo === undefined ? (
        <div class="toasts" data-over-dialogs>
          <button type="button">Undo</button>
        </div>
      ) : (
        <Toasts toasts={[{ id: 1, tone: 'success', text: 'Captured.', action: { label: 'Open Tea-cide', run: onGo, isGoing: true } }]} onDismiss={() => undefined} />
      )}
      {isOpen && (
        <Dialog title="Name it" onCancel={() => setOpen(false)} onSubmit={() => (check(name) === undefined ? setOpen(false) : setTouched(true))}>
          {/* Still loading, the dialog's only button can't be pressed yet. */}
          <button type="button" disabled={isLoading}>
            Pick a colour
          </button>
          {!isLoading && <Field label="Name" isRequired value={name} error={error} onInput={setName} />}
          {!isLoading && <button type="submit">Save</button>}
        </Dialog>
      )}
    </div>
  )
}
// A sheet that opens on a button while it reads, and draws its fields once the read is in.
const Reading = () => {
  const [isReading, setReading] = useState(true)
  useEffect(() => {
    const timer = setTimeout(() => setReading(false), 20)

    return () => clearTimeout(timer)
  }, [])

  return (
    <Dialog title="Turn it into quests" onCancel={() => undefined} onSubmit={() => undefined}>
      {isReading ? <button type="button">Use the checklist instead</button> : <Field label="Quest 1 title" value="" onInput={() => undefined} />}
    </Dialog>
  )
}
// A toast's action that goes to another page: the dialog closes first, and
// the new page, with its own heading and without the opener, draws after.
const Going = () => {
  const [title, setTitle] = useState('Quests')

  return <Page title={title} isElsewhere={title !== 'Quests'} onGo={() => setTimeout(() => setTitle('Tea-cide'), 10)} />
}
// A choice disabled while its decision saves, as the taste sheet's were.
const Deciding = ({ save }: { save: () => Promise<void> }) => {
  const [isBusy, setBusy] = useState(false)

  return (
    <Dialog title="Decide" onCancel={() => undefined} onSubmit={() => undefined}>
      <button
        type="button"
        disabled={isBusy}
        onClick={() => {
          setBusy(true)
          void save().then(() => setBusy(false))
        }}
      >
        Fix here
      </button>
      <button type="button">Later</button>
    </Dialog>
  )
}
// A pager in its own group, as the taste sheet's ↑ and ↓ are: Next is
// disabled on the last page, under the focus when it was pressed to get there.
const Paging = () => {
  const [at, setAt] = useState(0)

  return (
    <Dialog title="Findings" onCancel={() => undefined} onSubmit={() => undefined}>
      <span role="group" aria-label="Pages">
        <button type="button" disabled={at === 0} onClick={() => setAt(at - 1)}>
          Previous
        </button>
        <span>{`${at + 1} of 2`}</span>
        <button type="button" disabled={at === 1} onClick={() => setAt(at + 1)}>
          Next
        </button>
      </span>
      <button type="button">Close</button>
    </Dialog>
  )
}
// A list-and-details page: the details' own title comes first in the page,
// before the heading of the page's header.
const WithDetails = ({ hasHeader }: { hasHeader: boolean }) => {
  const [isOpen, setOpen] = useState(true)

  return (
    <div class="rm">
      <div class="main">
        <main class="ld">
          <div class="ld-detail">
            <h1>Mana tracking</h1>
          </div>
          {hasHeader ? (
            <header class="page-h">
              <h1>Quests</h1>
            </header>
          ) : (
            <h1 class="visually-hidden">Home</h1>
          )}
        </main>
      </div>
      {isOpen && (
        <Dialog title="Palette" onCancel={() => setOpen(false)} onSubmit={() => undefined}>
          <button type="button">Go</button>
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

  it('puts focus on the page itself when what opened it has gone and the page has no heading', async () => {
    render(<Page title={null} hasOpener={false} />)
    open()

    fireEvent.keyDown(window, { key: 'Escape' })

    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    const main = document.querySelector('.main')
    expect(document.activeElement).toBe(main)
    expect(main?.getAttribute('tabindex')).toBe('-1')
  })

  it("puts focus on the new page's heading when a toast's action closes it and then changes the page", async () => {
    render(<Going />)
    open()

    fireEvent.click(screen.getByRole('button', { name: 'Open Tea-cide' }))

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Tea-cide' })).toBeTruthy())
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Tea-cide' })))
  })

  it("puts focus on the page header's heading, never a title in the details, when nothing opened it", async () => {
    render(<WithDetails hasHeader />)

    fireEvent.keyDown(window, { key: 'Escape' })

    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Quests' }))
  })

  it("puts focus on the page's own heading, though it isn't drawn, before a title in the details", async () => {
    render(<WithDetails hasHeader={false} />)

    fireEvent.keyDown(window, { key: 'Escape' })

    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Home' }))
  })

  it("puts focus on the new page's heading after a toast's action that goes elsewhere, with no dialog open", async () => {
    render(<Going />)
    const go = screen.getByRole('button', { name: 'Open Tea-cide' })
    go.focus()

    fireEvent.click(go)

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Tea-cide' })).toBeTruthy())
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Tea-cide' })))
  })

  it('gives focus to the control beside one disabled under it in its group, as Previous for Next on the last page', async () => {
    render(<Paging />)
    const next = screen.getByRole('button', { name: 'Next' })
    next.focus()

    fireEvent.click(next)

    await waitFor(() => expect(next.matches(':disabled')).toBe(true))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Previous' })))
  })

  it('keeps focus inside while the focused control is disabled, and gives it back once it is enabled', async () => {
    let finish = () => undefined as void
    render(<Deciding save={() => new Promise<void>(resolve => (finish = resolve))} />)
    const dialog = screen.getByRole('dialog', { name: 'Decide' })
    const fix = screen.getByRole('button', { name: 'Fix here' })
    fix.focus()

    fireEvent.click(fix)

    await waitFor(() => expect(document.activeElement).toBe(dialog))
    expect(fix.matches(':disabled')).toBe(true)
    finish()
    await waitFor(() => expect(document.activeElement).toBe(fix))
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

  it("keeps the page's keys from acting behind it, while its own Esc still closes it", async () => {
    const heard: string[] = []
    render(<Page onPageKey={key => heard.push(key)} />)
    fireEvent.keyDown(window, { key: 'ArrowDown' })
    open()

    fireEvent.keyDown(window, { key: 'ArrowDown' })
    fireEvent.keyDown(window, { key: 'Escape' })

    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    expect(heard).toEqual(['ArrowDown'])
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(heard).toEqual(['ArrowDown', 'Escape'])
  })

  it('takes focus itself when nothing inside it can take it yet, never leaving it on the page', async () => {
    render(<Page isLoading />)
    open()

    const dialog = screen.getByRole('dialog', { name: 'Name it' })
    await waitFor(() => expect(document.activeElement).toBe(dialog))
    expect(dialog.getAttribute('tabindex')).toBe('-1')
  })

  it('moves focus to its first field when the control that held it goes as it draws again', async () => {
    render(<Reading />)
    expect(document.activeElement?.textContent).toBe('Use the checklist instead')

    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Quest 1 title')))
  })

  it("closes when a toast's action takes the window to another page", async () => {
    const went: string[] = []
    render(<Page onGo={() => went.push('tea-cide')} />)
    open()

    fireEvent.click(screen.getByRole('button', { name: 'Open Tea-cide' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    expect(went).toEqual(['tea-cide'])
    expect(document.querySelectorAll('[inert]')).toHaveLength(0)
    expect(document.activeElement).toBe(opener())
  })

  it.each([['⌘', { metaKey: true }], ['Ctrl', { ctrlKey: true }]])('submits with %s and Return, and not with AltGr', async (_name, held) => {
    render(<Page />)
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))

    fireEvent.keyDown(document.activeElement!, { key: 'Enter', ctrlKey: true, altKey: true })
    expect(screen.getByRole('dialog')).toBeTruthy()
    fireEvent.keyDown(document.activeElement!, { key: 'Enter', ...held })

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('on a submit that goes through, gives focus back to what opened it', async () => {
    render(<Page check={() => undefined} />)
    open()

    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    expect(document.activeElement).toBe(opener())
  })
})
