// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/preact'
import { useRef } from 'preact/hooks'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useBottomEdge } from './bottom_edge'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const Probe = () => {
  const bar = useRef<HTMLElement>(null)
  const edge = useBottomEdge(bar)

  return (
    <header ref={bar} data-edge={edge === null ? 'none' : String(edge)}>
      bar
    </header>
  )
}

// jsdom lays nothing out, so each test sets the offsets the browser would.
const place = (element: HTMLElement, top: number, height: number, parent: HTMLElement | null) => {
  Object.defineProperty(element, 'offsetTop', { configurable: true, get: () => top })
  Object.defineProperty(element, 'offsetHeight', { configurable: true, get: () => height })
  Object.defineProperty(element, 'offsetParent', { configurable: true, get: () => parent })
}

describe('useBottomEdge', () => {
  it('is null where nothing can watch an element’s size', () => {
    vi.stubGlobal('ResizeObserver', undefined)
    render(<Probe />)

    expect(screen.getByRole('banner').dataset.edge).toBe('none')
  })

  it('adds the offsets up to the page and the height, and measures again when the size changes', () => {
    let changed = () => {}
    const disconnect = vi.fn()
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          changed = callback
        }
        observe() {}
        disconnect = disconnect
      },
    )
    const main = document.createElement('div')
    place(main, 28, 600, null)
    const prototype = HTMLElement.prototype
    const tops = Object.getOwnPropertyDescriptors(prototype)
    let height = 84
    Object.defineProperty(prototype, 'offsetTop', { configurable: true, get: () => 12 })
    Object.defineProperty(prototype, 'offsetHeight', { configurable: true, get: () => height })
    Object.defineProperty(prototype, 'offsetParent', { configurable: true, get: () => main })
    try {
      const { unmount } = render(<Probe />)
      expect(screen.getByRole('banner').dataset.edge).toBe('124')

      height = 122
      act(() => changed())
      expect(screen.getByRole('banner').dataset.edge).toBe('162')

      unmount()
      expect(disconnect).toHaveBeenCalled()
    } finally {
      for (const name of ['offsetTop', 'offsetHeight', 'offsetParent'] as const) Object.defineProperty(prototype, name, tops[name]!)
    }
  })
})
