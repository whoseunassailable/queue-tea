// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { useState } from 'preact/hooks'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { t } from '../../l10n/en'
import { ShowAll } from './show_all'

const seen = vi.fn()
const Host = ({ start = false, onToggle = () => undefined }: { start?: boolean; onToggle?: (...all: unknown[]) => void }) => {
  const [isOpen, setOpen] = useState(start)

  return (
    <>
      <ul id="quests" />
      <ShowAll total={15} what="active quests" list="quests" isOpen={isOpen} onToggle={(...all: unknown[]) => { onToggle(...all); setOpen(!isOpen) }} />
      <button type="button" onClick={() => setOpen(!isOpen)}>elsewhere</button>
    </>
  )
}
const draw = (props: Parameters<typeof Host>[0] = {}) => {
  render(<Host {...props} />)
  Element.prototype.scrollIntoView = function (this: Element, ...how: unknown[]) { seen(this.textContent, ...how) } as Element['scrollIntoView']
}
const button = () => screen.getByRole('button', { name: /active quests$/ })

afterEach(() => {
  cleanup()
  seen.mockClear()
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
})

describe('Show all', () => {
  it('folded, says how many there are and that it is closed', () => {
    draw()
    expect(button().textContent).toBe('Show all 15')
    expect(button().getAttribute('aria-label')).toBe(t.few.allOf(15, 'active quests'))
    expect(button().getAttribute('aria-expanded')).toBe('false')
    expect(button().getAttribute('aria-controls')).toBe('quests')
    expect(button().getAttribute('type')).toBe('button')
    expect(button().className).toBe('link-btn show-all')
  })

  it('open, offers fewer and says that it is open', () => {
    draw({ start: true })
    expect(button().textContent).toBe('Show fewer')
    expect(button().getAttribute('aria-label')).toBe(t.few.fewerOf('active quests'))
    expect(button().getAttribute('aria-expanded')).toBe('true')
  })

  it('tells of a press once, with nothing handed in', () => {
    const onToggle = vi.fn()
    draw({ onToggle })
    fireEvent.click(button())
    expect(onToggle.mock.calls).toEqual([[]])
  })

  it('stays the same button, so the keyboard stays on it', () => {
    draw()
    const before = button()
    before.focus()
    fireEvent.click(before)
    expect(button()).toBe(before)
    expect(document.activeElement).toBe(before)
  })

  it('comes back into view when its press folds the list, and never otherwise', () => {
    draw()
    expect(seen).not.toHaveBeenCalled()
    fireEvent.click(button())
    expect(seen, 'on opening').not.toHaveBeenCalled()
    fireEvent.click(button())
    expect(seen.mock.calls).toEqual([['Show all 15', { block: 'nearest' }]])
    fireEvent.click(screen.getByRole('button', { name: 'elsewhere' }))
    fireEvent.click(screen.getByRole('button', { name: 'elsewhere' }))
    expect(seen, 'folded from elsewhere').toHaveBeenCalledTimes(1)
  })

  it('works in a window without scrollIntoView', () => {
    draw({ start: true })
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
    fireEvent.click(button())
    expect(button().textContent).toBe('Show all 15')
  })
})
