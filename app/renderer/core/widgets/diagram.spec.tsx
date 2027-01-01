// @vitest-environment jsdom
import { render } from 'preact'
import { act } from 'preact/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Diagram } from './diagram'
import { drawDiagram, isDiagram } from './draw_diagram'
import { MarkdownText } from './markdown_text'

const host = document.createElement('div')
const FLOW = 'flowchart LR\n  A[Green pears] --> B{12 days?}'
const put = async (what: preact.ComponentChild) => {
  await act(async () => render(what, host))
  await vi.waitFor(() => expect(host.querySelector('[role=status]')).toBeNull(), { timeout: 10_000 })
}
const button = (name: string) => [...document.querySelectorAll('button')].find(one => (one.getAttribute('aria-label') ?? one.textContent) === name)
beforeEach(() => document.body.append(host))
afterEach(() => { render(null, host); host.remove() })

describe('drawing a Mermaid diagram', () => {
  it('draws it as a picture of its own size, with no script, address or outside picture in it', async () => {
    const drawn = await drawDiagram('flowchart LR\n  A["Pick"] --> B\n  click A "https://a.example"\n  C@{ img: "https://a.example/x.png", label: "x" }')
    if (!drawn.isDrawn) throw new Error(drawn.why)
    expect(drawn.src).toMatch(/^data:image\/svg\+xml;charset=utf-8,/)
    expect(drawn.width).toBeGreaterThan(20)
    const svg = decodeURIComponent(drawn.src.slice(drawn.src.indexOf(',') + 1))
    expect(svg).toContain('Pick')
    expect(svg).toContain(`width="${drawn.width}" height="${drawn.height}"`)
    expect(svg).not.toMatch(/<script|<foreignObject|<image|src=/i)
  })

  it('wears the colors of the page, not grey', async () => {
    const drawn = await drawDiagram('flowchart LR\n  A --> B')
    const svg = drawn.isDrawn ? decodeURIComponent(drawn.src).toLowerCase() : ''
    expect(svg).toContain('#b8893a')
    expect(svg).toContain('#54473a')
    expect(svg).not.toMatch(/#eee\b|#999\b/)
  })

  it('says which line is wrong, in words, for one that can’t be drawn', async () => {
    const bad = await drawDiagram('flowchart LR\n  A --> B\n  C{{')
    expect(bad).toMatchObject({ isDrawn: false, line: 3 })
    expect(bad.isDrawn ? '' : bad.why).toMatch(/closing/)
    expect(await drawDiagram('tea and pears')).toMatchObject({ isDrawn: false, line: null })
    expect(await drawDiagram('  ')).toMatchObject({ isDrawn: false })
  })

  it('knows a diagram by what its block is called', () => {
    expect(['mermaid', 'Mermaid', 'mermaid title="a"', 'mmd'].map(one => isDiagram(one))).toEqual([true, true, true, true])
    expect(['ts', '', undefined, 'mermaids'].map(one => isDiagram(one))).toEqual([false, false, false, false])
  })
})

describe('a diagram on the page', () => {
  it('shows the picture, its text on request, and a larger one', async () => {
    await put(<Diagram text={FLOW} />)
    expect(host.querySelector('img')?.getAttribute('alt')).toBe('Diagram')
    await act(async () => button('Show its text')?.click())
    expect(host.querySelector('pre')?.textContent).toBe(FLOW)
    await act(async () => button('Show the diagram')?.click())
    await act(async () => button('Open it larger')?.click())
    const large = document.querySelector('[role=dialog]')
    expect(large?.querySelector('img')).not.toBeNull()
    const width = () => Number(large?.querySelector('img')?.getAttribute('width'))
    const before = width()
    await act(async () => button('Larger')?.click())
    expect(width()).toBeGreaterThan(before)
    await act(async () => button('Close')?.click())
    expect(document.querySelector('[role=dialog]')).toBeNull()
  })

  it('shows the text and what is wrong when it can’t be drawn', async () => {
    await put(<Diagram text={'flowchart LR\n  C{{'} />)
    expect(host.querySelector('img')).toBeNull()
    expect(host.querySelector('pre')?.textContent).toContain('C{{')
    expect(host.textContent).toContain('Line 2')
  })

  it('stands where Markdown has a mermaid block, and stays text while it is being written', async () => {
    const text = `Look:\n\n\`\`\`mermaid\n${FLOW}\n\`\`\`\n\n\`\`\`ts\nlet a = 1\n\`\`\``
    await put(<MarkdownText text={text} onWeb={() => {}} />)
    expect(host.querySelectorAll('img')).toHaveLength(1)
    expect(host.querySelectorAll('pre')).toHaveLength(1)
    await put(<MarkdownText text={text} onWeb={() => {}} isWriting />)
    expect(host.querySelectorAll('img')).toHaveLength(0)
    expect(host.querySelectorAll('pre')).toHaveLength(2)
  })
})
