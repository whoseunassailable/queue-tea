import { useRef, useState } from 'preact/hooks'

import type { Book, BookInput, EngineApi, LibraryView } from '../../../../../shared/engine_api'
import { ask } from '../../../../core/api/engine_client'
import type { Answer } from '../../../../core/api/engine_client'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { Dialog } from '../../../../core/widgets/dialog'
import { PageHeader } from '../../../../core/widgets/page_header'
import { ReadView } from '../../../../core/widgets/read_view'
import { ActionLine, Empty } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { AddBookSheet } from '../widgets/add_book_sheet'
import { BookCard } from '../widgets/book_card'
import type { ShelfActions } from '../widgets/book_card'

const RemoveBook = ({ book, onRemove, onClose }: { book: Book; onRemove: (book: Book) => Promise<Answer<unknown>>; onClose: () => void }) => {
  const [failure, setFailure] = useState<string | null>(null)
  const isSending = useRef(false)

  const submit = async () => {
    if (isSending.current) return
    isSending.current = true
    const answer = await onRemove(book)
    isSending.current = false
    if (answer.ok) onClose()
    else setFailure(answer.message)
  }

  return (
    <Dialog title={t.library.removeTitle(book.title)} onCancel={onClose} onSubmit={() => void submit()}>
      <p class="form-line">{t.library.removeLine}</p>
      {failure !== null && (
        <p class="form-banner" role="alert">
          {failure}
        </p>
      )}
      <div class="sheet-actions">
        <button type="button" class="btn" onClick={onClose}>
          {t.actions.cancel}
        </button>
        <button type="submit" class="btn primary">
          {t.library.removeIt}
        </button>
      </div>
    </Dialog>
  )
}

const FinishedBook = ({ book, onRemove }: { book: Book; onRemove: (book: Book) => void }) => (
  <div class="set-row">
    <span>
      <span class="book-done">{book.title}</span>
      {book.author !== null && <span class="sub"> · {book.author}</span>}
    </span>
    <span class="val">{t.library.finishedOn(t.library.day(book.finished ?? book.started), book.totalPages)}</span>
    <button type="button" class="chip-btn" aria-label={t.library.remove(book.title)} onClick={() => onRemove(book)}>
      {t.library.removeShort}
    </button>
  </div>
)

const isEmpty = (view: LibraryView): boolean => view.reading.length === 0 && view.finished.length === 0

// Beside the title, after the realms, once there's a book: what's finished, and the pace.
const Stats = ({ view }: { view: LibraryView }) => (
  <>
    <span>{t.library.stats(view.finishedCount, view.pagesRead)}</span>
    {' · '}
    <span>{t.library.pace(view.pagesToday, view.pagesThisWeek)}</span>
  </>
)

const AddBook = ({ onAdd }: { onAdd: () => void }) => (
  <button type="button" class="btn primary" onClick={onAdd}>
    {t.library.add}
  </button>
)

const Shelf = ({ view, actions, onAdd }: { view: LibraryView; actions: ShelfActions; onAdd: () => void }) => {
  if (isEmpty(view)) {
    return (
      <Empty isSlot title={t.library.emptyTitle} line={<ActionLine parts={t.library.emptyLine} />}>
        <AddBook onAdd={onAdd} />
      </Empty>
    )
  }

  return (
    <>
      <section class="panel panel-pad" aria-labelledby="lib-reading">
        <div class="sec-row">
          <h2 id="lib-reading">{t.library.reading}</h2>
        </div>
        {view.reading.length === 0 && <p class="hint">{t.library.noneReading}</p>}
        <div class="shelf">
          {view.reading.map(book => (
            <BookCard key={book.id} book={book} actions={actions} />
          ))}
        </div>
      </section>
      <section class="panel panel-pad" aria-labelledby="lib-finished">
        <div class="sec-row">
          <h2 id="lib-finished">{t.library.finished}</h2>
        </div>
        {view.finished.length === 0 && <p class="hint">{t.library.noneFinished}</p>}
        {view.finished.map(book => (
          <FinishedBook key={book.id} book={book} onRemove={actions.onRemove} />
        ))}
      </section>
    </>
  )
}

// Your reading, which belongs to no realm, so this page doesn't wait for one.
export const LibraryPage = ({ engine }: { engine: EngineApi }) => {
  const read = useEngineRead(engine, () => engine.readLibrary(), [])
  const [isAdding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<Book | null>(null)

  // An empty shelf has the button under its text, so the header leaves it out.
  const hasNoBooks = read.load.status === 'ready' && isEmpty(read.load.data)
  const add = () => setAdding(true)

  const change = async (call: () => ReturnType<EngineApi['readLibrary']>): Promise<Answer<LibraryView>> => {
    const answer = await ask(engine, call)
    if (answer.ok) read.adopt(answer.data)

    return answer
  }
  const actions: ShelfActions = {
    onPage: (book, page) => change(() => engine.setBookPage(book.id, page)),
    onFinish: book => change(() => engine.finishBook(book.id)),
    onRemove: setRemoving,
  }

  return (
    <main class="page lib">
      <PageHeader
        title={t.library.title}
        meta={
          <>
            {t.pageMeta.acrossRealms}
            {read.load.status === 'ready' && !isEmpty(read.load.data) && (
              <>
                {' · '}
                <Stats view={read.load.data} />
              </>
            )}
          </>
        }
        actions={!hasNoBooks && <AddBook onAdd={add} />}
      />
      <ReadView read={read} line={t.loading.library}>
        {view => <Shelf view={view} actions={actions} onAdd={add} />}
      </ReadView>
      {isAdding && <AddBookSheet onAdd={(book: BookInput) => change(() => engine.addBook(book))} onClose={() => setAdding(false)} />}
      {removing !== null && <RemoveBook book={removing} onRemove={book => change(() => engine.removeBook(book.id))} onClose={() => setRemoving(null)} />}
    </main>
  )
}
