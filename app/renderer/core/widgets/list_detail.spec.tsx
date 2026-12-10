// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { DETAIL_FLOATS_BELOW, DETAIL_IS_PAGE_BELOW } from '../constants/constants'
import { ListDetail, listDetailModeOf, useListDetail } from './list_detail'
import { MenuButton } from './menu_button'
import { Portal } from './portal'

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

// A modal sheet opened from the details and drawn on the app's root, as the
// taste sheet is: focus goes into it, and Close gives it back to its opener.
const SheetBody = ({ onClose }: { onClose: () => void }) => {
  const first = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => first.current?.focus(), [])

  return (
    <div role="dialog" aria-modal="true" aria-label="Review sheet">
      <button type="button" ref={first} onClick={onClose}>
        Close the sheet
      </button>
    </div>
  )
}

const Sheet = () => {
  const [isOpen, setOpen] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)

  return (
    <>
      <button type="button" ref={opener} onClick={() => setOpen(true)}>
        Review
      </button>
      {isOpen && (
        <Portal>
          <SheetBody
            onClose={() => {
              setOpen(false)
              opener.current?.focus()
            }}
          />
        </Portal>
      )}
    </>
  )
}

// A page on the layout: two items to pick, and the picked one's details.
const Page = ({ isInitiallyOpen = false, withTitle = false, withSheet = false }: { isInitiallyOpen?: boolean; withTitle?: boolean; withSheet?: boolean }) => {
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
          {withSheet && <Sheet />}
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

// The quest in hand's details: More holds Pause, which sends the quest back to
// the board, so the details draw again without More.
const PausePage = () => {
  const layout = useListDetail(true)
  const [isPaused, setPaused] = useState(false)

  return (
    <ListDetail
      layout={layout}
      page="demo"
      backLabel="‹ Demo"
      closeLabel="Close the details"
      list={<button type="button">First</button>}
      detail={
        <aside class="detail">
          <h2 tabIndex={-1} class="d-title">
            First
          </h2>
          {!isPaused && <MenuButton look="button" label="More" choices={[{ key: 'pause', label: 'Pause', onPick: () => setPaused(true) }]} />}
        </aside>
      }
    />
  )
}

// The quest in hand in the list, as on Quests: its card has More, whose Pause
// sends the quest back to the board. The card goes, and the quest's row on
// the board comes in its place, at once or only once the move has saved.
type Stage = 'inHand' | 'going' | 'back'
let stageTo: (stage: Stage) => void = () => undefined

const MovePage = ({ going }: { going: Stage }) => {
  const layout = useListDetail()
  const [stage, setStage] = useState<Stage>('inHand')
  stageTo = setStage

  return (
    <div class="main">
      <ListDetail
        layout={layout}
        page="demo"
        backLabel="‹ Demo"
        closeLabel="Close the details"
        header={
          <header class="page-h">
            <h1>Quests</h1>
          </header>
        }
        list={
          <>
            {stage === 'inHand' && (
              <section data-item="mana">
                <button type="button" data-item-title>
                  Mana tracking
                </button>
                <MenuButton look="button" label="More" choices={[{ key: 'pause', label: 'Pause', onPick: () => setStage(going) }]} />
              </section>
            )}
            <ul>
              <li data-item="docs">
                <button type="button" data-item-title>
                  Fix the docs
                </button>
              </li>
              {stage === 'back' && (
                <li data-item="mana">
                  <button type="button">Fold</button>
                  <button type="button" data-item-title>
                    Mana tracking, on the board
                  </button>
                </li>
              )}
            </ul>
          </>
        }
        detail={null}
      />
    </div>
  )
}

// The Plan board: a card moves to another column from its Move to… select,
// so the select it was moved with goes with the old card.
const BoardPage = ({ isBusyAfter = false }: { isBusyAfter?: boolean }) => {
  const layout = useListDetail()
  const [column, setColumn] = useState<'active' | 'ready'>('active')
  const card = (
    <li data-item="gait/mana">
      <button type="button" data-item-title>
        Mana tracking
      </button>
      <select aria-label="Move Mana tracking to" value="" disabled={isBusyAfter && column === 'ready'} onChange={event => setColumn((event.target as HTMLSelectElement).value as 'ready')}>
        <option value="">Move to…</option>
        <option value="ready">Ready</option>
      </select>
    </li>
  )

  return (
    <ListDetail
      layout={layout}
      page="demo"
      backLabel="‹ Demo"
      closeLabel="Close the details"
      list={
        <>
          <ul aria-label="Ready">{column === 'ready' && card}</ul>
          <ul aria-label="Active">{column === 'active' && card}</ul>
        </>
      }
      detail={null}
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

  it('floating, tells the details where the list starts, again on every scroll, and forgets it once they close', () => {
    setWidth(1100)
    render(<Page />)
    let top = 240
    list()!.getBoundingClientRect = () => ({ top }) as DOMRect

    fireEvent.click(screen.getByRole('button', { name: 'Second' }))
    expect(root().style.getPropertyValue('--ld-list-top')).toBe('240px')

    top = -600
    fireEvent.scroll(document.body)
    expect(root().style.getPropertyValue('--ld-list-top')).toBe('-600px')

    fireEvent.click(screen.getByRole('button', { name: 'Close the details' }))
    expect(root().style.getPropertyValue('--ld-list-top')).toBe('')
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

  it('with nothing to detail, draws no details and no way back, and keeps the list, whatever the width', async () => {
    const Bare = () => {
      const layout = useListDetail(true)

      return <ListDetail layout={layout} page="demo" backLabel="‹ Demo" closeLabel="Close the details" list={<p>The list</p>} detail={null} />
    }
    render(<Bare />)
    expect(detail()).toBeNull()

    for (const width of [1000, 800]) {
      await resize(width)
      expect(detail()).toBeNull()
      expect(list()?.textContent).toBe('The list')
      expect(screen.queryByRole('button', { name: 'Back to Demo' })).toBeNull()
    }
  })

  // A press takes focus to the button first, as Chromium's does.
  const pressReview = () => {
    const review = screen.getByRole('button', { name: 'Review' })
    review.focus()
    fireEvent.click(review)
  }

  // The sheet is the details' own: shut, they'd take it with them.
  for (const width of [1000, 800]) {
    it(`keeps the details open on crossing to ${width} px while a sheet opened from them is up, and Close gives focus back to its opener`, async () => {
      render(<Page withSheet />)
      pressReview()
      const sheet = () => screen.queryByRole('dialog', { name: 'Review sheet' })
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close the sheet' }))

      await resize(width)
      expect(detail()).toBeTruthy()
      expect(sheet()).toBeTruthy()
      // Focus stays in the sheet, not on the way back or the page.
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close the sheet' }))

      fireEvent.click(screen.getByRole('button', { name: 'Close the sheet' }))
      expect(sheet()).toBeNull()
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Review' }))
    })
  }

  it('shuts the details on the crossing once the sheet opened from them has closed', async () => {
    render(<Page withSheet isInitiallyOpen />)
    pressReview()
    fireEvent.click(screen.getByRole('button', { name: 'Close the sheet' }))
    await resize(1000)

    expect(detail()).toBeNull()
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

  // A resize that shuts the details, or takes away the control in them that
  // had focus, leaves focus where a close would, never on the page.
  for (const width of [1000, 800]) {
    it(`opened from the keyboard beside the list, gives focus to the picked item when the crossing to ${width} px shuts the details`, async () => {
      render(<Page withTitle />)
      byKeys('First')
      expect(document.activeElement).toBe(title())

      await resize(width)
      expect(detail()).toBeNull()
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'First' }))
    })
  }

  it('opened from the keyboard over the list, keeps focus on the title beside it, and gives it to the picked item when the crossing back shuts them', async () => {
    setWidth(1000)
    render(<Page withTitle />)
    byKeys('Second')

    await resize(1440)
    expect(document.activeElement).toBe(title())

    await resize(1000)
    expect(detail()).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'First' }))
  })

  it('floating, with focus on ✕, gives it to the details\' title when the window widens and ✕ goes', async () => {
    setWidth(1000)
    render(<Page withTitle />)
    byKeys('Second')
    screen.getByRole('button', { name: 'Close the details' }).focus()

    await resize(1440)
    expect(screen.queryByRole('button', { name: 'Close the details' })).toBeNull()
    expect(document.activeElement).toBe(title())
  })

  // A press takes focus to the row first, as Chromium's does; the list then
  // turns inert under the details and would drop it.
  it('floating, opened with the mouse, takes focus from the row the inert list now hides to the details\' title', () => {
    setWidth(1100)
    render(<Page withTitle />)
    screen.getByRole('button', { name: 'Second' }).focus()

    byMouse('Second')
    expect(list()?.hasAttribute('inert')).toBe(true)
    expect(document.activeElement).toBe(title())
  })

  it('when a pick from a menu in the details takes the menu away, as Pause does to More, gives focus to the details\' title, not the page', () => {
    render(<PausePage />)
    fireEvent.click(screen.getByRole('button', { name: 'More' }))
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Pause' }))

    fireEvent.click(screen.getByRole('menuitem', { name: 'Pause' }))

    expect(screen.queryByRole('button', { name: 'More' })).toBeNull()
    expect(document.activeElement).toBe(title())
  })

  it('when a pick in the list takes its card away, as Pause does to the quest in hand on Quests, gives focus to the same quest\'s row, not the page', () => {
    render(<MovePage going="back" />)
    fireEvent.click(screen.getByRole('button', { name: 'More' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pause' }))

    expect(screen.queryByRole('button', { name: 'More' })).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Mana tracking, on the board' }))
  })

  it('while the quest is on its way back, focus waits on the page\'s heading, then moves to its row once it shows', () => {
    render(<MovePage going="going" />)
    fireEvent.click(screen.getByRole('button', { name: 'More' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pause' }))

    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Quests' }))

    act(() => stageTo('back'))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Mana tracking, on the board' }))
  })

  it('a press elsewhere while the quest is on its way back keeps its row from taking focus when it shows', () => {
    render(<MovePage going="going" />)
    fireEvent.click(screen.getByRole('button', { name: 'More' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pause' }))
    fireEvent.pointerDown(document.body)

    act(() => stageTo('back'))
    expect(document.activeElement).not.toBe(screen.getByRole('button', { name: 'Mana tracking, on the board' }))
  })

  it('when a card moves to another column from its Move to…, gives focus to the same Move to… on the card there', () => {
    render(<BoardPage />)
    const move = screen.getByRole('combobox', { name: 'Move Mana tracking to' })
    move.focus()

    fireEvent.change(move, { target: { value: 'ready' } })

    const moved = screen.getByRole('combobox', { name: 'Move Mana tracking to' })
    expect(moved).not.toBe(move)
    expect(moved.closest('ul')?.getAttribute('aria-label')).toBe('Ready')
    expect(document.activeElement).toBe(moved)
  })

  it('when the card in its new column can\'t take focus there (its Move to… is off while the move saves), gives focus to its title', () => {
    render(<BoardPage isBusyAfter />)
    const move = screen.getByRole('combobox', { name: 'Move Mana tracking to' })
    move.focus()

    fireEvent.change(move, { target: { value: 'ready' } })

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Mana tracking' }))
  })
})
