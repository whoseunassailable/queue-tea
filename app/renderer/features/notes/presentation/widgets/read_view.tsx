import type { ComponentChildren } from 'preact'
import { Marked } from 'marked'
import type { Token, Tokens } from 'marked'

import { linkPartsOf, noteTitled } from '../../../../../shared/notes'
import type { Note } from '../../../../../shared/notes'
import type { EngineApi } from '../../../../../shared/engine_api'
import { noteFilePath } from '../../../../../shared/note_attachments'
import { bookmarkUrlOf } from '../../../../../shared/note_bookmarks'
import { t } from '../../../../l10n/en'
import { isInPlay, questLineOf } from '../../domain/notes_view'
import type { QuestLine } from '../../domain/notes_view'

type Props = { engine: EngineApi; realm: string; body: string; notes: readonly Note[]; quests: Map<string, QuestLine>; isLive: boolean; onToggle: (index: number) => void; onOpenNote: (id: string) => void; onOpenQuest: (id: string) => void; onOpenLink: (url: string) => void }
import { keyLabel } from '../../../../core/domain/key_label'
import { Diagram } from '../../../../core/widgets/diagram'
import { isDiagram } from '../../../../core/widgets/draw_diagram'
import { NoteAttachment } from '../../../../core/widgets/note_attachment'
import { useOnMac } from '../../../../core/widgets/on_mac'
import { NoteBookmark } from './note_bookmark'

const CALLOUT = /^\[!(\w+)\][+-]?[ \t]*(.*)$/

// Read a whole quest link before Markdown splits the written title into tokens.
// This lexer belongs to Notes; the shared Markdown renderer keeps its defaults.
const markdown = new Marked({ extensions: [{
  name: 'quest',
  level: 'inline',
  start: text => text.indexOf('[['),
  tokenizer: text => {
    const raw = /^\[\[[^\]\n]+\]\]/.exec(text)?.[0]
    if (raw === undefined || linkPartsOf(raw)[0]?.kind !== 'quest') return undefined

    return { type: 'quest', raw }
  },
}] })

markdown.use({ extensions: [{ name: 'noteFile', level: 'inline', start: text => text.search(/!?\[\[/), tokenizer(text) {
  const found = /^(!?)\[\[([^\[\]|\n]+)(?:\|([^\]\n]*))?\]\]/.exec(text)
  if (found === null || noteFilePath(found[2]!) === null) return undefined

  return { type: 'noteFile', raw: found[0], href: found[2]!, text: found[3] || found[2]!.split('/').at(-1)!, embedded: found[1] === '!' }
} }] })

// A web link alone on its line is a bookmark card. start ends the paragraph
// above at such a line, so it needn't have a blank line before it. It looks
// only as far as the paragraph's end: scanning the whole rest of the note for
// every paragraph made a long note read 15 times slower.
const BOOKMARK_LINE = /^https?:\/\/[^\s<>]+[ \t]*(?:\n|$)/
markdown.use({ extensions: [{ name: 'bookmark', level: 'block', start(text) {
  const end = text.indexOf('\n\n')
  const found = /(?:^|\n)https?:\/\/[^\s<>]+[ \t]*(?:\n|$)/.exec(end === -1 ? text : text.slice(0, end + 1))

  return found === null ? undefined : found.index + (found[0].startsWith('\n') ? 1 : 0)
}, tokenizer(text) {
  const raw = BOOKMARK_LINE.exec(text)?.[0]
  const href = raw === undefined ? null : bookmarkUrlOf(raw)

  return href === null ? undefined : { type: 'bookmark', raw: raw!, href }
} }] })

// A note as it reads. marked only cuts the Markdown into tokens; every token
// becomes an element here, so nothing in a note is ever run as HTML: a tag in
// the text shows as the text it is.
export const ReadView = ({ engine, realm, body, notes, quests, isLive, onToggle, onOpenNote, onOpenQuest, onOpenLink }: Props) => {
  const onMac = useOnMac()
  // The boxes are numbered in the order they're drawn, which is the order
  // toggleTaskAt counts the lines in.
  let box = -1

  // A quest link shows the quest as it is now. Only one in play opens, since
  // Quests can't open a done one.
  const quest = (id: string, written: string, key: number) => {
    const line = questLineOf(quests, id)
    const said = t.notebook.questStateSaid[line.state]
    const chip = (
      <span class={`nt-state ${line.state}`} aria-hidden="true">
        {t.notebook.questState[line.state]}
      </span>
    )

    return line.title !== null && isInPlay(quests, id) ? (
      <span key={key} class="nt-md-quest">
        <button type="button" class="nt-link nt-md-wiki" aria-label={t.notebook.openQuestLink(line.title, said)} onClick={() => onOpenQuest(id)}>
          {line.title}
        </button>
        {chip}
      </span>
    ) : (
      <span key={key} class="nt-md-quest">
        <span class={line.title === null ? 'nt-md-broken' : undefined}>{line.title ?? written}</span>
        {chip}
        <span class="sr">, {said}</span>
      </span>
    )
  }

  const wiki = (text: string): ComponentChildren =>
    linkPartsOf(text).map((part, i) => {
      if (part.kind === 'text') return part.text
      if (part.kind === 'quest') return quest(part.id, part.shown, i)
      const target = noteTitled(notes, part.title)

      return target === undefined ? (
        <span key={i} class="nt-md-broken" title={t.notebook.broken(part.title)}>
          {part.shown}
        </span>
      ) : (
        <button key={i} type="button" class="nt-link nt-md-wiki" onClick={() => onOpenNote(target.id)}>
          {part.shown}
        </button>
      )
    })

  const external = (href: string, children: ComponentChildren, key: number, title = href) => (
    <a
      key={key}
      href={href}
      title={title}
      class="nt-md-link"
      onClick={event => {
        event.preventDefault()
        onOpenLink(href)
      }}
    >
      {children}
    </a>
  )

  const inline = (tokens: Token[] | undefined): ComponentChildren =>
    (tokens ?? []).map((token, i) => {
      switch (token.type) {
        case 'quest':
          return wiki(token.raw)
        case 'text':
          return 'tokens' in token && token.tokens !== undefined ? inline(token.tokens) : wiki(token.text)
        case 'escape':
          return token.text
        case 'strong':
          return <strong key={i}>{inline(token.tokens)}</strong>
        case 'em':
          return <em key={i}>{inline(token.tokens)}</em>
        case 'del':
          return <del key={i}>{inline(token.tokens)}</del>
        case 'codespan':
          return <code key={i}>{token.text}</code>
        case 'br':
          return <br key={i} />
        case 'link':
          if (noteFilePath(token.href) !== null) return <NoteAttachment key={`${realm}:${token.href}:${i}`} engine={engine} realm={realm} path={token.href} name={token.text} embedded={false} />
          return external(token.href, inline(token.tokens), i)
        case 'image':
          if (noteFilePath(token.href) !== null) return <NoteAttachment key={`${realm}:${token.href}:${i}`} engine={engine} realm={realm} path={token.href} name={token.text || t.notebook.image} embedded />
          return external(token.href, `🖼 ${token.text === '' ? t.notebook.image : token.text}`, i)
        case 'noteFile':
          if (!token.embedded && noteTitled(notes, token.href.split('#')[0]) !== undefined) return wiki(token.raw)
          return <NoteAttachment key={`${realm}:${token.href}:${i}`} engine={engine} realm={realm} path={token.href} name={token.text} embedded={token.embedded} />
        case 'checkbox':
          return null
        default:
          return token.raw
      }
    })

  const item = (entry: Tokens.ListItem, i: number) => {
    if (!entry.task) return <li key={i}>{blocks(entry.tokens)}</li>
    box += 1
    const index = box

    return (
      <li key={i} class="nt-md-task">
        <input type="checkbox" checked={entry.checked === true} disabled={!isLive} aria-label={t.notebook.taskBox(entry.text.split('\n')[0]!)} onChange={() => onToggle(index)} />
        <div>{blocks(entry.tokens)}</div>
      </li>
    )
  }

  const callout = (quote: Tokens.Blockquote, i: number) => {
    const [first, ...rest] = quote.text.split('\n')
    const found = CALLOUT.exec(first ?? '')
    if (found === null) return <blockquote key={i}>{blocks(quote.tokens)}</blockquote>
    const kind = found[1]!.toLowerCase()

    return (
      <aside key={i} class={`nt-md-callout ${kind}`} aria-label={found[2] || kind}>
        <p class="nt-md-callout-title">{found[2] === '' ? kind.charAt(0).toUpperCase() + kind.slice(1) : wiki(found[2]!)}</p>
        {blocks(markdown.lexer(rest.join('\n')))}
      </aside>
    )
  }

  // marked reads a list item's or a quote's contents as blocks of their own, so
  // only the note's top level knows a lone link there is a bookmark.
  const blocks = (tokens: Token[] | undefined, isTop = false): ComponentChildren =>
    (tokens ?? []).map((token, i) => {
      switch (token.type) {
        case 'space':
        case 'def':
        case 'checkbox':
          return null
        case 'heading': {
          const Heading = `h${Math.min(6, token.depth + 1)}` as 'h2'

          return (
            <Heading key={i} class="nt-md-h" data-depth={token.depth}>
              {inline(token.tokens)}
            </Heading>
          )
        }
        case 'paragraph':
          return <p key={i}>{inline(token.tokens)}</p>
        case 'bookmark':
          return isTop ? <NoteBookmark key={`${token.href}:${i}`} engine={engine} url={token.href} onOpenLink={onOpenLink} /> : external(token.href, token.href, i)
        case 'text':
          return 'tokens' in token && token.tokens !== undefined ? <span key={i}>{inline(token.tokens)}</span> : <span key={i}>{wiki(token.text)}</span>
        case 'code':
          return isDiagram((token as Tokens.Code).lang) ? (
            <Diagram key={i} text={token.text} />
          ) : (
            <pre key={i} class="nt-md-code">
              <code>{token.text}</code>
            </pre>
          )
        case 'blockquote':
          return callout(token as Tokens.Blockquote, i)
        case 'list': {
          const list = token as Tokens.List
          const items = list.items.map(item)

          return list.ordered ? (
            <ol key={i} start={typeof list.start === 'number' ? list.start : undefined}>
              {items}
            </ol>
          ) : (
            <ul key={i}>{items}</ul>
          )
        }
        case 'table': {
          const table = token as Tokens.Table

          return (
            <div key={i} class="nt-md-table">
              <table>
                <thead>
                  <tr>
                    {table.header.map((cell, c) => (
                      <th key={c} style={{ textAlign: table.align[c] ?? undefined }}>
                        {inline(cell.tokens)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row, r) => (
                    <tr key={r}>
                      {row.map((cell, c) => (
                        <td key={c} style={{ textAlign: table.align[c] ?? undefined }}>
                          {inline(cell.tokens)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        case 'hr':
          return <hr key={i} />
        // Raw HTML is shown as the text it is, never run.
        case 'html':
          return (
            <p key={i} class="nt-md-raw">
              {token.raw}
            </p>
          )
        default:
          return <p key={i}>{token.raw}</p>
      }
    })

  const tokens = markdown.lexer(body)

  return <article class="nt-read">{body.trim() === '' ? <p class="hint">{keyLabel(t.notebook.readEmpty, onMac)}</p> : blocks(tokens, true)}</article>
}
