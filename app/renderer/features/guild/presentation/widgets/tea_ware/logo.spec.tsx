// @vitest-environment jsdom
import { join } from 'node:path'

import { cleanup, render } from '@testing-library/preact'
import { afterEach, describe, expect, it } from 'vitest'

import { HELPER_IDS } from '../../../../../../../hooks/shared/records/domain/services/helpers'
import { HelperLogo } from './logo'

const LOGOS = join(__dirname, '../../../../../../../.claude-plugin/helpers')

// Without the hooks only a moving helper needs, and one tag a line, so a
// changed logo reads as a small difference.
const fileOf = (svg: Element) => `${new XMLSerializer().serializeToString(svg).replace(/ (?:class|data-part)="[^"]*"/g, '').replace(/></g, '>\n<')}\n`

afterEach(cleanup)

// The logo files are this drawing, saved. After changing how a helper looks,
// save them again: npx vitest run renderer/features/guild/presentation/widgets/tea_ware/logo.spec.tsx -u
describe.each(HELPER_IDS)("%s's logo", id => {
  it('is the drawing the app shows', async () => {
    const { container } = render(<HelperLogo id={id} />)

    await expect(fileOf(container.querySelector('svg')!)).toMatchFileSnapshot(join(LOGOS, `${id}.svg`))
  })

  it('is a file a browser can draw', () => {
    const { container } = render(<HelperLogo id={id} />)
    const read = new DOMParser().parseFromString(fileOf(container.querySelector('svg')!), 'image/svg+xml')

    expect(read.querySelector('parsererror')?.textContent ?? null).toBeNull()
    expect(read.documentElement.localName).toBe('svg')
    expect(read.documentElement.getAttribute('viewBox')).toMatch(/^\d+ \d+ (\d+) \1$/)
  })

  it('stands alone: an image sees none of the page’s colours, styles or fonts', () => {
    const { container } = render(<HelperLogo id={id} />)
    const file = fileOf(container.querySelector('svg')!)

    expect(file).toContain('xmlns="http://www.w3.org/2000/svg"')
    expect(file).not.toMatch(/var\(|class=|data-part|currentColor|<text/)
    const ids = [...file.matchAll(/ id="([^"]+)"/g)].map(match => match[1])
    for (const [, used] of file.matchAll(/url\(#([^)]+)\)/g)) expect(ids).toContain(used)
  })
})
