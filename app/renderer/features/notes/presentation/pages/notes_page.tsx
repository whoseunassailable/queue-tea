import { useEffect, useMemo, useRef, useState } from 'preact/hooks'

import type { EngineApi, ProjectView, Reply } from '../../../../../shared/engine_api'
import { useKept } from '../../../../core/api/use_kept'
import { backlinksOf, DAILY_TEMPLATE, INBOX, JOURNAL, NOTES_FOLDER, noteTitled } from '../../../../../shared/notes'
import type { Note, NoteChange, NoteFiled, NoteInput, NotesView } from '../../../../../shared/notes'
import { ask } from '../../../../core/api/engine_client'
import type { Answer } from '../../../../core/api/engine_client'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { DETAIL_FLOATS_BELOW, DETAIL_IS_PAGE_BELOW, NEW_NOTE_SHORTCUT } from '../../../../core/constants/constants'
import { isCommand } from '../../../../core/domain/command_key'
import { keyLabel } from '../../../../core/domain/key_label'
import { Dialog } from '../../../../core/widgets/dialog'
import { Field } from '../../../../core/widgets/field'
import { useKeptState } from '../../../../core/widgets/kept_state'
import { useOnMac } from '../../../../core/widgets/on_mac'
import { PageHeader } from '../../../../core/widgets/page_header'
import { ShowInFinder } from '../../../../core/widgets/show_in_finder'
import { ActionLine, Empty, Failed, Loading, Spinner } from '../../../../core/widgets/states'
import { useWindowKeys } from '../../../../core/widgets/window_keys'
import { FoldMark } from '../../../../core/widgets/fold_mark'
import { useWindowWidth } from '../../../../core/widgets/window_width'
import { t } from '../../../../l10n/en'
import type { ReadableView } from '../../../workspace/state_management/workspace_store'
import { dayName } from '../../../../core/domain/format'
import { byName, captureOf, dailyBodyOf, dayError, folderKeyOf, folderNameError, folderPageOf, foldersOf, isDay, journalOf, localDay, questLinesOf, whenOf } from '../../domain/notes_view'
import { heldEdits, holdEdits } from '../state_management/held_edits'
import { useNotesAsks } from '../state_management/notes_asks'
import { useBrewDrag } from '../state_management/brew_drag'
import { useBrewMood } from '../state_management/brew_mood'
import { BrewExplorer } from '../widgets/brew_explorer'
import { useNotesBackup } from '../widgets/notes_backup'
import { NoteWorkspace } from '../widgets/note_workspace'
import type { Layout, NoteActions, NoteMode } from '../widgets/note_workspace'
import type { GraphSettings } from '../widgets/note_graph_view'
import { GRAPH_START, keptStart } from '../widgets/note_graph_view'
import { canvasKeptStart, NoteCanvasView } from '../widgets/note_canvas_view'
import '../notes.css'

const DeleteNote = ({ note, linkedFrom, onDelete, onClose }: { note: Note; linkedFrom: string[]; onDelete: (note: Note) => Promise<Answer<unknown>>; onClose: () => void }) => {
  const [failure, setFailure] = useState<string | null>(null)
  const isSending = useRef(false)
  const submit = async () => {
    if (isSending.current) return
    isSending.current = true
    const answer = await onDelete(note)
    isSending.current = false
    if (answer.ok) onClose()
    else setFailure(answer.message)
  }

  return (
    <Dialog title={t.notebook.deleteTitle(note.title)} onCancel={onClose} onSubmit={() => void submit()}>
      <p class="form-line">{t.notebook.deleteLine}</p>
      {linkedFrom.length > 0 && <p class="hint">{t.notebook.linkedFrom(linkedFrom)}</p>}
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
          {t.notebook.deleteIt}
        </button>
      </div>
    </Dialog>
  )
}

// Gives every note in a folder a new name. onRename says why it failed, or null.
const RenameFolder = ({ folder, onRename, onClose }: { folder: string; onRename: (to: string) => Promise<string | null>; onClose: () => void }) => {
  const [name, setName] = useState(folder)
  const [error, setError] = useState<string | undefined>(undefined)
  const [failure, setFailure] = useState<string | null>(null)
  const [isSending, setSending] = useState(false)
  const check = () => {
    const found = folderNameError(name)
    setError(found)

    return found === undefined
  }
  const submit = async () => {
    if (isSending || !check()) return
    if (name.trim() === folder) return onClose()
    setSending(true)
    const failed = await onRename(name.trim())
    setSending(false)
    if (failed === null) onClose()
    else setFailure(failed)
  }

  return (
    <Dialog title={t.notebook.renameTitle(folder)} onCancel={onClose} onSubmit={() => void submit()}>
      <p class="form-line">{t.notebook.renameLine}</p>
      <Field label={t.notebook.folderName} isRequired value={name} error={error} onInput={setName} onBlur={check} />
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
          {isSending ? (
            <>
              <Spinner /> {t.notebook.renaming}
            </>
          ) : (
            t.notebook.renameIt
          )}
        </button>
      </div>
    </Dialog>
  )
}

type Props = { engine: EngineApi; realm: ReadableView; isCovered: boolean; onProject: (view: ProjectView) => void; onOpenQuest: (id: string) => void; onSay: (text: string, tone?: 'success' | 'error') => void }

const NONE_FOLDED: ReadonlySet<string> = new Set()

const layoutOf = (width: number): Layout => (width < DETAIL_IS_PAGE_BELOW ? 'narrow' : width < DETAIL_FLOATS_BELOW ? 'mid' : 'wide')

// Moves focus to the note row before or after the focused one.
const stepRows = (list: HTMLElement, by: number) => {
  const rows = [...list.querySelectorAll<HTMLButtonElement>('.nt-item')]
  const at = rows.indexOf(document.activeElement as HTMLButtonElement)
  rows[Math.max(0, Math.min(rows.length - 1, at + by))]?.focus()
}

// A realm's notes: the list on the left, the open note beside it. The notes
// are the realm's own, kept outside its repository; quests filed from them go
// into this realm's queue.
export const NotesPage = ({ engine, realm, isCovered, onProject, onOpenQuest, onSay }: Props) => {
  const onMac = useOnMac()
  const read = useEngineRead(engine, () => engine.readNotes(realm.key), [realm.key])
  const [openId, setOpenId] = useKept<string | null>(engine, `open note ${realm.key}`, null)
  const [newId, setNewId] = useState<string | null>(null)
  const [brewId, setBrewId] = useState<string | null>(null)
  const brewMood = useBrewMood()
  const brewDrag = useBrewDrag(realm.key, () => brewMood.react('confused'))
  const [page, setPage] = useState(0)
  const [query, setQueryValue] = useState('')
  const setQuery = (value: string) => {
    setQueryValue(value)
    setPage(0)
  }
  const [capture, setCapture] = useKept(engine, `idea ${realm.key}`, '')
  // Which notes the list shows: the folders, the archived ones or the journal's days.
  const [shown, setShownValue] = useState<'notes' | 'archived' | 'journal'>('notes')
  const setShown = (value: typeof shown | ((was: typeof shown) => typeof shown)) => {
    setShownValue(value)
    setPage(0)
  }
  const isArchivedView = shown === 'archived'
  const [day, setDay] = useState(() => localDay(new Date()))
  const [dayFault, setDayFault] = useState<string | undefined>(undefined)
  const [failure, setFailure] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Note | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const backup = useNotesBackup({ engine, realm: realm.key, onView: read.adopt, onRefresh: read.refresh })
  const [captureError, setCaptureError] = useState<string | null>(null)
  const [folded, setFolded] = useKeptState(`notes/folded/${realm.key}`, NONE_FOLDED)
  const [isDrawerOpen, setDrawerOpen] = useState(false)
  const [showFailure, setShowFailure] = useState<string | null>(null)
  // Write, Read or Graph, and the graph's settings, kept as you move between notes.
  const [mode, setMode] = useState<NoteMode>('write')
  const [graph, setGraph] = useState<GraphSettings>(GRAPH_START)
  // The whole realm's map, kept across notes (App remounts the page per realm).
  const kept = useRef(keptStart())
  // The canvas shows in place of the open note until a note is picked.
  const [isBoard, setBoard] = useState(false)
  const canvasKept = useRef(canvasKeptStart())
  // Edits that couldn't be saved yet, by note, kept while another note is open.
  const [held, setHeld] = useState(() => heldEdits(engine, realm.key))
  const isGone = useRef(false)
  useEffect(() => () => void (isGone.current = true), [])
  const search = useRef<HTMLInputElement>(null)
  const captureBox = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLElement>(null)
  // Which field the drawer puts the cursor in when it opens, or the open
  // note's row, when Esc leaves the note for the list.
  const drawerFocus = useRef<'capture' | 'search' | 'row'>('capture')
  const saveOpen = useRef<(() => Promise<boolean>) | null>(null)
  const layout = layoutOf(useWindowWidth())
  const quests = useMemo(() => questLinesOf(realm), [realm])
  const groups = useMemo(() => {
    if (read.load.status !== 'ready') return []

    return shown === 'journal' ? journalOf(read.load.data.notes, query) : foldersOf(read.load.data.notes, query, shown === 'archived')
  }, [read.load, query, shown])
  const where = `~/${NOTES_FOLDER}/${realm.key}/`

  // A change's answer: the notes as they are now, or the reason it failed.
  const act = async <T,>(call: () => Promise<Reply<T>>, viewOf: (data: T) => NotesView): Promise<Answer<T>> => {
    const answer = await ask(engine, call)
    if (answer.ok) read.adopt(viewOf(answer.data))
    setFailure(answer.ok ? null : answer.message)

    return answer
  }

  const create = async (input: NoteInput, isOpening = true): Promise<boolean> => {
    const made = await act(() => engine.createNote(realm.key, input), data => data.view)
    if (!made.ok) return false
    // A new day stays in the journal; anything else shows in its folder.
    setShown(was => (was === 'journal' && isDay(input.title) ? was : 'notes'))
    if (isOpening) {
      setBoard(false)
      setOpenId(made.data.id)
      setNewId(made.data.id)
      setDrawerOpen(false)
    }

    return true
  }

  // An "Untitled" note in Inbox; main numbers it when the name is taken.
  const newNote = () => void create({ title: t.notebook.untitled, folder: INBOX, body: '' })

  // ↩ adds the idea and stays in the line; ⌘↩ adds it and opens it.
  const jot = (isOpening: boolean) => {
    const input = captureOf(capture)
    setCaptureError(input === null ? t.notebook.captureEmpty : null)
    if (input !== null) void create(input, isOpening).then(isMade => isMade && setCapture(''))
  }

  const pick = (id: string, isFromKeys: boolean) => {
    setBoard(false)
    setOpenId(id)
    setDrawerOpen(false)
    // Picked from the keyboard, the cursor goes on to the note's text.
    if (isFromKeys) requestAnimationFrame(() => document.getElementById('nt-body')?.focus())
  }
  // From ⇧⌘N and the palette, on any screen. A note that has gone by now
  // leaves the first one open, as a deleted note does.
  useNotesAsks(asked => {
    if (asked.kind === 'new') newNote()
    else if (asked.kind === 'open') {
      setShown('notes')
      pick(asked.id, true)
    } else if (asked.kind === 'brew') {
      setShown('notes')
      pick(asked.id, false)
      setBrewId(asked.id)
    } else {
      const input = captureOf(asked.text)
      if (input !== null) void create(input, asked.isOpening)
    }
  })
  const closeDrawer = () => {
    setDrawerOpen(false)
    requestAnimationFrame(() => document.getElementById('nt-show-list')?.focus())
  }
  // The open note's row, or the list's keyboard entry when that row is on
  // another page or folded away. Says whether one took the focus.
  const focusOpenRow = () => {
    const row = list.current?.querySelector<HTMLElement>('.nt-item[aria-current="true"]') ?? list.current?.querySelector<HTMLElement>('.nt-item[tabindex="0"]')
    row?.focus()

    return row != null
  }
  // Esc leaving the open note goes back to the list: to its row beside the
  // note, or into the drawer, on that row, below 900 px.
  const leaveNote = () => {
    if (!isDrawer) return void focusOpenRow()
    drawerFocus.current = 'row'
    setDrawerOpen(true)
  }
  const toggleFold = (folder: string, isFolding?: boolean) => {
    setPage(0)
    setFolded(was => {
      const next = new Set(was)
      if (isFolding ?? !was.has(folder)) next.add(folder)
      else next.delete(folder)

      return next
    })
  }

  // Back at the window, notes edited in another app show.
  useEffect(() => {
    const back = () => read.refresh()
    window.addEventListener('focus', back)

    return () => window.removeEventListener('focus', back)
  }, [read.refresh])
  useEffect(() => {
    if (!isDrawerOpen) return
    if (drawerFocus.current !== 'row' || !focusOpenRow()) (drawerFocus.current === 'search' ? search : captureBox).current?.focus()
    drawerFocus.current = 'capture'
  }, [isDrawerOpen])

  useWindowKeys(event => {
    // BrewQuest's sheet and the delete dialog are this page's own cover.
    if (isCovered || !isCommand(event) || document.querySelector('[role="dialog"]') !== null) return
    if (event.key !== 'f' && event.key !== 'j') return
    event.preventDefault()
    const field = event.key === 'f' ? search : captureBox
    if (field.current !== null) field.current.focus()
    else {
      drawerFocus.current = event.key === 'f' ? 'search' : 'capture'
      setDrawerOpen(true)
    }
  })

  const actions: NoteActions = {
    onSaved: read.adopt,
    onHeld: (id, edits) => {
      setHeld(holdEdits(engine, realm.key, id, edits))
      // The page was left as it saved, so its own "Not saved" can't be seen.
      if (isGone.current && edits !== null) onSay(t.notebook.leftUnsaved(edits.change.title, realm.name), 'error')
    },
    onOpen: id => setOpenId(id),
    onMake: (title, folder) => void create({ title, folder, body: '' }).then(isMade => isMade && onSay(t.notebook.made(title))),
    onSaveAsNew: (change: NoteChange) => void create({ title: change.title, folder: change.folder, body: change.body, type: change.type, meeting: change.meeting }),
    onFollowUp: input => void create(input).then(isMade => isMade && onSay(t.meeting.madeFollowUp(input.title))),
    onRenameFolder: setRenaming,
    onArchive: (note, isArchived) =>
      void act(() => engine.archiveNote(realm.key, note.id, isArchived), view => view).then(answer => {
        if (!answer.ok) return
        setShown('notes')
        setOpenId(isArchived ? null : note.id)
      }),
    onDelete: setDeleting,
    onFiled: (filed: NoteFiled, count: number) => {
      read.adopt(filed.view)
      onProject(filed.project)
      onSay(filed.waitsLeftOut > 0 ? `${t.notebook.brew.filed(count)}${t.notebook.brew.waitsLeftOut(filed.waitsLeftOut)}` : t.notebook.brew.filed(count))
      brewMood.react('success')
    },
    onOpenQuest,
    onOpenLink: url => void ask(engine, () => engine.openLink(url)).then(answer => !answer.ok && onSay(answer.message, 'error')),
    onRefresh: read.refresh,
  }

  if (read.load.status === 'loading') {
    return (
      <main class="page nt">
        <PageHeader title={t.notebook.title} meta={realm.name} />
        <Loading line={t.loading.notes}>
          <p class="hint">{t.notebook.loadingWhere(where)}</p>
        </Loading>
      </main>
    )
  }
  if (read.load.status === 'failed') {
    return (
      <main class="page nt">
        <PageHeader title={t.notebook.title} meta={realm.name} />
        <Failed
          isSlot
          title={t.notebook.failedTitle(realm.name)}
          message={read.load.message}
          onRetry={read.retry}
          hint={
            showFailure !== null && (
              <span class="field-error" role="alert">
                {showFailure}
              </span>
            )
          }
        >
          <button type="button" class="btn" onClick={() => void ask(engine, () => engine.showNotes(realm.key)).then(answer => setShowFailure(answer.ok ? null : answer.message))}>
            {t.notebook.showInFinder(onMac)}
          </button>
        </Failed>
      </main>
    )
  }

  const view = read.load.data
  const live = view.notes.filter(note => !note.isArchived)
  const archivedCount = view.notes.length - live.length
  const listed = folderPageOf(groups, folded, page)
  const journalCount = live.filter(note => isDay(note.title)).length
  const first = groups.find(group => !folded.has(folderKeyOf(group)))?.notes[0] ?? groups[0]?.notes[0]
  const open = view.notes.find(note => note.id === openId) ?? first
  const isEmpty = live.length === 0 && shown === 'notes'
  const today = localDay(new Date())
  const yesterday = localDay(new Date(Date.now() - 86_400_000))
  const folders = [...new Set(live.map(note => note.folder))].sort(byName)
  const pageNotes = listed.groups.flatMap(group => group.visible)
  const focusId = pageNotes.some(note => note.id === open?.id) ? open?.id : pageNotes[0]?.id
  const turnPage = (by: number) => {
    setPage(listed.page + by)
    requestAnimationFrame(() => {
      const target = list.current?.querySelector<HTMLElement>('.nt-item') ?? list.current?.querySelector<HTMLElement>('.nt-fold')
      target?.focus()
      if (list.current !== null) list.current.scrollTop = 0
    })
  }
  const brewOn = async (note: Note) => {
    if (note.isArchived) return
    const save = saveOpen.current
    if (save !== null && !(await brewMood.busyWhile('thinking', save))) {
      brewMood.react('error')

      return
    }
    setOpenId(note.id)
    setBrewId(note.id)
    setDrawerOpen(false)
  }
  // Below 900 px the list is a drawer over the note, unless there's no note.
  const isDrawer = layout === 'narrow' && (!isEmpty || isBoard)

  // A day's note opens when it's there, and starts from the daily template
  // when it isn't; either way the cursor goes to its text.
  const openDay = (date: string) => {
    const found = noteTitled(view.notes, date)
    if (found !== undefined) return pick(found.id, true)
    void create({ title: date, folder: JOURNAL, type: 'daily', body: dailyBodyOf(view.notes, date) }).then(isMade => isMade && requestAnimationFrame(() => document.getElementById('nt-body')?.focus()))
  }
  const openPickedDay = () => {
    const fault = dayError(day)
    setDayFault(fault)
    if (fault === undefined) openDay(day.trim())
  }
  const editDailyTemplate = () => {
    const found = noteTitled(view.notes, DAILY_TEMPLATE)
    if (found === undefined) return void create({ title: DAILY_TEMPLATE, folder: JOURNAL, body: t.notebook.templates.daily })
    setShown('notes')
    pick(found.id, true)
  }

  const noteList = (
    <nav
      ref={list}
      class={isDrawer ? 'nt-list panel drawer' : 'nt-list panel'}
      aria-label={t.notebook.title}
      onKeyDown={event => {
        if (event.key !== 'Escape' || !isDrawer) return
        event.stopPropagation()
        closeDrawer()
      }}
    >
      {/* The page's header has the notes' count, Today and New note; the list
          names itself only off its notes, and as a drawer it can close. */}
      {(shown !== 'notes' || isDrawer) && (
        <div class="nt-list-head">
          {shown !== 'notes' && (
            <h2>
              {isArchivedView ? t.notebook.archivedHeader : t.notebook.journalHeader} <span class="sub">{isArchivedView ? archivedCount : journalCount}</span>
            </h2>
          )}
          {isDrawer && (
            <button type="button" class="icon-btn" aria-label={t.notebook.closeList} onClick={closeDrawer}>
              ✕
            </button>
          )}
        </div>
      )}
      {shown === 'journal' && (
        <form
          class="nt-day"
          noValidate
          onSubmit={event => {
            event.preventDefault()
            openPickedDay()
          }}
        >
          <label for="nt-day">
            {t.notebook.day} *
          </label>
          <div class="nt-day-row">
            <input
              id="nt-day"
              type="date"
              class="input"
              value={day}
              aria-invalid={dayFault === undefined ? undefined : 'true'}
              aria-describedby={dayFault === undefined ? 'nt-day-hint' : 'nt-day-error nt-day-hint'}
              onInput={event => setDay((event.target as HTMLInputElement).value)}
              onBlur={() => setDayFault(dayError(day))}
            />
            <button type="submit" class="chip-btn">
              {t.notebook.openDay}
            </button>
          </div>
          {dayFault !== undefined && (
            <p class="field-error" id="nt-day-error">
              {dayFault}
            </p>
          )}
          <p class="hint" id="nt-day-hint">
            {t.notebook.dailyTemplateLine}{' '}
            <button type="button" class="nt-link" onClick={editDailyTemplate}>
              {t.notebook.editDailyTemplate}
            </button>
          </p>
        </form>
      )}
      {shown === 'notes' && (
        <form
          class="nt-capture"
          noValidate
          onSubmit={event => {
            event.preventDefault()
            jot(false)
          }}
        >
          <label for="nt-capture" class="sr">
            {t.notebook.capture}
          </label>
          <input
            ref={captureBox}
            id="nt-capture"
            class="input"
            value={capture}
            placeholder={t.notebook.capturePlaceholder(onMac)}
            aria-invalid={captureError === null ? undefined : 'true'}
            aria-describedby={captureError === null ? undefined : 'nt-capture-error'}
            onInput={event => {
              setCapture((event.target as HTMLInputElement).value)
              setCaptureError(null)
            }}
            onKeyDown={event => {
              if (event.key !== 'Enter' || !isCommand(event)) return
              event.preventDefault()
              event.stopPropagation()
              jot(true)
            }}
          />
          {captureError !== null && (
            <p class="field-error" id="nt-capture-error">
              {captureError}
            </p>
          )}
        </form>
      )}
      {isEmpty ? (
        <p class="hint">{t.notebook.captureHint}</p>
      ) : (
        <>
          <label for="nt-search" class="sr">
            {t.notebook.search}
          </label>
          <input
            ref={search}
            id="nt-search"
            type="search"
            class="input"
            value={query}
            placeholder={t.notebook.searchPlaceholder}
            onInput={event => setQuery((event.target as HTMLInputElement).value)}
            onKeyDown={event => {
              if (event.key !== 'Escape' || query === '') return
              event.stopPropagation()
              setQuery('')
            }}
          />
        </>
      )}
      {failure !== null && (
        <p class="form-banner" role="alert">
          {failure}
        </p>
      )}
      <div
        class="nt-folders"
        data-scroll={`notes:${shown}:${query.trim()}`}
        onKeyDown={event => {
          const row = (event.target as HTMLElement).closest<HTMLElement>('.nt-item')
          if (row === null || list.current === null) return
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            stepRows(list.current, event.key === 'ArrowDown' ? 1 : -1)
          } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault()
            toggleFold(row.dataset.folder ?? '', event.key === 'ArrowLeft')
          }
        }}
      >
        {listed.groups.map(group => {
          const key = folderKeyOf(group)
          const isFolded = folded.has(key)
          const name = group.folder ?? t.notebook.pinned

          return (
            <section key={key} class="nt-folder" aria-label={name}>
              <h3>
                <button type="button" class="nt-fold" aria-expanded={!isFolded} onClick={() => toggleFold(key)}>
                  <FoldMark isOpen={!isFolded} />
                  {name} <span class="sub">{group.notes.length}</span>
                </button>
                {group.folder !== null && group.folder !== INBOX && shown !== 'journal' && (
                  <button type="button" class="nt-link nt-rename" aria-label={t.notebook.renameFolderLabel(group.folder)} onClick={() => setRenaming(group.folder)}>
                    {t.notebook.rename}
                  </button>
                )}
              </h3>
              {!isFolded && (
                <ul>
                  {group.visible.map(note => (
                    <li key={note.id}>
                      <button
                        type="button"
                        class={note.id === open?.id ? 'nt-item on' : 'nt-item'}
                        data-folder={key}
                        tabIndex={note.id === focusId ? 0 : -1}
                        aria-current={note.id === open?.id ? 'true' : undefined}
                        onClick={event => pick(note.id, event.detail === 0)}
                        {...brewDrag.target(`row:${note.id}`, !note.isArchived, () => void brewOn(note))}
                      >
                        <span class="nt-item-title">{note.title}</span>
                        <span class="sub">
                          {!note.isArchived && brewDrag.isDragging ? <span class="nt-brew-drop-hint">{t.notebook.brew.drop}</span> : <>
                            {note.id in held ? <b class="nt-unsaved">{t.notebook.notSavedRow}</b> : shown === 'journal' ? dayName(note.title) : whenOf(note.updated, today, yesterday)}
                            {group.folder === null && ` · ${note.folder}`}
                            {note.tags.length > 0 && ` · #${note.tags[0]}`}
                          </>}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )
        })}
      </div>
      {listed.pages > 1 && (
        <div class="nt-paging">
          <span class="sub" role="status">{t.notebook.listPage(listed.page + 1, listed.pages)}</span>
          <button type="button" class="chip-btn" disabled={listed.page === 0} onClick={() => turnPage(-1)}>{t.notebook.previousNotes}</button>
          <button type="button" class="chip-btn" disabled={listed.page === listed.pages - 1} onClick={() => turnPage(1)}>{t.notebook.nextNotes}</button>
        </div>
      )}
      {groups.length === 0 && query.trim() !== '' && (
        <p class="hint">
          {t.notebook.noMatch(query.trim())}{' '}
          <button type="button" class="chip-btn" onClick={() => setQuery('')}>
            {t.notebook.clearSearch}
          </button>
        </p>
      )}
      {groups.length === 0 && query.trim() === '' && isArchivedView && <p class="hint">{t.notebook.noArchived}</p>}
      {groups.length === 0 && query.trim() === '' && shown === 'journal' && <p class="hint">{t.notebook.noJournal}</p>}
      {view.unreadable.length > 0 && (
        <p class="hint" role="status">
          {t.notebook.unreadable(view.unreadable)} <ShowInFinder engine={engine} label={t.notebook.showInFinder(onMac)} onShow={() => engine.showNotes(realm.key)} />
        </p>
      )}
      <div class="nt-list-foot">
        {shown === 'notes' ? (
          <>
            <button type="button" class="nt-link" aria-pressed="false" onClick={() => setShown('journal')}>
              {t.notebook.journal(journalCount)}
            </button>
            {archivedCount > 0 && (
              <button type="button" class="nt-link" aria-pressed="false" onClick={() => setShown('archived')}>
                {t.notebook.archived(archivedCount)}
              </button>
            )}
          </>
        ) : (
          <button type="button" class="nt-link" aria-pressed="true" onClick={() => setShown('notes')}>
            {t.notebook.backToNotes}
          </button>
        )}
        <button type="button" class="nt-link" aria-pressed={isBoard} onClick={() => setBoard(!isBoard)}>
          {t.notebook.canvas.open}
        </button>
        {backup.links}
      </div>
    </nav>
  )

  const newNoteButton = (
    <button type="button" class="btn primary" title={keyLabel(t.notebook.newNoteTitle, onMac)} aria-keyshortcuts={onMac ? NEW_NOTE_SHORTCUT.mac : NEW_NOTE_SHORTCUT.windows} onClick={newNote}>
      {t.notebook.newNote}
    </button>
  )
  const empty = (
    <Empty isSlot art={<BrewExplorer size={64} />} title={t.notebook.emptyTitle(realm.name)} line={<ActionLine parts={t.notebook.emptyLine} />} hint={t.notebook.emptyHint}>
      {newNoteButton}
    </Empty>
  )
  const isEmptySlot = isEmpty && !isBoard

  return (
    <main class="page nt">
      <PageHeader
        title={t.notebook.title}
        meta={t.notebook.meta(realm.name, live.length)}
        actions={
          <>
            {!isArchivedView && (
              <button type="button" class="btn" aria-label={t.notebook.todayNoteLabel(today)} onClick={() => openDay(today)}>
                {t.notebook.todayNote}
              </button>
            )}
            {/* With no notes it sits under the empty text instead. */}
            {!isEmptySlot && newNoteButton}
          </>
        }
      />
      {read.note !== null && (
        <p class="note panel" role="status">
          {read.note}
        </p>
      )}
      <div class={['nt-grid', layout === 'narrow' ? 'narrow' : '', layout !== 'narrow' && !isEmptySlot ? 'fills' : '', isEmptySlot ? 'is-empty' : ''].filter(name => name !== '').join(' ')}>
        {(!isDrawer || isDrawerOpen) && noteList}
        {isDrawer && isDrawerOpen && <div class="nt-scrim" aria-hidden="true" onClick={closeDrawer} />}
        {isBoard ? (
          <div class="nt-main">
            <NoteCanvasView
              engine={engine}
              realm={realm.key}
              notes={view.notes}
              quests={quests}
              layout={layout}
              kept={canvasKept}
              onShowList={() => setDrawerOpen(true)}
              onOpenNote={id => {
                setShown('notes')
                pick(id, false)
              }}
              onOpenQuest={onOpenQuest}
              onOpenLink={actions.onOpenLink}
            />
          </div>
        ) : isEmpty ? (
          empty
        ) : open !== undefined ? (
          <div class="nt-main">
            <NoteWorkspace key={open.id} engine={engine} realm={realm.key} realmName={realm.name} note={open} notes={view.notes} folders={folders} quests={quests} isNew={open.id === newId} held={held[open.id] ?? null} layout={layout} mode={mode} onMode={setMode} graph={graph} onGraph={setGraph} kept={kept} onShowList={() => setDrawerOpen(true)} onLeave={leaveNote} saveRef={saveOpen} actions={actions} brewDrag={brewDrag} brewMood={brewMood} isBrewRequested={brewId === open.id} onBrewHandled={() => setBrewId(null)} />
          </div>
        ) : (
          <Empty title={t.notebook.pickTitle} line={t.notebook.pickLine} />
        )}
      </div>
      {backup.dialog}
      {renaming !== null && (
        <RenameFolder
          folder={renaming}
          onRename={async to => {
            // The open note saves first, so moving it can't clash with its own edits.
            if (open?.folder === renaming && saveOpen.current !== null && !(await saveOpen.current())) return t.notebook.openNotSaved
            const answer = await ask(engine, () => engine.renameFolder(realm.key, renaming, to))
            if (!answer.ok) return answer.message
            read.adopt(answer.data)
            setFolded(was => (was.has(renaming) ? new Set([...was].filter(name => name !== renaming).concat(to)) : was))
            onSay(t.notebook.renamed(renaming, to))

            return null
          }}
          onClose={() => setRenaming(null)}
        />
      )}
      {deleting !== null && (
        <DeleteNote
          note={deleting}
          linkedFrom={backlinksOf(view.notes, { ...deleting, isArchived: false }).map(n => n.title)}
          onDelete={async note => {
            const answer = await ask(engine, () => engine.deleteNote(realm.key, note.id))
            if (answer.ok) {
              read.adopt(answer.data)
              setOpenId(null)
            }

            return answer
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </main>
  )
}
