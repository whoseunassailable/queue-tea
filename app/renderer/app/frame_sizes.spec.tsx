// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/preact'
import { useRef } from 'preact/hooks'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useFrameSizes } from './frame_sizes'

// jsdom lays nothing out: the page is as large as these say.
let page = { offsetWidth: 1_000, clientWidth: 985, clientHeight: 640 }
let watched: { heard: () => void; on: Element[] }[] = []

beforeEach(() => {
  page = { offsetWidth: 1_000, clientWidth: 985, clientHeight: 640 }
  watched = []
  for (const size of ['offsetWidth', 'clientWidth', 'clientHeight'] as const) Object.defineProperty(HTMLElement.prototype, size, { configurable: true, get: () => page[size] })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private own: { heard: () => void; on: Element[] }
      constructor(heard: () => void) {
        this.own = { heard, on: [] }
        watched.push(this.own)
      }
      observe(element: Element) {
        this.own.on.push(element)
      }
      disconnect() {
        this.own.on = []
      }
    },
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  for (const size of ['offsetWidth', 'clientWidth', 'clientHeight']) Reflect.deleteProperty(HTMLElement.prototype, size)
})

const Frame = () => {
  const main = useRef<HTMLDivElement>(null)
  useFrameSizes(main)

  return (
    <div class="frame">
      <div class="main" ref={main} />
    </div>
  )
}
const part = (name: string) => document.querySelector<HTMLElement>(name)!
const sizes = () => [part('.frame').style.getPropertyValue('--bar'), part('.main').style.getPropertyValue('--page-room')]
const resized = (element: Element) => act(() => watched.filter(one => one.on.includes(element)).forEach(one => one.heard()))

describe('the sizes only the drawn window knows', () => {
  it('tells the toolbar how wide the page’s scroll bar is, and the page how high it is', () => {
    render(<Frame />)
    expect(sizes()).toEqual(['15px', '640px'])
  })

  it('tells them again when the page’s size changes, as when its scroll bar goes', () => {
    render(<Frame />)
    page = { offsetWidth: 900, clientWidth: 900, clientHeight: 480 }
    resized(part('.main'))
    expect(sizes()).toEqual(['0px', '480px'])
  })

  it('stops watching when the window closes', () => {
    const { unmount } = render(<Frame />)
    expect(watched.flatMap(one => one.on)).toEqual([part('.main')])
    unmount()
    expect(watched.flatMap(one => one.on)).toEqual([])
  })
})
