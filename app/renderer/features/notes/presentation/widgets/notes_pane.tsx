import { useEffect, useMemo, useState } from 'preact/hooks'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { Note } from '../../../../../shared/notes'
import { ask } from '../../../../core/api/engine_client'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { useOnMac } from '../../../../core/widgets/on_mac'
import { Failed, Loading } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { captureOf, changeOf, localDay, matches, toggleTaskAt, whenOf } from '../../domain/notes_view'
import type { QuestLine } from '../../domain/notes_view'
import { ReadView } from './read_view'
import '../notes.css'

type Props = { engine: EngineApi; realm: string; quests: Map<string, QuestLine>; opened: string | null; onOpened: (id: string | null) => void; onWholePage: (id: string | null) => void; onOpenQuest: (id: string) => void; onWeb: (url: string) => void }
const DAY = 86_400_000
const SHOWN = 100

const newestFirst = (a: Note, b: Note): number => Number(b.isPinned) - Number(a.isPinned) || b.updated.localeCompare(a.updated)

// The realm's notes beside its chat: find one, read it, tick a line, jot an
// idea. Writing at length stays on the Notes page, one click away.
export const NotesPane = ({ engine, realm, quests, opened, onOpened, onWholePage, onOpenQuest, onWeb }: Props) => {
  const onMac = useOnMac()
  const read = useEngineRead(engine, () => engine.readNotes(realm), [realm])
  const [query, setQuery] = useState('')
  const [idea, setIdea] = useState('')
  const [isBusy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const all = read.load.status === 'ready' ? read.load.data.notes : []
  const found = useMemo(() => all.filter(note => !note.isArchived && matches(note, query)).sort(newestFirst), [all, query])
  const note = all.find(one => one.id === opened) ?? null
  useEffect(() => setProblem(null), [opened])
  if (read.load.status === 'loading') return <Loading line={t.realm.readingNotes} />
  if (read.load.status === 'failed') return <Failed message={read.load.message} onRetry={read.retry} />

  const jot = async () => {
    const input = captureOf(idea)
    if (isBusy) return
    if (input === null) return setProblem(t.notebook.captureEmpty)
    setBusy(true)
    setProblem(null)
    const answer = await ask(engine, () => engine.createNote(realm, input))
    setBusy(false)
    // The words stay in the box until they are kept somewhere.
    if (!answer.ok) return setProblem(answer.message)
    setIdea('')
    read.adopt(answer.data.view)
  }
  const tick = async (index: number) => {
    if (note === null || isBusy) return
    setBusy(true)
    setProblem(null)
    const answer = await ask(engine, () => engine.saveNote(realm, note.id, { ...changeOf(note), body: toggleTaskAt(note.body, index) }, note.stamp))
    setBusy(false)
    if (!answer.ok) return setProblem(answer.message)
    if (answer.data.kind === 'saved') return read.adopt(answer.data.view)
    setProblem(t.realm.noteChanged)
    read.refresh()
  }
  const failure = problem === null ? null : <p class="field-error" role="alert">{problem}</p>

  if (note !== null) {
    return (
      <section class="np" aria-label={note.title}>
        <header class="np-head">
          <button type="button" class="link-btn" onClick={() => onOpened(null)}>‹ {t.realm.allNotes}</button>
          <span class="grow" />
          <button type="button" class="link-btn" onClick={() => onWholePage(note.id)}>{t.realm.editNote}</button>
        </header>
        <h2>{note.title}</h2>
        {failure}
        <div class="np-body">
          {note.body.trim() === '' ? <p class="hint">{t.realm.noteEmpty}</p> : <ReadView engine={engine} realm={realm} body={note.body} notes={all} quests={quests} isLive={!note.isArchived && !isBusy} onToggle={index => void tick(index)} onOpenNote={onOpened} onOpenQuest={onOpenQuest} onOpenLink={onWeb} />}
        </div>
      </section>
    )
  }
  const [today, yesterday] = [localDay(new Date()), localDay(new Date(Date.now() - DAY))]

  return (
    <section class="np" aria-label={t.realm.columns.notes}>
      <form class="np-jot" onSubmit={event => { event.preventDefault(); void jot() }}>
        <input class="input" aria-label={t.notebook.capture} placeholder={t.notebook.capturePlaceholder(onMac)} value={idea} disabled={isBusy} aria-invalid={problem !== null} onInput={event => setIdea(event.currentTarget.value)} />
      </form>
      {failure}
      {all.length > 0 && <input class="input" type="search" aria-label={t.realm.findNote} placeholder={t.realm.findNote} value={query} onInput={event => setQuery(event.currentTarget.value)} />}
      {read.note !== null && <p class="hint" role="status">{read.note}</p>}
      {found.length === 0 ? (
        <p class="hint">{all.some(one => !one.isArchived) ? t.realm.noNoteFound : t.realm.noNotes}</p>
      ) : (
        <ul class="np-list">
          {found.slice(0, SHOWN).map(one => (
            <li key={one.id}>
              <button type="button" onClick={() => onOpened(one.id)}>
                <b>{one.title}</b>
                <span>{[one.isPinned ? t.realm.pinned : one.folder, whenOf(one.updated, today, yesterday)].filter(word => word !== '').join(' · ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {found.length > SHOWN && <p class="hint">{t.code.shownOf(SHOWN, found.length)}</p>}
      <button type="button" class="link-btn" onClick={() => onWholePage(null)}>{t.realm.notesPage}</button>
    </section>
  )
}
