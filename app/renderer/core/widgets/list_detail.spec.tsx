// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { DETAIL_FLOATS_BELOW, DETAIL_IS_PAGE_BELOW } from '../constants/constants'
import { ListDetail, listDetailModeOf, useListDetail } from './list_detail'
import { MenuButton } from './menu_button'
import { Portal } from './portal'
import { useKeptScrolls } from './use_kept_scrolls'
import type { ScrollStore } from './use_kept_scrolls'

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
const Page = ({ isInitiallyOpen = false, withTitle = false, withSheet = false, search = '', item = 'first' }: { isInitiallyOpen?: boolean; withTitle?: boolean; withSheet?: boolean; search?: string; item?: string }) => {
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
      listScroll={search}
      detailScroll={item}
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
})

// use_kept_scrolls.ts keeps each of these where it was, by the name it has.
describe('what scrolls, by name', () => {
  const draw = (props: Parameters<typeof Page>[0] = {}) => render(<div data-scroll="page"><Page {...props} /></div>)
  const nameOf = (box: Element | null) => box?.getAttribute('data-scroll') ?? null
  const page = () => root().parentElement

  it('wide, the list goes by its search and the details by their item, and the page keeps its own name', () => {
    const { rerender } = draw()
    expect([nameOf(page()), nameOf(list()), nameOf(detail())]).toEqual(['page', 'list:', 'detail:first'])
    rerender(<div data-scroll="page"><Page search="gate" item="second" /></div>)
    expect([nameOf(page()), nameOf(list()), nameOf(detail())]).toEqual(['page', 'list:gate', 'detail:second'])
  })

  it('floating, it is the page that scrolls the list', () => {
    setWidth(DETAIL_FLOATS_BELOW - 1)
    draw({ search: 'gate' })
    expect([nameOf(page()), nameOf(list())]).toEqual(['list:gate', null])
    fireEvent.click(screen.getByText('First'))
    expect([nameOf(page()), nameOf(detail())]).toEqual(['list:gate', 'detail:first'])
  })

  it('as a page, the details take the page’s scroll, and the list has it back after', () => {
    setWidth(DETAIL_IS_PAGE_BELOW - 1)
    const { rerender } = draw()
    expect(nameOf(page())).toBe('list:')
    fireEvent.click(screen.getByText('First'))
    expect([nameOf(page()), nameOf(detail())]).toEqual(['detail:first', null])
    fireEvent.click(screen.getByText('‹ Demo'))
    expect(nameOf(page())).toBe('list:')
    rerender(<div data-scroll="page" />)
    expect(nameOf(document.querySelector('[data-scroll]'))).toBe('page')
  })

  it('goes with the width: the page has the list’s name only while it scrolls the list', async () => {
    draw({ search: 'gate' })
    await resize(DETAIL_FLOATS_BELOW - 1)
    expect([nameOf(page()), nameOf(list())]).toEqual(['list:gate', null])
    await resize(DETAIL_FLOATS_BELOW)
    expect([nameOf(page()), nameOf(list())]).toEqual(['page', 'list:gate'])
  })

  it('floating, tells the details where the page begins, so they never cover the toolbar, and forgets it once they close', () => {
    setWidth(DETAIL_FLOATS_BELOW - 1)
    draw()
    let top = 96
    page()!.getBoundingClientRect = () => ({ top }) as DOMRect
    fireEvent.click(screen.getByText('Second'))
    expect(root().style.getPropertyValue('--ld-page-top')).toBe('96px')
    top = 60
    fireEvent(window, new Event('resize'))
    expect(root().style.getPropertyValue('--ld-page-top')).toBe('60px')
    fireEvent.click(screen.getByRole('button', { name: 'Close the details' }))
    expect(root().style.getPropertyValue('--ld-page-top')).toBe('')
  })
})

describe('where you were, in the list and in the details', () => {
  const App = ({ store, ...props }: Parameters<typeof Page>[0] & { store: ScrollStore }) => {
    const main = useRef<HTMLDivElement>(null)
    useKeptScrolls(main, 'demo', 'quests', store)

    return <div class="main" data-scroll="page" ref={main}><Page {...props} /></div>
  }
  const start = (props: Parameters<typeof Page>[0] = {}) => {
    const store: ScrollStore = { current: new Map() }
    const { rerender } = render(<App store={store} {...props} />)

    return { show: (next: Parameters<typeof Page>[0]) => rerender(<App store={store} {...next} />) }
  }
  const main = () => document.querySelector('.main')!
  const scrollTo = (box: Element, top: number) => {
    box.scrollTop = top
    box.dispatchEvent(new Event('scroll'))
  }
  // A changed name is heard once the code that changed it has run.
  const heard = () => act(async () => void (await new Promise(resolve => setTimeout(resolve, 0))))

  // jsdom lays nothing out: every box has this much to scroll.
  beforeEach(() => void Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get: () => 2_000 }))
  afterEach(() => void Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight'))

  it('as a page, the details open at their top and the list is where it was after Back', async () => {
    setWidth(DETAIL_IS_PAGE_BELOW - 1)
    start()
    scrollTo(main(), 640)
    fireEvent.click(screen.getByText('First'))
    await heard()
    expect(main().scrollTop).toBe(0)
    scrollTo(main(), 90)
    fireEvent.click(screen.getByText('‹ Demo'))
    await heard()
    expect(main().scrollTop).toBe(640)
  })

  it('wide, another item starts at its top with the list left alone, and the first is where it was again', async () => {
    const { show } = start()
    scrollTo(list()!, 300)
    scrollTo(detail()!, 120)
    show({ item: 'second' })
    await heard()
    expect([list()!.scrollTop, detail()!.scrollTop]).toEqual([300, 0])
    show({ item: 'first' })
    await heard()
    expect([list()!.scrollTop, detail()!.scrollTop]).toEqual([300, 120])
  })

  it('a search starts at its top, and clearing it brings the list back to where it was', async () => {
    const { show } = start()
    scrollTo(list()!, 300)
    show({ search: 'gate' })
    await heard()
    expect(list()!.scrollTop).toBe(0)
    show({ search: '' })
    await heard()
    expect(list()!.scrollTop).toBe(300)
  })

  it('the list keeps its place when the window narrows and it is the page that scrolls it', async () => {
    start()
    scrollTo(list()!, 300)
    await resize(DETAIL_FLOATS_BELOW - 1)
    await heard()
    expect(main().scrollTop).toBe(300)
    await resize(DETAIL_FLOATS_BELOW)
    await heard()
    expect([main().scrollTop, list()!.scrollTop]).toEqual([0, 300])
  })
})
