// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/preact'
import { afterEach, describe, expect, it } from 'vitest'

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
    render(<PageHeader title="Tea-cide" back={{ href: '#/guild', label: 'Guild Hall' }} />)

    const back = screen.getByRole('link', { name: /Guild Hall/ })
    expect(back.getAttribute('href')).toBe('#/guild')
    expect(header().querySelector('.page-h-row')!.firstElementChild).toBe(back)
  })
})
