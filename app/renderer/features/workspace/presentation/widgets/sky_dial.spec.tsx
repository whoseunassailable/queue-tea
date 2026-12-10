// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { t } from '../../../../l10n/en'
import { SkyButton, SkyDial } from './sky_dial'

afterEach(cleanup)

describe('the sky dial', () => {
  it('draws all five marks, so none depends on a font having the glyph', () => {
    render(<SkyDial sky="night" onPick={() => undefined} />)

    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(5)
    for (const button of buttons) {
      expect(button.querySelectorAll('svg.dial-mark')).toHaveLength(1)
      expect(button.textContent).toBe('')
    }
  })

  it('names each sky and marks the one picked', () => {
    const onPick = vi.fn()
    render(<SkyDial sky="night" onPick={onPick} />)

    expect(screen.getByRole('button', { name: t.sky.choices.night }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: t.sky.choices.evening }))
    expect(onPick).toHaveBeenCalledWith('evening')
  })
})

describe('the sky button, below 1,180 px', () => {
  it("shows the sky's mark and names it, with the dial closed", () => {
    render(<SkyButton sky="day" onPick={() => undefined} />)

    const button = screen.getByRole('button', { name: t.sky.button('day') })
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(button.querySelectorAll('svg.dial-mark')).toHaveLength(1)
    expect(screen.queryByRole('group', { name: t.sky.label })).toBeNull()
  })

  it('opens the same five skies with the picked one in focus, and a pick keeps it open', () => {
    const onPick = vi.fn()
    render(<SkyButton sky="day" onPick={onPick} />)
    fireEvent.click(screen.getByRole('button', { name: t.sky.button('day') }))

    const dial = screen.getByRole('group', { name: t.sky.label })
    expect(dial.querySelectorAll('button')).toHaveLength(5)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: t.sky.choices.day }))
    expect(dial.textContent).toContain(t.sky.fixed('day'))
    fireEvent.click(screen.getByRole('button', { name: t.sky.choices.night }))
    expect(onPick).toHaveBeenCalledWith('night')
    expect(screen.getByRole('group', { name: t.sky.label })).toBeTruthy()
  })

  it('closes on Esc with focus back on the button, and the page never hears that Esc', () => {
    const page = vi.fn()
    window.addEventListener('keydown', page)
    render(<SkyButton sky="auto" onPick={() => undefined} />)
    const button = screen.getByRole('button', { name: t.sky.button('auto') })
    fireEvent.click(button)

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    window.removeEventListener('keydown', page)

    expect(screen.queryByRole('group', { name: t.sky.label })).toBeNull()
    expect(document.activeElement).toBe(button)
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(page).not.toHaveBeenCalled()
  })

  it('moves between the five skies with the arrows, Home and End, and wraps at the ends', () => {
    render(<SkyButton sky="auto" onPick={() => undefined} />)
    fireEvent.click(screen.getByRole('button', { name: t.sky.button('auto') }))
    const sky = (choice: keyof typeof t.sky.choices) => screen.getByRole('button', { name: t.sky.choices[choice] })
    const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key })

    press('ArrowRight')
    expect(document.activeElement).toBe(sky('morning'))
    press('ArrowDown')
    expect(document.activeElement).toBe(sky('day'))
    press('ArrowLeft')
    expect(document.activeElement).toBe(sky('morning'))
    press('End')
    expect(document.activeElement).toBe(sky('night'))
    press('ArrowRight')
    expect(document.activeElement).toBe(sky('auto'))
    press('ArrowUp')
    expect(document.activeElement).toBe(sky('night'))
    press('Home')
    expect(document.activeElement).toBe(sky('auto'))
  })

  it("keeps every key pressed while it's open: ↓, b and p never reach the page, and it stays open", () => {
    const page = vi.fn()
    window.addEventListener('keydown', page)
    const onPick = vi.fn()
    render(<SkyButton sky="day" onPick={onPick} />)
    const button = screen.getByRole('button', { name: t.sky.button('day') })
    fireEvent.click(button)

    for (const key of ['ArrowDown', 'ArrowRight', 'b', 'p', 'n', 'Enter', ' ']) fireEvent.keyDown(document.activeElement!, { key })
    fireEvent.keyDown(button, { key: 'b' })
    window.removeEventListener('keydown', page)

    expect(page).not.toHaveBeenCalled()
    expect(onPick).not.toHaveBeenCalled()
    expect(screen.getByRole('group', { name: t.sky.label })).toBeTruthy()
    expect(button.getAttribute('aria-expanded')).toBe('true')
  })

  it("keeps PageUp and PageDown from scrolling the page behind while it's open, on a sky or on the button", () => {
    render(<SkyButton sky="day" onPick={() => undefined} />)
    const button = screen.getByRole('button', { name: t.sky.button('day') })
    fireEvent.click(button)

    expect(fireEvent.keyDown(document.activeElement!, { key: 'PageDown' })).toBe(false)
    expect(fireEvent.keyDown(document.activeElement!, { key: 'PageUp' })).toBe(false)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: t.sky.choices.day }))
    expect(fireEvent.keyDown(button, { key: 'PageDown' })).toBe(false)
    expect(button.getAttribute('aria-expanded')).toBe('true')
  })

  it("lets the page hear keys pressed on the button while it's closed", () => {
    const page = vi.fn()
    window.addEventListener('keydown', page)
    render(<SkyButton sky="day" onPick={() => undefined} />)

    fireEvent.keyDown(screen.getByRole('button', { name: t.sky.button('day') }), { key: 'b' })
    window.removeEventListener('keydown', page)

    expect(page).toHaveBeenCalledTimes(1)
  })

  it('closes on a press outside it, and when Tab leaves it', () => {
    render(
      <>
        <SkyButton sky="auto" onPick={() => undefined} />
        <button type="button">Elsewhere</button>
      </>,
    )
    const button = screen.getByRole('button', { name: t.sky.button('auto') })
    fireEvent.click(button)
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(screen.queryByRole('group', { name: t.sky.label })).toBeNull()

    fireEvent.click(button)
    fireEvent.focusOut(screen.getByRole('button', { name: t.sky.choices.night }), { relatedTarget: screen.getByRole('button', { name: 'Elsewhere' }) })
    expect(screen.queryByRole('group', { name: t.sky.label })).toBeNull()
  })
})
