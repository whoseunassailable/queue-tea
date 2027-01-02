// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { HEADER_STAYS_UP_TO } from '../constants/constants'
import { PageHeader } from './page_header'

afterEach(cleanup)

const header = () => document.querySelector('header.page-h')!

describe("every page's header", () => {
  it('names the page in one heading and puts the meta beside it', () => {
    render(<PageHeader title="Hoard" meta="Across all realms" />)

    expect(document.querySelectorAll('header.page-h')).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1, name: 'Hoard' }).classList.contains('page-h-title')).toBe(true)
    const meta = header().querySelector('.page-h-meta')!
    expect(meta.textContent).toBe('Across all realms')
    expect(meta.classList.contains('is-scope')).toBe(false)
  })

  it('draws only the title row when there is nothing else, so it can be a compact band', () => {
    render(<PageHeader title="Settings" />)

    expect(header().classList.contains('panel')).toBe(true)
    expect(header().children).toHaveLength(1)
    expect(header().querySelector('.page-h-row')!.children).toHaveLength(1)
    expect(header().querySelector('.page-h-meta, .page-h-actions, .page-h-lede, .page-h-tools')).toBeNull()
  })

  it('marks meta that only names the realm, so a narrow window can fold it away', () => {
    render(<PageHeader title="Calendar" meta="Demo realm" metaIsScope />)

    expect(header().querySelector('.page-h-meta')!.classList.contains('is-scope')).toBe(true)
  })

  it('keeps the actions in the title row, the primary last, then the lede and the tools', () => {
    render(
      <PageHeader
        title="Plan"
        actions={
          <>
            <button type="button" class="btn">
              Import…
            </button>
            <button type="button" class="btn primary">
              New event…
            </button>
          </>
        }
        lede="What this page is for."
        tools={<input class="input" aria-label="Search" />}
      />,
    )

    const row = header().querySelector('.page-h-row')!
    const actions = row.querySelector('.page-h-actions')!
    expect(actions.lastElementChild!.classList.contains('primary')).toBe(true)
    expect([...header().children].map(part => part.className)).toEqual(['page-h-row', 'page-h-lede', 'page-h-tools'])
    expect(screen.getByRole('textbox', { name: 'Search' }).closest('.page-h-tools')).not.toBeNull()
  })

  it('leads with a way back when the page opens from another', () => {
    render(<PageHeader title="Tea-cide" back={{ href: '#/home', label: 'Home' }} />)

    const back = screen.getByRole('link', { name: /Home/ })
    expect(back.getAttribute('href')).toBe('#/home')
    expect(header().querySelector('.page-h-row')!.firstElementChild).toBe(back)
  })
})

describe('a header that stays in view', () => {
  const HEIGHT = 700
  let tall = 120
  let sizes: (() => void)[] = []
  let high = HEIGHT
  let watched = new Map<Element, () => void>()
  const draw = (header: Parameters<typeof PageHeader>[0]) => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private heard: () => void) {
          sizes.push(heard)
        }
        observe(element: Element) {
          watched.set(element, this.heard)
        }
        disconnect() {}
      },
    )
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => tall })
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => high })

    return render(<div class="main"><PageHeader {...header} /></div>)
  }
  const room = () => document.querySelector<HTMLElement>('.main')!.style.getPropertyValue('--header')
  const stays = () => header().classList.contains('stays')

  afterEach(() => {
    tall = 120
    sizes = []
    high = HEIGHT
    watched = new Map()
    vi.unstubAllGlobals()
    Reflect.deleteProperty(HTMLElement.prototype, 'offsetHeight')
    Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight')
  })

  it.each([['actions', { actions: <button type="button">New event</button> }], ['tools', { tools: <input /> }], ['a way back', { back: { href: '#/home', label: 'Home' } }]])('stays when it holds %s, and tells the page how tall it is', (_, over) => {
    draw({ title: 'Plan', ...over })
    expect(stays()).toBe(true)
    expect(room()).toBe('120px')
  })

  it('scrolls away when it only names the page', () => {
    draw({ title: 'Settings', meta: 'version 4', lede: 'How the app looks.' })
    expect(stays()).toBe(false)
    expect(room()).toBe('')
  })

  it('scrolls away while it would take too much of the page, and stays again once it is shorter', () => {
    tall = HEIGHT * HEADER_STAYS_UP_TO + 1
    draw({ title: 'Plan', tools: <input /> })
    expect(stays()).toBe(false)
    expect(room()).toBe('0px')
    tall -= 1
    act(() => sizes.forEach(heard => heard()))
    expect(stays()).toBe(true)
    expect(room()).toBe('210px')
  })

  it('lets go when the window gets too low for it, and when it grows itself, and is back once there is room', () => {
    draw({ title: 'Plan', tools: <input /> })
    const heard = (element: Element) => act(() => watched.get(element)?.())
    high = 300
    heard(document.querySelector('.main')!)
    expect([stays(), room()]).toEqual([false, '0px'])
    high = HEIGHT
    heard(document.querySelector('.main')!)
    expect([stays(), room()]).toEqual([true, '120px'])
    tall = 300
    heard(header())
    expect([stays(), room()]).toEqual([false, '0px'])
  })

  it('stays from when it is given something to press, until that goes', () => {
    const { rerender } = draw({ title: 'Quests' })
    expect([stays(), room()]).toEqual([false, ''])
    rerender(<div class="main"><PageHeader title="Quests" tools={<input />} /></div>)
    expect([stays(), room()]).toEqual([true, '120px'])
    rerender(<div class="main"><PageHeader title="Quests" /></div>)
    expect([stays(), room()]).toEqual([false, ''])
  })

  it('leaves no room behind for the next page', () => {
    const { rerender } = draw({ title: 'Plan', tools: <input /> })
    rerender(<div class="main" />)
    expect(room()).toBe('')
  })
})
