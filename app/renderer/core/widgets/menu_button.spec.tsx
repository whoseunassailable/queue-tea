// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MenuButton } from './menu_button'

afterEach(cleanup)

const open = (isDisabled = false) => {
  const first = vi.fn()
  const second = vi.fn()
  render(
    <div>
      <MenuButton label="More…" ariaLabel="More actions" isDisabled={isDisabled} choices={[{ key: 'a', label: 'Import…', onPick: first }, { key: 'b', label: 'Export…', onPick: second }]} />
      <button type="button">Elsewhere</button>
    </div>,
  )

  return { first, second, button: screen.getByRole('button', { name: 'More actions' }) }
}

describe('a menu button', () => {
  it('opens its choices under it, runs the one picked and closes', () => {
    const { second, button } = open()

    expect(button.getAttribute('aria-haspopup')).toBe('menu')
    expect(screen.queryByRole('menu')).toBeNull()
    fireEvent.click(button)
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual(['Import…', 'Export…'])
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

  it("can't open while it's disabled", () => {
    const { button } = open(true)

    expect((button as HTMLButtonElement).disabled).toBe(true)
  })
})
