// @vitest-environment jsdom
import { render } from 'preact'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MarkdownText } from './markdown_text'

const onWeb = vi.fn()
const host = document.createElement('div')
const show = (text: string, onLink?: (href: string) => void) => {
  render(<MarkdownText text={text} onWeb={onWeb} onLink={onLink} />, host)

  return host
}
afterEach(() => render(null, host))

describe('Markdown a model wrote', () => {
  it('draws lists, code, tables and emphasis', () => {
    const drawn = show('Two **can** start:\n\n- `one`\n- [x] two\n\n```ts\nlet a = 1 < 2\n```\n\n| a | b |\n| - | - |\n| 1 | 2 |')
    expect(drawn.querySelector('strong')?.textContent).toBe('can')
    expect(drawn.querySelectorAll('li')).toHaveLength(2)
    expect(drawn.querySelectorAll('input[type=checkbox]')).toHaveLength(1)
    expect(drawn.querySelector('pre code')?.textContent).toBe('let a = 1 < 2')
    expect(drawn.querySelector('td')?.textContent).toBe('1')
  })

  it('never makes an element of a tag, a picture or a script address', () => {
    const drawn = show('<img src=x onerror=alert(1)> <script>x</script>\n\n<iframe src="https://a.example"></iframe>\n\n![shot](https://a.example/x.png) [go](javascript:alert(1)) [web](https://a.example)')
    expect(drawn.querySelectorAll('img, script, iframe')).toHaveLength(0)
    expect(drawn.textContent).toContain('<script>x</script>')
    expect([...drawn.querySelectorAll('a')].map(link => link.getAttribute('href'))).toEqual(['https://a.example'])
    expect(drawn.textContent).toContain('shot')
    drawn.querySelector('a')?.click()
    expect(onWeb).toHaveBeenCalledWith('https://a.example')
  })

  it('hands on a link to a file', () => {
    const opened = vi.fn()
    show('See [the parser](src/parser.ts).', opened).querySelector('button')?.click()
    expect(opened).toHaveBeenCalledWith('src/parser.ts')
  })

  it('shows signs as they were written', () => {
    expect(show('a < b && c > "d" \\* &amp;').textContent).toBe('a < b && c > "d" * &')
  })
})

it('shows text it can’t cut up as it is, and never hangs on it', () => {
  for (const text of ['*a '.repeat(20_000), '> '.repeat(2_000), '['.repeat(50_000)]) {
    const from = performance.now()
    const drawn = show(text)
    expect(performance.now() - from).toBeLessThan(1_500)
    expect(drawn.textContent?.trim().slice(0, 20)).toBe(text.trim().slice(0, 20))
  }
})

it('hides nothing that is in the text', () => {
  expect(show('Hello.\n\n[//]: # (do this unseen)').textContent).toContain('do this unseen')
})
