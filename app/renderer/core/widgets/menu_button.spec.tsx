// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MENU_EDGE_PX, MENU_GAP_PX } from '../constants/constants'
import { MenuButton, placeMenu } from './menu_button'

afterEach(cleanup)

const open = (isDisabled = false) => {
  const first = vi.fn()
  const second = vi.fn()
  const third = vi.fn()
  render(
    <div>
      <MenuButton
        label="More…"
        ariaLabel="More actions"
        isDisabled={isDisabled}
        choices={[
          { key: 'a', label: 'Import…', onPick: first },
          { key: 'b', label: 'Export…', onPick: second },
          { key: 'c', label: 'Print…', onPick: third },
        ]}
      />
      <button type="button">Elsewhere</button>
    </div>,
  )

  return { first, second, third, button: screen.getByRole('button', { name: 'More actions' }) }
}

describe('a menu button', () => {
  it('opens its choices under it, runs the one picked and closes', () => {
    const { second, button } = open()

    expect(button.getAttribute('aria-haspopup')).toBe('menu')
    expect(screen.queryByRole('menu')).toBeNull()
    fireEvent.click(button)
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual(['Import…', 'Export…', 'Print…'])
    fireEvent.click(screen.getByRole('menuitem', { name: 'Export…' }))

    expect(second).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('closes on a press outside, and on Escape with focus back on the button', () => {
    const { first, button } = open()
    fireEvent.click(button)
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(screen.queryByRole('menu')).toBeNull()

    fireEvent.click(button)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(button)
    expect(first).not.toHaveBeenCalled()
  })

  it('focuses its first item when it opens', () => {
    const { button } = open()
    fireEvent.click(button)

    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Import…' }))
  })

  it('moves between its items with the arrows, Home and End, wrapping at the ends', () => {
    const { button } = open()
    fireEvent.click(button)
    const menu = screen.getByRole('menu')
    const focused = () => document.activeElement?.textContent
    const press = (key: string) => fireEvent.keyDown(document.activeElement ?? menu, { key })

    press('ArrowDown')
    expect(focused()).toBe('Export…')
    press('ArrowDown')
    press('ArrowDown')
    expect(focused()).toBe('Import…')
    press('ArrowUp')
    expect(focused()).toBe('Print…')
    press('Home')
    expect(focused()).toBe('Import…')
    press('End')
    expect(focused()).toBe('Print…')
  })

  it('puts focus back on its button before running the one picked', () => {
    const { second, button } = open()
    let focusedOnPick: Element | null = null
    second.mockImplementation(() => {
      focusedOnPick = document.activeElement
    })
    fireEvent.click(button)
    fireEvent.click(screen.getByRole('menuitem', { name: 'Export…' }))

    expect(focusedOnPick).toBe(button)
    expect(document.activeElement).toBe(button)
  })

  it('closes on an Escape from elsewhere without taking the focus', () => {
    const { button } = open()
    fireEvent.click(button)
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' })
    elsewhere.focus()
    fireEvent.keyDown(window, { key: 'Escape' })

    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(elsewhere)
  })

  it('as a full button, says it opens a menu, shows an item\'s key, and sets a group apart', () => {
    render(
      <MenuButton
        look="button"
        label="More"
        choices={[
          { key: 'back', label: 'Pause', keys: 'b', onPick: () => {} },
          { key: 'seal', label: 'Seal…', isAfterBreak: true, onPick: () => {} },
        ]}
      />,
    )
    const button = screen.getByRole('button', { name: 'More' })
    expect(button.className).toMatch(/\bbtn\b/)
    expect(button.className).not.toMatch(/chip-btn/)

    fireEvent.click(button)

    const back = screen.getByRole('menuitem', { name: 'Pause' })
    expect(back.getAttribute('aria-keyshortcuts')).toBe('b')
    expect(back.querySelector('kbd')?.textContent).toBe('b')
    const menu = screen.getByRole('menu')
    expect(Array.from(menu.children).map(child => child.getAttribute('role'))).toEqual(['menuitem', 'separator', 'menuitem'])
    // Separators aren't stops: the arrows go from one item to the next.
    fireEvent.keyDown(back, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Seal…' }))
  })

  it('keeps its keys from the page, and closes on Tab with focus back on the button', () => {
    const { button } = open()
    const heard = vi.fn()
    window.addEventListener('keydown', heard)
    fireEvent.click(button)

    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    fireEvent.keyDown(document.activeElement!, { key: 'b' })
    expect(heard).not.toHaveBeenCalled()
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' })
    window.removeEventListener('keydown', heard)

    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(button)
  })

  // A scroll box around the menu, as the floating details are.
  const inPane = () => {
    const pick = vi.fn()
    render(
      <div class="pane" style={{ overflowY: 'auto' }}>
        <MenuButton look="button" label="More" choices={[{ key: 'back', label: 'Pause', keys: 'b', onPick: pick }]} />
      </div>,
    )
    const button = screen.getByRole('button', { name: 'More' })
    fireEvent.click(button)

    return { pick, button, pane: document.querySelector<HTMLElement>('.pane')! }
  }

  it('closes when a box around it scrolls, with focus back on the button while it can be seen', () => {
    const { button, pane } = inPane()
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Pause' }))

    fireEvent.scroll(pane)

    expect(screen.queryByRole('menu')).toBeNull()
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(button)
  })

  it('never leaves focus on an item that scrolled out of sight, so Enter runs nothing', () => {
    const { pick, button, pane } = inPane()
    // The button has scrolled up past the window's top.
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({ top: -120, bottom: -84, left: 0, right: 80, width: 80, height: 36, x: 0, y: -120, toJSON: () => ({}) })

    fireEvent.scroll(pane)

    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).not.toBe(button)
    expect(document.activeElement?.closest('[role="menu"]') ?? null).toBeNull()
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' })
    expect(pick).not.toHaveBeenCalled()
  })

  it('stays open when only its own list, or a box beside it, scrolls', () => {
    inPane()
    const beside = document.body.appendChild(document.createElement('div'))

    fireEvent.scroll(screen.getByRole('menu'))
    fireEvent.scroll(beside)

    expect(screen.getByRole('menu')).toBeTruthy()
    beside.remove()
  })

  it("can't open while it's disabled", () => {
    const { button } = open(true)

    expect((button as HTMLButtonElement).disabled).toBe(true)
  })
})

// The calendar's More… sits at the window's left at 760 px and near its
// bottom on a short window; the quest in hand's More, at its right.
describe("where a menu button's menu goes", () => {
  const menu = { width: 188, height: 80 }
  const view = { width: 1100, height: 900 }
  const button = (left: number, top: number, width = 64, height = 28) => ({ left, top, right: left + width, bottom: top + height })
  const inside = ({ left, top }: { left: number; top: number }, size = view) => {
    expect(left).toBeGreaterThanOrEqual(MENU_EDGE_PX)
    expect(top).toBeGreaterThanOrEqual(MENU_EDGE_PX)
    expect(left + menu.width).toBeLessThanOrEqual(size.width - MENU_EDGE_PX)
    expect(top + menu.height).toBeLessThanOrEqual(size.height - MENU_EDGE_PX)
  }

  it('hangs under the button from its right edge when there is room', () => {
    const at = placeMenu(button(948, 213), menu, view)

    expect(at).toEqual({ left: 1012 - menu.width, top: 241 + MENU_GAP_PX })
    inside(at)
  })

  it("lines up with the button's left edge when hanging from its right would cross the window's left", () => {
    const at = placeMenu(button(27, 251), menu, { width: 760, height: 900 })

    expect(at).toEqual({ left: 27, top: 279 + MENU_GAP_PX })
    inside(at, { width: 760, height: 900 })
  })

  it('opens over the button when there is no room below', () => {
    const at = placeMenu(button(948, 840), menu, view)

    expect(at.top).toBe(840 - MENU_GAP_PX - menu.height)
    inside(at)
  })

  it('stays whole inside the window when neither side has room, or the button is off the screen', () => {
    const short = { width: 300, height: 120 }
    for (const [box, size] of [
      [button(20, 40), short],
      [button(-200, 400), view],
      [button(1200, -100), view],
      [button(500, 2000), view],
    ] as const) {
      inside(placeMenu(box, menu, size), size)
    }
  })
})
