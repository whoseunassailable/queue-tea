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
const Page = ({ isInitiallyOpen = false }: { isInitiallyOpen?: boolean }) => {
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
          <button type="button" class="picked" onClick={layout.open}>
            First
          </button>
          <button type="button" onClick={layout.open}>
            Second
          </button>
        </>
      }
      detail={<aside class="detail">Details of First</aside>}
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
    const back = screen.getByRole('button', { name: '‹ Demo' })
    expect(back.classList.contains('detail-back')).toBe(true)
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
      expect(screen.queryByRole('button', { name: '‹ Demo' })).toBeNull()
    }
  })

  it('can open already open, for a page reached with an item picked', () => {
    setWidth(1000)
    render(<Page isInitiallyOpen />)

    expect(detail()).toBeTruthy()
  })
})
