import type { EngineApi } from '../../../../../shared/engine_api'
import { Failed, Loading } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import type { EditorEvents } from '../../data/monaco'
import { sizeText } from '../../domain/bytes'
import { typeOf } from '../../domain/file_kind'
import type { FileKind } from '../../domain/file_kind'
import type { Doc, FileStore } from '../state_management/file_store'
import type { NotebookRuns } from '../state_management/notebook_runs'
import { neighboursOf, usesOf } from '../state_management/neighbours'
import { CodeEditor } from './code_editor'
import type { Order, Spot } from './code_editor'
import { BytesView, DiagramView, LogView, MarkdownView, NotebookView, PageView, PdfView, PictureView, TableView } from './other_views'

export type Look = 'text' | 'view'
// Which files have a look of their own beside their text, and which of the
// two they open in.
const FIRST_LOOK: Partial<Record<FileKind, Look>> = { markdown: 'text', page: 'text', image: 'view', table: 'view', notebook: 'view', log: 'view', diagram: 'view' }
export const hasViews = (doc: Doc): boolean => doc.read?.kind === 'text' && FIRST_LOOK[typeOf(doc.path).kind] !== undefined
export const lookOf = (path: string, picked: Look | undefined): Look => picked ?? FIRST_LOOK[typeOf(path).kind] ?? 'text'

type Props = { engine: EngineApi; store: FileStore; runs: NotebookRuns; doc: Doc; look: Look; spot: Spot | null; order: Order | null; onOrder: () => void; on: Omit<EditorEvents, 'onAsk' | 'onUses' | 'onTell'>; onSpot: () => void; onFile: (href: string) => void; onProblem: (message: string) => void }

// One open file, drawn by what it is. A look starts anew with each file: what
// was opened or went wrong in one says nothing about the next. The editor
// stays, and keeps each file's place itself.
export const FileView = ({ engine, store, runs, doc, look, spot, order, onOrder, on, onSpot, onFile, onProblem }: Props) => {
  const { path, read } = doc
  const { kind, language } = typeOf(path)
  const web = (url: string) => void engine.openLink(url).then(answer => !answer.ok && onProblem(answer.error.message), () => onProblem(t.failed.noAnswer))
  if (doc.status === 'loading') return <Loading line={t.code.readingFile} />
  if (doc.status === 'failed' || read === null) return <Failed message={doc.message ?? t.failed.noAnswer} onRetry={() => store.retry(path)} />
  if (read.kind === 'tooBig') return <p class="hint fl-pad">{t.code.tooBig(sizeText(read.bytes))}</p>
  if (read.kind === 'bytes') return kind === 'image' ? <PictureView key={path} path={path} read={read} /> : kind === 'pdf' ? <PdfView key={path} place={store.place} path={path} stamp={read.stamp} /> : <BytesView key={path} read={read} />
  if (look === 'view') {
    const edits = { text: doc.text, isReadOnly: read.isReadOnly, onEdit: (text: string) => on.onEdit(path, text) }
    if (kind === 'markdown') return <MarkdownView key={path} text={doc.text} onWeb={web} onFile={onFile} />
    if (kind === 'diagram') return <DiagramView key={path} text={doc.text} />
    if (kind === 'page') return <PageView key={path} path={path} text={doc.text} />
    if (kind === 'image') return <PictureView key={path} path={path} read={{ ...read, text: doc.text }} />
    if (kind === 'table') return <TableView key={path} path={path} {...edits} />
    if (kind === 'notebook') return <NotebookView key={path} place={store.place} path={path} runs={runs} {...edits} onWeb={web} />
    if (kind === 'log') return <LogView key={path} text={doc.text} />
  }

  return <CodeEditor engine={engine} place={store.place} doc={{ path, text: doc.text, rev: doc.rev, language, isReadOnly: read.isReadOnly }} spot={spot} order={order} onOrder={onOrder} on={on} onSpot={onSpot} savedAs={doc.stamp} neighbours={() => neighboursOf(engine, store.place, path, doc.text)} uses={(from, name) => usesOf(engine, store.place, from, name)} onProblem={onProblem} />
}
