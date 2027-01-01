import { useEffect, useMemo, useRef, useState } from 'preact/hooks'

import type { FileRead, Place } from '../../../../../shared/files'
import { NOTE_FILE_SCHEME } from '../../../../../shared/note_attachments'
import { Diagram } from '../../../../core/widgets/diagram'
import { Dialog } from '../../../../core/widgets/dialog'
import { MarkdownText } from '../../../../core/widgets/markdown_text'
import { t } from '../../../../l10n/en'
import { byteRowsOf, BYTES_PER_ROW, sizeText } from '../../domain/bytes'
import { logCounts, logLinesOf, logShown } from '../../domain/log_lines'
import type { LogLevel } from '../../domain/log_lines'
import { readNotebook, withNewCell, withoutCell, withSource } from '../../domain/notebook'
import type { NotebookCell, Output } from '../../domain/notebook'
import { separatorOf, tableOf, withCell } from '../../domain/table'
import type { CellState, NotebookRuns } from '../state_management/notebook_runs'

type Bytes = Extract<FileRead, { kind: 'bytes' }>
const ROWS_SHOWN = 200
const LINES_SHOWN = 2_000

const More = ({ shown, all, onMore }: { shown: number; all: number; onMore: () => void }) =>
  shown >= all ? null : (
    <p class="fl-more">
      {t.code.shownOf(shown, all)}{' '}
      <button type="button" class="link-btn" onClick={onMore}>{t.code.showMore}</button>
    </p>
  )

const MIMES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', ico: 'image/x-icon', avif: 'image/avif', svg: 'image/svg+xml' }

export const PictureView = ({ path, read }: { path: string; read: FileRead }) => {
  const [size, setSize] = useState<string | null>(null)
  const [isFailed, setFailed] = useState(false)
  const mime = MIMES[path.slice(path.lastIndexOf('.') + 1).toLowerCase()] ?? 'image/png'
  const src = read.kind === 'bytes' ? `data:${mime};base64,${read.data}` : read.kind === 'text' ? `data:${mime};charset=utf-8,${encodeURIComponent(read.text)}` : ''
  // Another text or other bytes may well draw.
  useEffect(() => setFailed(false), [src])
  if (isFailed) return <p class="hint fl-pad">{t.code.noPicture}</p>

  return (
    <figure class="fl-picture">
      <img src={src} alt={path} onLoad={event => setSize(t.code.pictureSize(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight))} onError={() => setFailed(true)} />
      <figcaption>{size}{read.kind === 'bytes' && ` · ${sizeText(read.bytes)}`}</figcaption>
    </figure>
  )
}

// Shown by the browser's own reader, from a place only this window can ask.
export const PdfView = ({ place, path, stamp }: { place: Place; path: string; stamp: string }) => (
  <iframe key={stamp} class="fl-frame" title={path} src={`${NOTE_FILE_SCHEME}://folder/${encodeURIComponent(place.realm)}/${encodeURIComponent(place.questId ?? '-')}/${path.split('/').map(encodeURIComponent).join('/')}`} />
)

// A page as it would look, with its scripts off and nothing of the app in reach.
// Its rule stands before the page's own words: a picture from another computer
// would tell that computer who is looking.
const PAGE_RULE = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:">`
export const PageView = ({ path, text }: { path: string; text: string }) => <iframe class="fl-frame paper" title={t.code.previewOf(path)} sandbox="" srcdoc={`${PAGE_RULE}${text}`} />

export const MarkdownView = ({ text, onWeb, onFile }: { text: string; onWeb: (url: string) => void; onFile: (href: string) => void }) => (
  <article class="fl-markdown">
    <MarkdownText text={text} onWeb={onWeb} onLink={onFile} />
  </article>
)

export const DiagramView = ({ text }: { text: string }) => (
  <article class="fl-markdown">
    {text.trim() === '' ? <p class="hint">{t.code.emptyFile}</p> : <Diagram text={text} />}
  </article>
)

export const BytesView = ({ read }: { read: Bytes }) => {
  const [rows, setRows] = useState(ROWS_SHOWN)
  const bytes = useMemo(() => Uint8Array.from(atob(read.data), letter => letter.charCodeAt(0)), [read.data])
  const all = Math.ceil(bytes.length / BYTES_PER_ROW)

  return (
    <div class="fl-bytes">
      <p class="hint">{t.code.bytesLine(sizeText(read.bytes))}</p>
      <pre>
        {byteRowsOf(bytes, 0, rows).map(row => `${row.offset}  ${row.hex.join(' ').padEnd(BYTES_PER_ROW * 3 - 1)}  ${row.text}\n`).join('')}
      </pre>
      <More shown={Math.min(rows, all)} all={all} onMore={() => setRows(rows * 4)} />
    </div>
  )
}

const LEVELS: readonly LogLevel[] = ['error', 'warn', 'info', 'debug', 'none']

export const LogView = ({ text }: { text: string }) => {
  const [levels, setLevels] = useState<readonly LogLevel[]>([])
  const [words, setWords] = useState('')
  const [most, setMost] = useState(LINES_SHOWN)
  const lines = useMemo(() => logLinesOf(text), [text])
  const counts = useMemo(() => logCounts(lines), [lines])
  const shown = useMemo(() => logShown(lines, { levels, words }), [lines, levels, words])
  // The newest lines are what a log is opened for, so it shows its end.
  const end = shown.slice(-most)

  return (
    <div class="fl-log">
      <div class="fl-find">
        <input type="search" class="input" value={words} placeholder={t.code.logWords} aria-label={t.code.logWords} onInput={event => setWords(event.currentTarget.value)} />
        {LEVELS.filter(level => counts[level] > 0).map(level => (
          <button key={level} type="button" class={levels.includes(level) ? 'chip-btn on' : 'chip-btn'} aria-pressed={levels.includes(level)} onClick={() => setLevels(levels.includes(level) ? levels.filter(one => one !== level) : [...levels, level])}>
            {t.code.levels[level]} {counts[level]}
          </button>
        ))}
      </div>
      {shown.length === 0 && <p class="hint">{lines.length === 0 ? t.code.emptyFile : t.code.noLines}</p>}
      <More shown={end.length} all={shown.length} onMore={() => setMost(most * 4)} />
      <ol class="fl-lines">
        {end.map(line => (
          <li key={line.number} class={line.level}>
            <span>{line.number}</span>
            <code>{line.text}</code>
          </li>
        ))}
      </ol>
    </div>
  )
}

type Edits = { text: string; isReadOnly: boolean; onEdit: (text: string) => void }

// Rows and cells of a CSV. A cell is changed in place, and the rest of the
// file stays as it is, to the character.
export const TableView = ({ path, text, isReadOnly, onEdit }: Edits & { path: string }) => {
  const [rows, setRows] = useState(ROWS_SHOWN)
  // The file when the cell was entered, and as the cell left it last.
  const entered = useRef<{ text: string; now: string } | null>(null)
  // What the file is split at is told from its first row, so it isn't asked
  // again while that row is typed in here.
  const own = useRef<{ text: string; separator: ReturnType<typeof separatorOf> } | null>(null)
  const separator = own.current?.text === text ? own.current.separator : separatorOf(path, text)
  const table = useMemo(() => tableOf(text, separator), [text, separator])
  const put = (next: string) => {
    own.current = { text: next, separator }
    onEdit(next)
  }
  const columns = Array.from({ length: table.columns }, (_, i) => i)
  if (table.rows.length === 0) return <p class="hint fl-pad">{t.code.emptyFile}</p>

  return (
    <div class="fl-table">
      <table>
        <tbody>
          {table.rows.slice(0, rows).map((row, r) => (
            <tr key={r}>
              <th scope="row">{r + 1}</th>
              {columns.map(c => (
                <td key={c}>
                  <input
                    value={row[c]?.text ?? ''}
                    readOnly={isReadOnly}
                    aria-label={t.code.cell(r + 1, c + 1)}
                    title={row[c]?.text}
                    onFocus={() => { entered.current = { text, now: text } }}
                    onInput={event => {
                      const next = withCell(text, table, r, c, event.currentTarget.value)
                      entered.current = { text: entered.current?.text ?? text, now: next }
                      put(next)
                    }}
                    onKeyDown={event => {
                      if (event.key === 'Enter') event.currentTarget.blur()
                      if (event.key === 'Escape') {
                        // Not over what someone else put in the file meanwhile.
                        if (entered.current !== null && entered.current.now === text && entered.current.text !== text) put(entered.current.text)
                        event.currentTarget.blur()
                      }
                    }}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <More shown={Math.min(rows, table.rows.length)} all={table.rows.length} onMore={() => setRows(rows * 4)} />
    </div>
  )
}

const OutputView = ({ output }: { output: Output }) => {
  if (output.kind === 'text') return <pre class={output.isError ? 'fl-out error' : 'fl-out'}>{output.text}</pre>
  if (output.kind === 'image') return <img class="fl-out" src={`data:${output.mime};base64,${output.data}`} alt={t.code.outputPicture} />

  return <p class="hint">{t.code.otherOutput(output.mimes.join(', '))}</p>
}

type CellProps = { cell: NotebookCell; state: CellState | null; onRun: ((isNext: boolean) => void) | null; isReadOnly: boolean; onSource: (source: string) => void; onAdd: (kind: 'code' | 'markdown') => void; onRemove: () => void; onWeb: (url: string) => void }

const CellView = ({ cell, state, onRun, isReadOnly, onSource, onAdd, onRemove, onWeb }: CellProps) => {
  const [isWriting, setWriting] = useState(false)
  const isShownText = cell.kind === 'markdown' && !isWriting
  // As in Jupyter: Shift goes on to the next cell, and Ctrl or Command stays.
  const onKeys = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.isComposing || !(event.shiftKey || event.ctrlKey || event.metaKey)) return
    event.preventDefault()
    if (cell.kind === 'markdown') setWriting(false)
    else if (cell.kind === 'code') onRun?.(event.shiftKey)
  }

  return (
    <section class={`fl-cell ${cell.kind}${state === null ? '' : ` ${state}`}`} aria-label={t.code.cellNamed(cell.index + 1, t.code.cellKinds[cell.kind])}>
      <div class="fl-count">
        <span title={state === null ? undefined : t.code.cellStates[state]}>{cell.kind === 'code' ? `[${state === null ? (cell.count ?? ' ') : '*'}]` : ''}</span>
        {cell.kind === 'code' && onRun !== null && <button type="button" class="icon-btn fl-run" aria-label={t.code.runCell(cell.index + 1)} title={t.code.runKeys} onClick={() => onRun(false)}>▶</button>}
      </div>
      <div>
        {isShownText ? (
          <div class="fl-cell-text" onDblClick={() => !isReadOnly && setWriting(true)}>
            {cell.source === '' ? <p class="hint">{t.code.emptyCell}</p> : <MarkdownText text={cell.source} onWeb={onWeb} />}
          </div>
        ) : (
          <textarea value={cell.source} readOnly={isReadOnly} rows={Math.max(1, cell.source.split('\n').length)} spellcheck={cell.kind === 'markdown'} aria-label={t.code.cellNamed(cell.index + 1, t.code.cellKinds[cell.kind])} onInput={event => onSource(event.currentTarget.value)} onKeyDown={onKeys} />
        )}
        {cell.outputs.map((output, i) => <OutputView key={i} output={output} />)}
        {!isReadOnly && (
          <p class="fl-cell-tools">
            {cell.kind === 'markdown' && <button type="button" class="link-btn" onClick={() => setWriting(!isWriting)}>{isWriting ? t.code.doneWriting : t.code.write}</button>}
            <button type="button" class="link-btn" onClick={() => onAdd('code')}>{t.code.addCode}</button>
            <button type="button" class="link-btn" onClick={() => onAdd('markdown')}>{t.code.addText}</button>
            <button type="button" class="link-btn danger" onClick={onRemove}>{t.code.removeCell}</button>
          </p>
        )}
      </div>
    </section>
  )
}

const newCellId = () => Math.random().toString(16).slice(2, 10).padEnd(8, '0')

// A notebook to read, edit and run. Nothing in it runs by itself.
export const NotebookView = ({ place, path, text, isReadOnly, runs, onEdit, onWeb }: Edits & { place: Place; path: string; runs: NotebookRuns; onWeb: (url: string) => void }) => {
  const read = useMemo(() => readNotebook(text), [text])
  const [, redraw] = useState(0)
  useEffect(() => runs.subscribe(() => redraw(count => count + 1)), [runs])
  const [isForgetting, setForgetting] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  if (!read.ok) return <p class="hint fl-pad">{t.code.noNotebook[read.why]}</p>
  const { cells, language } = read.notebook
  const canRun = language.toLowerCase() === 'python' && !isReadOnly
  const kernel = runs.kernelOf(place, path)
  const states = runs.statesOf(place, path, text)
  const problem = runs.problemOf(place, path)
  const isBusy = states.size > 0 || kernel?.state === 'busy'
  const runOne = (index: number, isNext: boolean) => {
    void runs.run(place, path, [index])
    if (!isNext) return
    const next = box.current?.querySelectorAll<HTMLElement>('.fl-cell')[cells.findIndex(cell => cell.index === index) + 1]
    const at = next?.querySelector<HTMLElement>('textarea') ?? next?.querySelector<HTMLElement>('button')
    at?.focus()
  }

  return (
    <div class="fl-notebook" ref={box}>
      <div class="fl-kernel">
        {canRun && cells.some(cell => cell.kind === 'code') && <button type="button" class="btn" disabled={isBusy} onClick={() => void runs.run(place, path, 'all')}>{t.code.runAll}</button>}
        {isBusy && kernel !== null && kernel.state !== 'starting' && <button type="button" class="btn" onClick={() => void runs.interrupt(place, path)}>{t.code.stopCells}</button>}
        {kernel !== null && <button type="button" class="link-btn" onClick={() => setForgetting(true)}>{t.code.endPython}</button>}
        <span class="hint" role="status">{kernel === null ? (isBusy ? t.code.startingPython : t.code.notebookLine(cells.filter(cell => cell.kind === 'code').length, language, canRun)) : kernel.state === 'starting' ? t.code.startingPython : t.code.pythonLine(kernel.python ?? '', kernel.waiting.length)}</span>
      </div>
      {problem !== null && <p class="fl-problem" role="alert">{problem}</p>}
      {cells.length === 0 && !isReadOnly && <button type="button" class="btn" onClick={() => onEdit(withNewCell(text, -1, 'code', newCellId()))}>{t.code.addCode}</button>}
      {cells.map(cell => (
        <CellView key={cell.index} cell={cell} state={states.get(cell.index) ?? null} onRun={canRun ? isNext => runOne(cell.index, isNext) : null} isReadOnly={isReadOnly} onWeb={onWeb} onSource={source => onEdit(withSource(text, cell.index, source))} onAdd={kind => onEdit(withNewCell(text, cell.index, kind, newCellId()))} onRemove={() => onEdit(withoutCell(text, cell.index))} />
      ))}
      {isForgetting && (
        <Dialog title={t.code.endPythonTitle} onCancel={() => setForgetting(false)} onSubmit={() => { setForgetting(false); void runs.end(place, path) }}>
          <p>{t.code.endPythonLine}</p>
          <div class="sheet-actions">
            <button type="button" class="btn" onClick={() => setForgetting(false)}>{t.actions.cancel}</button>
            <button type="submit" class="btn primary">{t.code.endPython}</button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
