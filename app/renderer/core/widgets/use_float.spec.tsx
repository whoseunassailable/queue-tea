// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useFloat } from './use_float'

afterEach(cleanup)

const heard = vi.fn()
const Filters = () => {
  const { isOpen, toggle, box, button, onKeyDown } = useFloat()

  return (
    <div onKeyDown={event => heard(event.key)}>
      <div ref={box} onKeyDown={onKeyDown}>
        <button type="button" ref={button} aria-expanded={isOpen} onClick={toggle}>
          Filters
        </button>
        {isOpen && <input aria-label="Urgent" type="checkbox" />}
      </div>
      <p>The list</p>
    </div>
  )
}
const button = () => screen.getByRole('button', { name: 'Filters' })
const isOpen = () => button().getAttribute('aria-expanded') === 'true'

describe('a panel over the page', () => {
  it('opens and closes with its button, and stays while it is used', () => {
    render(<Filters />)
    expect(isOpen()).toBe(false)
    fireEvent.click(button())
    fireEvent.mouseDown(screen.getByLabelText('Urgent'))
    expect(isOpen()).toBe(true)
    fireEvent.click(button())
    expect(isOpen()).toBe(false)
  })

  it('closes on a press outside it', () => {
    render(<Filters />)
    fireEvent.click(button())
    fireEvent.mouseDown(screen.getByText('The list'))
    expect(isOpen()).toBe(false)
  })

  it('closes on Esc, gives the focus back, and the page never hears that Esc', () => {
    render(<Filters />)
    heard.mockClear()
    fireEvent.click(button())
    screen.getByLabelText('Urgent').focus()
    fireEvent.keyDown(screen.getByLabelText('Urgent'), { key: 'Escape' })
    expect(isOpen()).toBe(false)
    expect(document.activeElement).toBe(button())
    expect(heard).not.toHaveBeenCalled()
  })

  it('leaves Esc to the page while it is closed', () => {
    render(<Filters />)
    heard.mockClear()
    fireEvent.keyDown(button(), { key: 'Escape' })
    expect(heard).toHaveBeenCalledWith('Escape')
  })
})
