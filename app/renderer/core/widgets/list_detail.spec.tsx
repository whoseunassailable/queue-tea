// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { DETAIL_FLOATS_BELOW, DETAIL_IS_PAGE_BELOW } from '../constants/constants'
import { ListDetail, listDetailModeOf, useListDetail } from './list_detail'

afterEach(cleanup)

const setWidth = (width: number) => {
  window.innerWidth = width
}

const resize = (width: number) =>
  act(() => {
    setWidth(width)
    window.dispatchEvent(new Event('resize'))
  })

beforeEach(() => setWidth(1440))

// A page on the layout: two items to pick, and the picked one's details.
const Page = ({ isInitiallyOpen = false, withTitle = false }: { isInitiallyOpen?: boolean; withTitle?: boolean }) => {
  const layout = useListDetail(isInitiallyOpen)

  return (
    <ListDetail
      layout={layout}
      page="demo"
      listClass="demo-list"
      detailClass="demo-detail"
      backLabel="‹ Demo"
      closeLabel="Close the details"
      pickedSelector=".picked"
      header={<h1>Demo</h1>}
      list={
        <>
          <button type="button" class="picked" onClick={() => layout.open()}>
            First
          </button>
          <button type="button" onClick={() => layout.open()}>
            Second
          </button>
        </>
      }
      detail={
        <aside class="detail">
          {withTitle && (
            <h2 tabIndex={-1} class="d-title">
              First
            </h2>
          )}
          Details of First
          {withTitle && (
            <>
              <select aria-label="Difficulty">
                <option>Medium</option>
              </select>
              <input type="checkbox" aria-label="Done" />
              <textarea aria-label="Description" />
            </>
          )}
        </aside>
      }
    />
  )
}

const root = () => document.querySelector('main')!
const list = () => document.querySelector('.ld-list')
const detail = () => document.querySelector('.ld-detail')

describe('the list-and-details layout', () => {
  it('sits beside the list, floats over it, then takes the page, at the widths in the constants', () => {
    expect(listDetailModeOf(1440)).toBe('side')
    expect(listDetailModeOf(DETAIL_FLOATS_BELOW)).toBe('side')
    expect(listDetailModeOf(DETAIL_FLOATS_BELOW - 1)).toBe('floating')
    expect(listDetailModeOf(DETAIL_IS_PAGE_BELOW)).toBe('floating')
    expect(listDetailModeOf(DETAIL_IS_PAGE_BELOW - 1)).toBe('paged')
  })

  it('wide, shows the header, the list and the details side by side, with nothing to close', () => {
    render(<Page />)

    expect(root().className).toBe('ld demo')
    expect(root().firstElementChild?.tagName).toBe('H1')
    expect(list()?.classList.contains('demo-list')).toBe(true)
    expect(detail()?.classList.contains('demo-detail')).toBe(true)
    expect(detail()?.textContent).toBe('Details of First')
    expect(screen.queryByRole('button', { name: 'Close the details' })).toBeNull()
  })

  it('narrower, opens the details over the list when an item is picked, and ✕ closes them', () => {
    setWidth(1100)
    render(<Page />)

    expect(root().className).toBe('ld demo floating')
    expect(detail()).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Second' }))
    expect(detail()).toBeTruthy()
    expect(list()).toBeTruthy()
    // ✕ sits inside the details, ahead of what they show.
    expect(detail()?.firstElementChild).toBe(screen.getByRole('button', { name: 'Close the details' }))

    fireEvent.click(screen.getByRole('button', { name: 'Close the details' }))
    expect(detail()).toBeNull()
  })

  it('after ✕, gives focus back to the picked item in the list', () => {
    setWidth(1100)
    render(<Page />)

    fireEvent.click(screen.getByRole('button', { name: 'Second' }))
    fireEvent.click(screen.getByRole('button', { name: 'Close the details' }))

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'First' }))
  })

  it('narrowest, makes the details a page of their own, focuses the way back, and Back brings the list', () => {
    setWidth(800)
    render(<Page />)

    expect(root().className).toBe('ld demo floating paged')
    fireEvent.click(screen.getByRole('button', { name: 'First' }))

    expect(list()).toBeNull()
    expect(detail()).toBeTruthy()
    // A chip inside the details, named for where it goes.
    const back = screen.getByRole('button', { name: 'Back to Demo' })
    expect(back.classList.contains('chip-btn')).toBe(true)
    expect(back.textContent).toBe('‹ Demo')
    expect(detail()?.firstElementChild).toBe(back)
    expect(document.activeElement).toBe(back)

    fireEvent.click(back)
    expect(detail()).toBeNull()
    expect(list()).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'First' }))
  })

  it('shuts the details when the window crosses from beside the list to over it', async () => {
    render(<Page isInitiallyOpen />)
    await resize(1000)

    expect(detail()).toBeNull()
    expect(document.activeElement).toBe(document.body)
  })

  it('can open already open, for a page reached with an item picked', () => {
    setWidth(1000)
    render(<Page isInitiallyOpen />)

    expect(detail()).toBeTruthy()
  })

  // A click with no pointer is Enter or Space on the item; a mouse's has detail 1.
  const byKeys = (name: string) => fireEvent.click(screen.getByRole('button', { name }), { detail: 0 })
  const byMouse = (name: string) => fireEvent.click(screen.getByRole('button', { name }), { detail: 1 })
  const title = () => document.querySelector('.d-title')

  it('wide, opened from the keyboard, takes focus to the details\' title, and Esc gives it back to the picked item', () => {
    render(<Page withTitle />)

    byKeys('First')
    expect(document.activeElement).toBe(title())

    fireEvent.keyDown(title()!, { key: 'Escape' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'First' }))
  })

  it('wide, Esc on a select or a box in the details gives focus back to the picked item', () => {
    render(<Page withTitle />)
    byKeys('First')

    for (const name of ['Difficulty', 'Done']) {
      const control = screen.getByRole(name === 'Done' ? 'checkbox' : 'combobox', { name })
      control.focus()
      fireEvent.keyDown(control, { key: 'Escape' })
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'First' }))
    }
  })

  it('wide, the page\'s own Esc never hears an Esc that leaves the details, so a select and a box do the same thing', () => {
    render(<Page withTitle />)
    byKeys('First')
    const heard: string[] = []
    const onKey = (event: KeyboardEvent) => heard.push(event.key)
    window.addEventListener('keydown', onKey)

    for (const control of [screen.getByRole('combobox', { name: 'Difficulty' }), screen.getByRole('checkbox', { name: 'Done' })]) {
      control.focus()
      fireEvent.keyDown(control, { key: 'Escape' })
    }
    window.removeEventListener('keydown', onKey)

    expect(heard).toEqual([])
    expect(detail()).not.toBeNull()
  })

  it('floating, the page still hears the Esc that closes the details, for what else its own Esc does', () => {
    setWidth(1100)
    render(<Page withTitle />)
    byKeys('Second')
    const heard: string[] = []
    const onKey = (event: KeyboardEvent) => heard.push(event.key)
    window.addEventListener('keydown', onKey)

    const box = screen.getByRole('checkbox', { name: 'Done' })
    box.focus()
    fireEvent.keyDown(box, { key: 'Escape' })
    window.removeEventListener('keydown', onKey)

    expect(heard).toEqual(['Escape'])
    expect(detail()).toBeNull()
  })

  it('Esc in a text field takes focus to the details\' title, and a second Esc leaves them', () => {
    setWidth(1100)
    render(<Page withTitle />)
    byKeys('Second')
    const field = screen.getByRole('textbox', { name: 'Description' })
    field.focus()

    fireEvent.keyDown(field, { key: 'Escape' })
    expect(document.activeElement).toBe(title())
    expect(detail()).not.toBeNull()

    fireEvent.keyDown(title()!, { key: 'Escape' })
    expect(detail()).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'First' }))
  })

  it('floating, Esc on a select in the details closes them', () => {
    setWidth(1100)
    render(<Page withTitle />)
    byKeys('Second')
    const select = screen.getByRole('combobox', { name: 'Difficulty' })
    select.focus()

    fireEvent.keyDown(select, { key: 'Escape' })
    expect(detail()).toBeNull()
  })

  it('wide, opened with the mouse, leaves focus where the press put it', () => {
    render(<Page withTitle />)

    byMouse('First')
    expect(document.activeElement).not.toBe(title())
  })

  it('floating, opened from the keyboard, takes focus to the title and leaves the covered list inert until they close', () => {
    setWidth(1100)
    render(<Page withTitle />)

    byKeys('Second')
    expect(document.activeElement).toBe(title())
    expect(list()?.hasAttribute('inert')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Close the details' }))
    expect(list()?.hasAttribute('inert')).toBe(false)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'First' }))
  })

  it('floating, a press on the list behind the details closes them', () => {
    setWidth(1100)
    render(<Page withTitle />)
    byMouse('Second')

    fireEvent.click(root())
    expect(detail()).toBeNull()
  })

  it('opened by a call that says it was the keyboard\'s, as Enter with no row focused does, takes focus to the title, focusable or not', () => {
    const Opener = () => {
      const layout = useListDetail()

      return (
        <ListDetail
          layout={layout}
          page="demo"
          backLabel="‹ Demo"
          closeLabel="Close the details"
          list={
            <button type="button" onClick={() => layout.open(true)}>
              Open
            </button>
          }
          // A pane whose title has no tabIndex of its own is given one.
          detail={<h2 class="d-title">Title</h2>}
        />
      )
    }
    render(<Opener />)

    byMouse('Open')
    expect(document.activeElement).toBe(title())
  })
})
