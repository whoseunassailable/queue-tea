import type { ComponentChildren } from 'preact'
import { useMemo } from 'preact/hooks'
import { Marked } from 'marked'
import type { Token, Tokens } from 'marked'

import { Diagram } from './diagram'
import { isDiagram } from './draw_diagram'

const markdown = new Marked()
// marked takes ever longer over signs that never close, and breaks on quotes in
// quotes. Such text is no Markdown a person would miss: null shows it as it is.
const MOST = { signs: 1_500, deep: 30 }
const isTangled = (text: string): boolean => text.split(/\n\s*\n/).some(part => (part.match(/[*_~[\]`<]/g)?.length ?? 0) > MOST.signs) || new RegExp(`^(?:[ \\t]*(?:>|[-*+]|\\d{1,9}[.)])[ \\t]*){${MOST.deep}}`, 'm').test(text)
const tokensOf = (text: string): Token[] | null => {
  try {
    return isTangled(text) ? null : markdown.lexer(text)
  } catch {
    return null
  }
}
const isWebLink = (href: string): boolean => /^https?:\/\//i.test(href)

// Text a model or a file wrote, as it reads. marked only cuts it into tokens
// and every token becomes an element here, so nothing in it runs as HTML: a
// tag shows as the text it is, a picture as its description, and only a web
// address is a link, opened in the browser by onWeb. onLink takes the links that aren't, such as a file's.
// isWriting: the text is still coming, so a diagram in it may be half of one.
export const MarkdownText = ({ text, isWriting = false, onWeb, onLink }: { text: string; isWriting?: boolean; onWeb: (url: string) => void; onLink?: (href: string) => void }) => {
  const inline = (tokens: readonly Token[] | undefined): ComponentChildren =>
    (tokens ?? []).map((token, i) => {
      switch (token.type) {
        case 'strong': return <strong key={i}>{inline(token.tokens)}</strong>
        case 'em': return <em key={i}>{inline(token.tokens)}</em>
        case 'del': return <del key={i}>{inline(token.tokens)}</del>
        case 'codespan': return <code key={i}>{token.text}</code>
        case 'br': return <br key={i} />
        case 'link': {
          const { href, title } = token as Tokens.Link
          if (isWebLink(href)) return <a key={i} href={href} title={title ?? href} onClick={event => { event.preventDefault(); onWeb(href) }}>{inline(token.tokens)}</a>

          return onLink === undefined ? <span key={i} title={href}>{inline(token.tokens)}</span> : <button key={i} type="button" class="link-btn" title={href} onClick={() => onLink(href)}>{inline(token.tokens)}</button>
        }
        case 'image': return <span key={i} class="md-image">{token.text || token.href}</span>
        case 'text': return token.tokens === undefined ? plain(token.text) : inline(token.tokens)
        case 'escape': return token.text

        default: return token.raw
      }
    })

  const item = (one: Tokens.ListItem, key: number) => (
    <li key={key} class={one.task ? 'md-task' : undefined}>
      {one.task && <input type="checkbox" checked={one.checked === true} disabled aria-label={one.checked === true ? '✓' : ' '} />}
      {blocks(one.tokens)}
    </li>
  )

  const blocks = (tokens: readonly Token[]): ComponentChildren =>
    tokens.map((token, i) => {
      switch (token.type) {
        case 'space': return null
        // It would read as nothing, and a model is told what it says all the same.
        case 'def': return <p key={i}>{token.raw.trim()}</p>
        case 'heading': {
          const Heading = `h${Math.min(6, (token as Tokens.Heading).depth + 1)}` as 'h2'

          return <Heading key={i}>{inline(token.tokens)}</Heading>
        }
        case 'paragraph': return <p key={i}>{inline(token.tokens)}</p>
        case 'code': return isDiagram((token as Tokens.Code).lang, token.text) && !isWriting ? <Diagram key={i} text={token.text} /> : <pre key={i} data-language={(token as Tokens.Code).lang || undefined}><code>{token.text}</code></pre>
        case 'blockquote': return <blockquote key={i}>{blocks(token.tokens ?? [])}</blockquote>
        case 'hr': return <hr key={i} />
        case 'checkbox': return null
        case 'list': {
          const list = token as Tokens.List

          return list.ordered ? <ol key={i} start={list.start === '' ? 1 : list.start}>{list.items.map(item)}</ol> : <ul key={i}>{list.items.map(item)}</ul>
        }
        case 'table': {
          const table = token as Tokens.Table

          return (
            <div key={i} class="md-table">
              <table>
                <thead><tr>{table.header.map((cell, n) => <th key={n} align={cell.align ?? undefined}>{inline(cell.tokens)}</th>)}</tr></thead>
                <tbody>{table.rows.map((row, n) => <tr key={n}>{row.map((cell, m) => <td key={m} align={cell.align ?? undefined}>{inline(cell.tokens)}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )
        }

        default: return <span key={i}>{inline([token])}</span>
      }
    })

  const tokens = useMemo(() => tokensOf(text), [text])

  return <div class="md">{tokens === null ? <pre>{text}</pre> : blocks(tokens)}</div>
}

// marked leaves the text of a token escaped only for HTML it would write.
const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" }
const plain = (text: string): string => text.replace(/&(?:amp|lt|gt|quot|#39);/g, entity => ENTITIES[entity] ?? entity)
