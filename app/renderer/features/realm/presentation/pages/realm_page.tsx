import type { ComponentChildren } from 'preact'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'

import type { ChatHelper } from '../../../../../shared/chat'
import { WORKSPACE_MODES } from '../../../../../shared/engine_api'
import type { EngineApi, Settings, WorkspaceMode, WorkspaceView } from '../../../../../shared/engine_api'
import { DETAIL_FLOATS_BELOW, REALM_IS_ONE_COLUMN_BELOW } from '../../../../core/constants/constants'
import { useWindowWidth } from '../../../../core/widgets/window_width'
import { t } from '../../../../l10n/en'
import { jobsHere } from '../../../chat/domain/who_hears'
import { ChatPane } from '../../../chat/presentation/widgets/chat_pane'
import { useChat } from '../../../chat/presentation/state_management/use_chat'
import type { Benches } from '../../../files/presentation/state_management/bench'
import type { FileStores } from '../../../files/presentation/state_management/file_store'
import { RunChanges } from '../widgets/run_changes'
import { Workbench } from '../../../files/presentation/widgets/workbench'
import type { OpenAsk } from '../../../files/presentation/widgets/workbench'
import { useHelperJobs } from '../../../guild/presentation/state_management/helper_jobs'
import { questLinesOf } from '../../../notes/domain/notes_view'
import { NotesPane } from '../../../notes/presentation/widgets/notes_pane'
import { rowsOf } from '../../../quests/domain/board'
import type { Sheet } from '../../../quests/presentation/pages/quests_page'
import type { QuestActions } from '../../../quests/presentation/state_management/flow_keys'
import { FlowCard } from '../../../quests/presentation/widgets/flow_card'
import { canStartRow } from '../../../home/domain/dashboard'
import { DOCK } from '../../../terminal/domain/dock'
import type { Terminals } from '../../../terminal/presentation/state_management/use_terminals'
import { TerminalDock } from '../../../terminal/presentation/widgets/terminal_dock'
import type { QuestFlow, ReadableView } from '../../../workspace/state_management/workspace_store'
import { isRunning, needOf, runStateOf, sessionOf, workspaceOf } from '../../domain/realm_view'
import { HelpersColumn } from '../widgets/helpers_column'
import { QuestsColumn } from '../widgets/quests_column'
import { RunPane } from '../widgets/run_pane'
import type { RunTab } from '../widgets/run_pane'
import '../realm.css'

export type Arriving = { realm: string; questId: string }
type Column = 'helpers' | 'chat' | 'quests' | 'files'
type Props = {
  engine: EngineApi
  view: ReadableView
  settings: Settings
  flow: QuestFlow | undefined
  actions: QuestActions
  terminals: Terminals
  stores: FileStores
  benches: Benches
  // What was typed to each realm's helpers, or to a quest's session, and not sent.
  drafts: Map<string, string>
  // Home as it was before the workspace: everything in hand and in the queue.
  // onWork leads to what a quest in hand did, changed and runs.
  mission: (onWork: (id: string) => void) => ComponentChildren
  // A quest whose terminal was just brought up, maybe from another page.
  arriving: Arriving | null
  onArrived: () => void
  // A quest that isn't in hand, on the Quests page.
  onQuest: (id: string) => void
  onSettings: (patch: Partial<Settings>) => void
  onSheet: (sheet: Sheet) => void
  // The Notes page, on one note or as it was.
  onNotes: (id: string | null) => void
  onProblem: (message: string) => void
}

// Home's details stay in view beside its list. They need to know the room left
// between the bar above and the terminals below.
const Mission = ({ children }: { children: ComponentChildren }) => {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const area = box.current
    if (area === null || typeof ResizeObserver === 'undefined') return undefined
    const fit = () => {
      area.style.setProperty('--ld-room', `${area.clientHeight - ROOM_EDGE_PX}px`)
      area.style.setProperty('--ld-below', `${window.innerHeight - area.getBoundingClientRect().bottom}px`)
    }
    const watch = new ResizeObserver(fit)
    watch.observe(area)
    fit()

    return () => watch.disconnect()
  }, [])

  return <div class="rw-mission" ref={box}>{children}</div>
}
const ROOM_EDGE_PX = 24

// A realm's workspace: one set of helpers, sessions, files and terminals, seen
// in three ways.
export const RealmPage = ({ engine, view, settings, flow, actions, terminals, stores, benches, drafts, mission, arriving, onArrived, onQuest, onSettings, onSheet, onNotes, onProblem }: Props) => {
  const { key: realm, name } = view
  const { mode, isDockOpen } = workspaceOf(settings, realm)
  const chat = useChat(engine, realm)
  const jobs = useHelperJobs(engine)
  const width = useWindowWidth()
  const isNarrow = width < (mode === 'developer' ? DETAIL_FLOATS_BELOW : REALM_IS_ONE_COLUMN_BELOW)
  // The one that was picked; without one, the first of what is shown.
  const [column, setColumn] = useState<Column | null>(null)
  const [opened, setOpened] = useState<string | null>(null)
  const [front, setFront] = useState<'chat' | 'notes' | 'quest'>('chat')
  const [openNote, setOpenNote] = useState<string | null>(null)
  const [runTab, setRunTab] = useState<RunTab>('activity')
  const [calling, setCalling] = useState<{ helper: ChatHelper; key: number } | null>(null)
  const [placeQuest, setPlaceQuest] = useState<string | null>(null)
  const [wanted, setWanted] = useState<OpenAsk | null>(null)
  const [isPaneOpen, setPaneOpen] = useState(true)
  const [frontFile, setFrontFile] = useState<string | null>(null)
  const tabsId = useId()

  const all = terminals.load.status === 'ready' ? terminals.load.data : []
  const active = view.activeQuests
  const quest = active.find(one => one.id === opened) ?? null
  const session = quest === null ? null : sessionOf(all, realm, quest.id, quest.codexSince)
  const states = active.map(one => ({ id: one.id, state: runStateOf(one, sessionOf(all, realm, one.id, one.codexSince)) }))
  const running = states.filter(one => isRunning(one.state)).length
  const helping = jobsHere(jobs.jobs, realm)
  const asking = helping.filter(job => job.asks.length > 0).length
  const needy = states.filter(one => needOf(one.state) > 0).sort((a, b) => needOf(b.state) - needOf(a.state))
  const next = useMemo(() => rowsOf(view.ready).filter(canStartRow).map(row => row.quest), [view.ready])
  // A quest that left the workspace takes its folder and its tab with it, but
  // what was typed there and not saved can still be read and copied.
  const titles = useRef(new Map<string, string>())
  active.forEach(one => titles.current.set(one.id, one.title))
  const left = stores.all().flatMap(({ place: { realm: of, questId }, unsaved }) => (of === realm && questId !== null && !active.some(one => one.id === questId) && unsaved().length > 0 ? [questId] : []))
  const placed = placeQuest !== null && (left.includes(placeQuest) || active.some(one => one.id === placeQuest && one.worktreePath !== null)) ? placeQuest : null
  const isQuestShown = quest !== null && front === 'quest'
  const isNotesShown = front === 'notes'
  const hasQuests = active.length > 0 || view.ready.length > 0 || view.sealed.length > 0
  const questLines = useMemo(() => questLinesOf(view), [view])

  const setWorkspace = (over: Partial<WorkspaceView>) => onSettings({ workspaces: { ...settings.workspaces, [realm]: { mode, isDockOpen, ...over } }, ...(over.mode === undefined ? {} : { workspaceMode: over.mode }) })
  const bringUp = (id: string) => {
    setOpened(id)
    setFront('quest')
    setColumn('chat')
    setPaneOpen(true)
  }
  const openQuest = (id: string) => {
    const one = active.find(quest => quest.id === id)
    if (one === undefined) return onQuest(id)
    bringUp(id)
    // Its files are what Developer shows beside it.
    if (one.worktreePath !== null) setPlaceQuest(id)
  }
  const showWork = (id: string) => {
    openQuest(id)
    if (mode === 'mission') setWorkspace({ mode: 'companion' })
  }
  // The next one that needs you, after the one you are looking at.
  const openNeedy = () => {
    const one = needy[(needy.findIndex(({ id }) => isQuestShown && mode !== 'mission' && id === opened) + 1) % needy.length]
    if (one !== undefined) showWork(one.id)
  }
  const openTalk = () => {
    setFront('chat')
    setColumn('chat')
    setPaneOpen(true)
    if (mode === 'mission') setWorkspace({ mode: 'companion' })
  }
  // The quest in front keeps being the one you look at, with its own files.
  const turnTo = (one: WorkspaceMode) => {
    if (one === 'developer' && mode !== 'developer' && isQuestShown && quest?.worktreePath != null) setPlaceQuest(quest.id)
    setWorkspace({ mode: one })
    setColumn(null)
  }
  const keepDraft = (key: string) => (text: string, onlyOver?: string) => {
    if (onlyOver === undefined || (drafts.get(key) ?? '') === onlyOver) drafts.set(key, text)
  }
  const openFile = (path: string, questId: string | null, line: number | null = null) => {
    setPlaceQuest(active.some(one => one.id === questId && one.worktreePath !== null) ? questId : null)
    setWanted({ path, line, column: 1, key: Date.now() })
    setColumn('files')
    if (mode !== 'developer') setWorkspace({ mode: 'developer' })
  }
  const web = (url: string) => void engine.openLink(url).then(answer => !answer.ok && onProblem(answer.error.message), () => onProblem(t.failed.noAnswer))
  // A session that starts here is what is looked at next.
  useEffect(() => {
    if (arriving === null || arriving.realm !== realm) return
    bringUp(arriving.questId)
    setRunTab('terminal')
    onArrived()
  }, [arriving, realm])

  const columns: Column[] = mode === 'companion' ? ['chat', 'helpers', 'quests'] : ['files', 'chat']
  const shownColumn = column !== null && columns.includes(column) ? column : columns[0]
  const isOn = (one: Column) => !isNarrow || shownColumn === one
  const isTalkDrawn = mode !== 'mission' && isOn('chat') && (mode === 'companion' || isPaneOpen || isNarrow)
  const nameOfColumn = (one: Column) => (one !== 'chat' ? t.realm.columns[one] : isNotesShown ? t.realm.columns.notes : isQuestShown ? quest.title : t.realm.columns.chat)

  const talk = (
    <div class="rw-talk">
      <div class="rw-tabs outer" role="tablist" aria-label={t.realm.paneTabs}>
        <button type="button" role="tab" id={`${tabsId}-chat`} aria-selected={!isQuestShown && !isNotesShown} onClick={() => setFront('chat')}>{t.realm.columns.chat}</button>
        <button type="button" role="tab" id={`${tabsId}-notes`} aria-selected={isNotesShown} onClick={() => setFront('notes')}>{t.realm.columns.notes}</button>
        {quest !== null && (
          <span class="rw-quest-tab" role="presentation">
            <button type="button" role="tab" id={`${tabsId}-quest`} title={quest.title} aria-selected={isQuestShown} onClick={() => setFront('quest')}>{quest.title}</button>
            <button type="button" class="fl-close" aria-label={t.realm.closeQuest(quest.title)} onClick={() => { setOpened(null); if (isQuestShown) setFront('chat') }}>×</button>
          </span>
        )}
      </div>
      {isNotesShown ? (
        <div class="panel rw-notes">
          <NotesPane key={realm} engine={engine} realm={realm} quests={questLines} opened={openNote} onOpened={setOpenNote} onWholePage={onNotes} onOpenQuest={openQuest} onWeb={web} />
        </div>
      ) : isQuestShown ? (
        <RunPane key={quest.id} engine={engine} realm={realm} active={quest} session={session} recordSession={view.session} terminals={terminals} actions={actions} tab={runTab} onTab={setRunTab} draft={drafts.get(`${realm}/${quest.id}`) ?? ''} onDraft={keepDraft(`${realm}/${quest.id}`)} onOpenFile={path => openFile(path, quest.id)} onProblem={onProblem} />
      ) : (
        <ChatPane chat={chat} jobs={jobs} realm={{ key: realm, name }} looking={{ questId: isQuestShown ? opened : placed, path: mode === 'developer' ? frontFile : null }} onNewQuest={hasQuests ? null : () => onSheet({ kind: 'new', parentId: null })} calling={calling} onCalled={() => setCalling(null)} draft={drafts.get(realm) ?? ''} onDraft={keepDraft(realm)} onOpenQuest={openQuest} onOpenFile={(path, folder) => openFile(path, active.find(one => folder !== null && one.worktreePath === folder)?.id ?? null)} onWeb={web} onProblem={onProblem} />
      )}
    </div>
  )

  return (
    <div class={isNarrow ? `rw ${mode} one` : `rw ${mode}`}>
      {/* Mission Control brings Home's own heading. */}
      {mode !== 'mission' && <h1 class="visually-hidden">{t.nav.home}</h1>}
      <div class="rw-bar">
        <div class="seg panel" role="group" aria-label={t.realm.mode}>
          {WORKSPACE_MODES.map(one => (
            <button key={one} type="button" class={one === mode ? 'on' : ''} aria-pressed={one === mode} onClick={() => turnTo(one)}>
              {t.realm.modes[one]}
            </button>
          ))}
        </div>
        {isNarrow && mode !== 'mission' && (
          <select class="chip-select" aria-label={t.realm.column} value={shownColumn} onChange={event => setColumn(event.currentTarget.value as Column)}>
            {columns.map(one => <option key={one} value={one}>{nameOfColumn(one)}</option>)}
          </select>
        )}
        <span class="rw-tally" role="status">
          {needy.length > 0 && <button type="button" class="rw-running needs" onClick={openNeedy}><span class="rw-dot judge" aria-hidden="true" /> {t.realm.needYou(needy.length)}</button>}
          {helping.length > 0 && <button type="button" class={asking > 0 ? 'rw-running needs' : 'rw-running on press'} onClick={openTalk}><span class={asking > 0 ? 'rw-dot judge' : 'rw-dot working'} aria-hidden="true" /> {asking > 0 ? t.realm.helperAsks(asking) : t.realm.helpersAt(helping.length)}</button>}
          {(running > 0 || (needy.length === 0 && helping.length === 0)) && (
            <span class={running > 0 ? 'rw-running on' : 'rw-running'}>
              <span class={running > 0 ? 'rw-dot working' : 'rw-dot none'} aria-hidden="true" /> {t.realm.running(running, active.length)}
            </span>
          )}
        </span>
        {mode === 'developer' && !isNarrow && (
          <button type="button" class="chip-btn" aria-expanded={isPaneOpen} onClick={() => setPaneOpen(!isPaneOpen)}>
            {isPaneOpen ? t.realm.hidePane : t.realm.showPane}
          </button>
        )}
      </div>
      {mode === 'mission' && <Mission>{mission(showWork)}</Mission>}
      {mode === 'companion' && (
        <div class="rw-body">
          {isOn('helpers') && <HelpersColumn engine={engine} realm={{ key: realm, name }} answering={chat.answering} jobs={jobs} onCall={helper => { setCalling({ helper, key: Date.now() }); setFront('chat'); setColumn('chat') }} onCopy={actions.onCopy} onProblem={onProblem} />}
          {isTalkDrawn && talk}
          {isOn('quests') && (
            <QuestsColumn
              realm={realm}
              active={active}
              next={next}
              waiting={view.sealedCount}
              terminals={all}
              opened={isQuestShown ? opened : null}
              isBusy={flow?.kind === 'working'}
              notice={flow === undefined ? null : <FlowCard flow={flow} actions={actions} />}
              onOpen={openQuest}
              onStart={one => actions.onStart(one)}
              onNew={() => onSheet({ kind: 'new', parentId: null })}
              onAll={() => setWorkspace({ mode: 'mission' })}
            />
          )}
        </div>
      )}
      {mode === 'developer' && (
        <div class="rw-body">
          {isOn('files') && (
            <Workbench
              engine={engine}
              place={{ realm, questId: placed }}
              places={[{ questId: null, name: t.code.realmFolder(name) }, ...active.filter(one => one.worktreePath !== null).map(one => ({ questId: one.id, name: one.title })), ...left.map(id => ({ questId: id, name: t.code.leftFolder(titles.current.get(id) ?? id) }))]}
              stores={stores}
              kept={benches}
              wanted={wanted}
              onWanted={() => setWanted(null)}
              isAutoSaving={settings.isAutoSaving ?? true}
              changes={isTalkDrawn && isQuestShown && runTab === 'changes' && quest.id === placed ? <p class="hint">{t.realm.changesBeside}</p> : <RunChanges key={placed ?? ''} engine={engine} place={{ realm, questId: placed }} isLive onOpenFile={path => openFile(path, placed)} />}
              onPlace={setPlaceQuest}
              onAutoSave={isAutoSaving => onSettings({ isAutoSaving })}
              onProblem={onProblem}
              onFront={setFrontFile}
            />
          )}
          {isTalkDrawn && talk}
        </div>
      )}
      <TerminalDock
        engine={engine}
        realm={{ key: realm, name }}
        quests={active.map(one => ({ id: one.id, title: one.title, hasFolder: one.worktreePath !== null }))}
        terminals={terminals}
        inView={mode === 'developer' ? placed : null}
        elsewhere={isTalkDrawn && isQuestShown && runTab === 'terminal' ? (session?.id ?? null) : null}
        isOpen={isDockOpen}
        isNarrow={isNarrow}
        height={settings.dockHeight ?? DOCK.height}
        onOpen={isOpen => setWorkspace({ isDockOpen: isOpen })}
        onHeight={dockHeight => onSettings({ dockHeight })}
      />
    </div>
  )
}
