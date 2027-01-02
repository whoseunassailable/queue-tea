import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'

import type { EngineApi, FolderPick, MenuItem, Opened, RealmLine, SessionState } from '../../shared/engine_api'
import { TAB_ORDER } from '../../shared/tabs'
import { TITLE_BAR_PX } from '../../shared/window_chrome'
import { hrefOf, ROUTES, useRoute } from '../config/routing/routes'
import type { Route } from '../config/routing/routes'
import { DETAIL_IS_PAGE_BELOW, HUD_SCROLLS_BELOW, NEW_QUEST_IS_WORDED_FROM, PET_MS, SKY_CHECK_MS, SKY_IS_A_BUTTON_BELOW, TABS_ARE_A_MENU_BELOW } from '../core/constants/constants'
import { keyLabel } from '../core/domain/key_label'
import { isCommand } from '../core/domain/command_key'
import type { Scrolls } from '../core/domain/scroll_memory'
import { useFrameSizes } from './frame_sizes'
import { skyOf } from '../core/domain/sky_time'
import { Sky } from '../core/widgets/art'
import { CalmContext } from '../core/widgets/calm'
import { KeptContext } from '../core/widgets/kept_state'
import type { KeptStates } from '../core/widgets/kept_state'
import { OnMacContext } from '../core/widgets/on_mac'
import { landOnNextPage } from '../core/widgets/modal_focus'
import { Empty, Failed, Loading } from '../core/widgets/states'
import { Toasts } from '../core/widgets/toasts'
import { useKeptScrolls } from '../core/widgets/use_kept_scrolls'
import { useWindowKeys } from '../core/widgets/window_keys'
import { useWindowHeight, useWindowWidth } from '../core/widgets/window_width'
import { chipOf } from '../features/academy/domain/academy_text'
import { AcademyPage } from '../features/academy/presentation/pages/academy_page'
import { ChroniclePage } from '../features/chronicle/presentation/pages/chronicle_page'
import { DesignsPage } from '../features/designs/presentation/pages/designs_page'
import { ConnectDialog } from '../features/github/presentation/widgets/connect_dialog'
import { benches as makeBenches } from '../features/files/presentation/state_management/bench'
import type { Benches } from '../features/files/presentation/state_management/bench'
import { fileStores } from '../features/files/presentation/state_management/file_store'
import type { FileStores } from '../features/files/presentation/state_management/file_store'
import { GithubChip } from '../features/github/presentation/widgets/github_chip'
import { TeacidePage } from '../features/teacide/presentation/pages/teacide_page'
import { tellTrayChanged } from '../features/teacide/presentation/state_management/tray_news'
import { ask } from '../core/api/engine_client'
import { HoardPage } from '../features/hoard/presentation/pages/hoard_page'
import { HomePage } from '../features/home/presentation/pages/home_page'
import { LibraryPage } from '../features/library/presentation/pages/library_page'
import { PlanPage } from '../features/plan/presentation/pages/plan_page'
import type { PaletteInput } from '../features/palette/domain/palette'
import { PaletteDialog } from '../features/palette/presentation/widgets/palette_dialog'
import { NotesPage } from '../features/notes/presentation/pages/notes_page'
import { askNotes } from '../features/notes/presentation/state_management/notes_asks'
import { jotIdea } from '../features/notes/presentation/state_management/note_flows'
import { BranchesPage } from '../features/branches/presentation/pages/branches_page'
import { CalendarPage } from '../features/calendar/presentation/pages/calendar_page'
import { questTitled } from '../features/quests/domain/board'
import { QuestsPage } from '../features/quests/presentation/pages/quests_page'
import type { Sheet } from '../features/quests/presentation/pages/quests_page'
import type { QuestActions } from '../features/quests/presentation/state_management/flow_keys'
import { questEdits } from '../features/quests/presentation/state_management/quest_edits'
import type { QuestEdits } from '../features/quests/presentation/state_management/quest_edits'
import { questFlows } from '../features/quests/presentation/state_management/quest_flows'
import type { QuestFlows } from '../features/quests/presentation/state_management/quest_flows'
import { isTyping, menuKey } from '../features/quests/presentation/state_management/quest_keys'
import { FinishSheet } from '../features/quests/presentation/widgets/finish_sheet'
import { MoveDialog } from '../features/quests/presentation/widgets/move_dialog'
import { NewQuestSheet } from '../features/quests/presentation/widgets/new_quest_sheet'
import { RemoveDialog } from '../features/quests/presentation/widgets/remove_dialog'
import { SealDialog } from '../features/quests/presentation/widgets/seal_dialog'
import { VictoryPanel } from '../features/quests/presentation/widgets/victory_panel'
import { workspaceOf } from '../features/realm/domain/realm_view'
import { RealmPage } from '../features/realm/presentation/pages/realm_page'
import type { Arriving } from '../features/realm/presentation/pages/realm_page'
import { rooms as makeRooms } from '../features/realm/presentation/state_management/rooms'
import type { Rooms } from '../features/realm/presentation/state_management/rooms'
import { useTerminals } from '../features/terminal/presentation/state_management/use_terminals'
import type { Terminals } from '../features/terminal/presentation/state_management/use_terminals'
import { SettingsPage } from '../features/settings/presentation/pages/settings_page'
import { questAheadOf } from '../features/workspace/domain/momentum'
import { FailedRecord } from '../features/workspace/presentation/widgets/failed_record'
import { AddRealmDialog, FirstRun } from '../features/workspace/presentation/widgets/first_run'
import { Hud } from '../features/workspace/presentation/widgets/hud'
import { Sidebar } from '../features/workspace/presentation/widgets/sidebar'
import { SkyButton, SkyDial } from '../features/workspace/presentation/widgets/sky_dial'
import { realmFlows } from '../features/workspace/state_management/realm_flows'
import type { RealmFlows } from '../features/workspace/state_management/realm_flows'
import { useWorkspace } from '../features/workspace/state_management/workspace_store'
import type { ReadableView, Workspace, WorkspaceState } from '../features/workspace/state_management/workspace_store'
import { t } from '../l10n/en'

// The toolbar's tabs, in the order every part of the app numbers them.
const TABS: readonly { route: Route; label: string }[] = TAB_ORDER.map(tab => ({ route: ROUTES[tab], label: t.nav[tab] }))

// The helpers' own workspaces, which have no tab.
const HELPER_PAGES: readonly { route: Route; label: string }[] = [
  { route: ROUTES.academy, label: t.academy.title },
  { route: ROUTES.teacide, label: t.teacide.title },
]

// The tab a route belongs to: the quest board is Plan's view, and the
// helpers' own workspaces open from Home.
const tabOf = (route: Route): Route => (route === ROUTES.planBoard ? ROUTES.plan : HELPER_PAGES.some(page => page.route === route) ? ROUTES.home : route)

const MORE_PAGES: readonly { route: Route; label: string }[] = [
  { route: ROUTES.hoard, label: t.nav.hoard },
  { route: ROUTES.library, label: t.nav.library },
  { route: ROUTES.settings, label: t.nav.settings },
]

// Pages about no one realm. Each draws whether the realms could be read or not.
const isRealmless = (route: Route) => MORE_PAGES.some(page => page.route === route)

const moodOf = (session: SessionState): string => {
  if (session === 'none') return 'm-asleep'
  if (session === 'working') return 'm-working'

  return session === 'needsYou' ? 'm-alert' : 'm-awake'
}

const useHour = (): number => {
  const [hour, setHour] = useState(() => new Date().getHours())
  useEffect(() => {
    const timer = setInterval(() => setHour(new Date().getHours()), SKY_CHECK_MS)

    return () => clearInterval(timer)
  }, [])

  return hour
}

// What outlives the page that shows it: the terminals, the files being
// written with their tabs, and words typed to the helpers but not sent.
type Desk = { terminals: Terminals; stores: FileStores; benches: Benches; drafts: Map<string, string>; rooms: Rooms; arriving: Arriving | null; onArrived: () => void }
// A quest opened from another page, until Quests has shown it.
type QuestAsked = { realm: string; id: string }
type ContentProps = { desk: Desk; state: WorkspaceState; workspace: Workspace; engine: EngineApi; route: Route; edits: QuestEdits; flows: QuestFlows; actionsFor: (view: ReadableView) => QuestActions; isCovered: boolean; asked: QuestAsked | null; onAskedShown: () => void; onShowQuest: (realm: string, id: string) => void; onSheet: (sheet: Sheet) => void; onCopy: (text: string) => void; onPet: () => void; realms: RealmFlows; onOpenRealm: (key: string) => void; onOpenFolder: () => void; onConnect: (realm: Pick<RealmLine, 'key' | 'name'>) => void }

const Content = ({ desk, state, workspace, engine, route, edits, flows, actionsFor, isCovered, asked, onAskedShown, onShowQuest, onSheet, onCopy, onPet, realms, onOpenRealm, onOpenFolder, onConnect }: ContentProps) => {
  const { projects, project, game, selected } = state
  const retry = () => void workspace.retry()
  // These need the realms' names but not the picked one's quests. With no
  // realms yet, or none read, they show what every other page does.
  if ((route === ROUTES.teacide || route === ROUTES.academy) && projects.status === 'ready' && projects.data.length > 0) {
    const row = projects.data.find(p => p.key === selected)
    const unreadable = row?.kind === 'unreadable' ? { name: row.name, open: () => onOpenRealm(row.key) } : null
    const realm = row?.kind === 'readable' ? { key: row.key, name: row.name } : null
    if (route === ROUTES.teacide) {
      return (
        <TeacidePage
          engine={engine}
          realm={realm}
          unreadable={unreadable}
          onSent={(key, sent) => {
            workspace.say({ tone: 'success', text: t.teacide.sent(sent.count) })
            // BrewQuest opens on the note, ready to draft its quests, unless
            // the page was left while they were on their way.
            if (key === workspace.getState().selected && window.location.hash === hrefOf(ROUTES.teacide)) {
              askNotes({ kind: 'brew', id: sent.noteId })
              window.location.hash = hrefOf(ROUTES.notes)
            }
          }}
        />
      )
    }

    return <AcademyPage engine={engine} realm={realm} unreadable={unreadable} />
  }
  if (route === ROUTES.hoard) return <HoardPage engine={engine} onOpenRealm={onOpenRealm} />
  if (route === ROUTES.library) return <LibraryPage engine={engine} />
  if (route === ROUTES.settings) {
    return <SettingsPage engine={engine} selected={selected} settings={state.settings} onChange={patch => void workspace.changeSettings(patch)} onCopy={onCopy} onShow={key => void realms.show(key)} onInstall={realms.install} onConnect={onConnect} />
  }
  if (projects.status === 'loading') return <Loading line={t.loading.realms} />
  if (projects.status === 'failed') return <Failed message={projects.message} onRetry={retry} />
  if (projects.data.length === 0) return <FirstRun onOpenFolder={onOpenFolder} onCopy={onCopy} />
  if (selected === null || project.status === 'none') return <Empty title={t.empty.pickTitle} line={t.empty.pickLine} />
  if (project.status === 'loading') return <Loading line={t.loading.quests} />
  if (project.status === 'failed') return <Failed message={project.message} onRetry={retry} />
  const view = project.data
  if (view.kind === 'unreadable') {
    return (
      <FailedRecord
        view={view}
        letterKeys={state.settings.letterKeys}
        isSheetOpen={isCovered}
        onRestore={() => void realms.restore(view.key)}
        onRetry={retry}
        onShow={() => void realms.show(view.key)}
        onCopy={onCopy}
      />
    )
  }
  if (route === ROUTES.notes) {
    return (
      <NotesPage
        // One page per realm, so a save still on its way lands in the realm it came from.
        key={view.key}
        engine={engine}
        realm={view}
        isCovered={isCovered}
        onProject={next => workspace.adopt(view.key, next)}
        onOpenQuest={id => onShowQuest(view.key, id)}
        onSay={(text, tone = 'success') => workspace.say({ tone, text })}
      />
    )
  }
  if (route === ROUTES.designs) {
    return (
      <DesignsPage
        engine={engine}
        realm={view.key}
        name={view.name}
        // The quest just filed, by the title it was filed under.
        onQuest={title => {
          const filed = questTitled(view, title)
          if (filed === null) window.location.hash = hrefOf(ROUTES.quests)
          else onShowQuest(view.key, filed.id)
        }}
        onSay={workspace.say}
      />
    )
  }
  if (route === ROUTES.chronicle) {
    return (
      <ChroniclePage
        engine={engine}
        realm={view.key}
        name={view.name}
        path={view.path}
        scope={state.settings.chronicleScope}
        onScope={chronicleScope => void workspace.changeSettings({ chronicleScope })}
        onFollowUp={title => onSheet({ kind: 'new', parentId: null, title })}
        onOpenRealm={onOpenRealm}
      />
    )
  }
  const flow = state.flows[view.key]
  const actions = actionsFor(view)
  if (route === ROUTES.plan || route === ROUTES.planBoard) {
    return (
      <PlanPage
        engine={engine}
        workspace={workspace}
        view={view}
        route={route}
        settings={state.settings}
        actions={actions}
        edits={edits}
        onSheet={onSheet}
        onSettings={patch => void workspace.changeSettings(patch)}
        onOpenQuest={onShowQuest}
        onOpenRealm={onOpenRealm}
        onPickRealm={realm => void workspace.pick(realm)}
        isSheetOpen={isCovered}
      />
    )
  }
  if (route === ROUTES.calendar) {
    return (
      <CalendarPage
        // One calendar per realm, so a save still on its way lands in the realm it came from.
        key={view.key}
        engine={engine}
        realm={view}
        onOpenQuest={id => onShowQuest(view.key, id)}
        onOpenNote={id => {
          askNotes({ kind: 'open', id })
          window.location.hash = hrefOf(ROUTES.notes)
        }}
        onSay={(text, tone = 'success') => workspace.say({ tone, text })}
        onClock={text => {
          workspace.say({ tone: 'info', text })
          const id = workspace.getState().toasts.at(-1)?.id

          return () => {
            if (id !== undefined) workspace.dismiss(id)
          }
        }}
      />
    )
  }
  if (route === ROUTES.branches) return <BranchesPage view={view} actions={actions} engine={engine} flow={flow} onOpen={id => onShowQuest(view.key, id)} />
  if (route === ROUTES.quests) {
    return (
      <QuestsPage
        engine={engine}
        view={view}
        picked={state.openQuests[view.key]}
        asked={asked?.realm === view.key ? asked.id : null}
        onAskedShown={onAskedShown}
        folded={state.settings.folds[view.key] ?? []}
        savedQuest={state.savedQuest}
        isRefreshing={game.status === 'loading'}
        isSheetOpen={isCovered}
        letterKeys={state.settings.letterKeys}
        edits={edits}
        flow={flow}
        actions={actions}
        questNotes={state.questNotes}
        board={state.boards[view.key]}
        onBoard={board => workspace.setBoard(view.key, board)}
        onOpen={id => workspace.openQuest(view.key, id)}
        onFold={id => void workspace.toggleFold(view.key, id)}
        onSheet={onSheet}
      />
    )
  }

  const mission = (onWork: (id: string) => void) => (
    <HomePage
      engine={engine}
      view={view}
      game={game}
      flow={flow}
      actions={actions}
      edits={edits}
      questNotes={state.questNotes}
      savedQuest={state.savedQuest}
      nav={state.settings.homeNav?.[view.key]}
      folds={state.settings.folds[view.key] ?? []}
      isSheetOpen={isCovered}
      letterKeys={state.settings.letterKeys}
      onNav={nav => workspace.rememberHomeNav(view.key, nav)}
      onFold={id => void workspace.toggleFold(view.key, id)}
      onPet={onPet}
      onSheet={onSheet}
      onSwitch={branch => flows.switchBranch(view.key, branch)}
      onWork={onWork}
    />
  )

  return (
    <RealmPage
      key={view.key}
      engine={engine}
      view={view}
      settings={state.settings}
      flow={flow}
      actions={actions}
      terminals={desk.terminals}
      stores={desk.stores}
      benches={desk.benches}
      drafts={desk.drafts}
      rooms={desk.rooms}
      mission={mission}
      arriving={desk.arriving}
      onArrived={desk.onArrived}
      onQuest={id => onShowQuest(view.key, id)}
      onSettings={patch => void workspace.changeSettings(patch)}
      onSheet={onSheet}
      onNotes={id => {
        window.location.hash = hrefOf(ROUTES.notes)
        if (id !== null) askNotes({ kind: 'open', id })
      }}
      onProblem={text => workspace.say({ tone: 'error', text, isLong: true })}
    />
  )
}

type SheetProps = { sheet: Sheet; view: ReadableView; engine: EngineApi; edits: QuestEdits; flows: QuestFlows; stores: FileStores; onClose: () => void }

const SheetView = ({ sheet, view, engine, edits, flows, stores, onClose }: SheetProps) => {
  const { key } = view
  if (sheet.kind === 'new') return <NewQuestSheet engine={engine} view={view} edits={edits} parentId={sheet.parentId} title={sheet.title} onClose={onClose} />
  if (sheet.kind === 'move') return <MoveDialog engine={engine} realm={key} quest={sheet.quest} preset={sheet.preset} edits={edits} onClose={onClose} />
  if (sheet.kind === 'seal') return <SealDialog engine={engine} realm={key} quest={sheet.quest} isActive={false} onSeal={seal => edits.seal(key, sheet.quest, seal)} onClose={onClose} />
  if (sheet.kind === 'sealActive') return <SealDialog engine={engine} realm={key} quest={sheet.quest} isActive onSeal={seal => flows.sealActive(key, sheet.quest, seal)} onClose={onClose} />
  if (sheet.kind === 'finish') return <FinishSheet realm={key} realmPath={view.path} quest={sheet.quest} logPath={view.docsLogPath} flows={flows} files={stores.openIn({ realm: key, questId: sheet.quest.id })} onClose={onClose} />

  return <RemoveDialog realm={view.key} quest={sheet.quest} chapters={sheet.chapters} edits={edits} onClose={onClose} />
}

const Frame = ({ workspace, engine }: { workspace: Workspace; engine: EngineApi }) => {
  const state = useWorkspace(workspace)
  const edits = useMemo(() => questEdits(engine, workspace), [engine, workspace])
  const flows = useMemo(() => questFlows(engine, workspace), [engine, workspace])
  const realms = useMemo(() => realmFlows(engine, workspace), [engine, workspace])
  const stores = useMemo(() => fileStores(engine), [engine])
  useEffect(() => stores.watch(), [stores])
  const benches = useMemo(makeBenches, [])
  const drafts = useMemo(() => new Map<string, string>(), [])
  const rooms = useMemo(makeRooms, [])
  const [arriving, setArriving] = useState<Arriving | null>(null)
  const terminals = useTerminals(
    engine,
    text => workspace.say({ tone: 'error', text, isLong: true }),
    // A session that opens inside Queue-tea is brought to where it shows.
    terminal => {
      const { selected, settings } = workspace.getState()
      const { mode } = workspaceOf(settings, terminal.realm)
      if (terminal.questId !== null) setArriving({ realm: terminal.realm, questId: terminal.questId })
      if (terminal.questId === null || mode === 'mission') void workspace.changeSettings({ workspaces: { ...settings.workspaces, [terminal.realm]: { mode, isDockOpen: true } } })
      if (selected !== terminal.realm) void workspace.pick(terminal.realm)
      window.location.hash = hrefOf(ROUTES.home)
    },
  )
  const [adding, setAdding] = useState<{ pick: FolderPick; isDetected: boolean } | null>(null)
  const [connecting, setConnecting] = useState<Pick<RealmLine, 'key' | 'name'> | null>(null)
  const [isPaletteOpen, setPaletteOpen] = useState(false)
  // What scrolls and what folds is as you left it when its page comes back.
  const main = useRef<HTMLDivElement>(null)
  const scrolls = useRef<Scrolls>(new Map())
  const [kept] = useState<KeptStates>(() => new Map())
  const [isSideAsked, setSideOpen] = useState(false)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [asked, setAsked] = useState<QuestAsked | null>(null)
  const route = useRoute()
  const width = useWindowWidth()
  const isTabMenu = width < TABS_ARE_A_MENU_BELOW
  const isSideFolded = width < DETAIL_IS_PAGE_BELOW
  // The realms cover the page only in a narrow window; in a wide one they
  // always show, and there's nothing to open.
  const isSideOpen = isSideAsked && isSideFolded
  const toggleSide = () => setSideOpen(!isSideOpen && isSideFolded)
  const isLow = useWindowHeight() < HUD_SCROLLS_BELOW
  const isSkyFolded = width < SKY_IS_A_BUTTON_BELOW
  const go = (to: Route) => {
    window.location.hash = hrefOf(to)
  }
  const hour = useHour()
  const [isPetted, setPetted] = useState(false)
  useEffect(() => {
    if (!isPetted) return undefined
    const timer = setTimeout(() => setPetted(false), PET_MS)

    return () => clearTimeout(timer)
  }, [isPetted])

  const readable = state.project.status === 'ready' && state.project.data.kind === 'readable' ? state.project.data : null
  const session = readable?.session.state ?? 'none'
  // The tabs of a realm that doesn't read all show the same failure. From the
  // rest of the app they're still the way back to it.
  const isBroken = state.project.status === 'ready' && state.project.data.kind === 'unreadable'
  useFrameSizes(main)
  useKeptScrolls(main, isRealmless(route) ? null : state.selected, route, scrolls)
  const isHelperPage = HELPER_PAGES.some(page => page.route === route)
  const isTab = !isHelperPage && !isRealmless(route)
  // A sheet is about a quest of the realm it opened in: it never stays over
  // another realm, or keeps the keys once its own can't be read.
  useLayoutEffect(() => setSheet(null), [state.selected, isBroken])
  // The focus as this draw begins. A page that goes takes the focus with it
  // when a key, not a press outside it, left it; the next page's heading has it.
  const wasFocused = document.activeElement !== null && document.activeElement !== document.body
  const lastRoute = useRef(route)
  useEffect(() => {
    if (lastRoute.current === route) return
    lastRoute.current = route
    setSideOpen(false)
    if (route !== ROUTES.quests) setAsked(null)
    if (wasFocused && (document.activeElement === null || document.activeElement === document.body)) landOnNextPage()
  }, [route])

  const actionsFor = (view: ReadableView): QuestActions => ({
    onStart: (quest, platform) => void flows.start(view.key, quest, platform),
    onContinueIn: (quest, platform) => void flows.continueIn(view.key, quest, platform),
    onFinish: quest => setSheet({ kind: 'finish', quest }),
    onBack: quest => void flows.back(view.key, quest),
    onBackNow: quest => void flows.backNow(view.key, quest),
    onSealActive: quest => setSheet({ kind: 'sealActive', quest }),
    onNotYet: quest => void flows.notYet(view.key, quest),
    onOpenClaude: (quest = view.active ?? undefined) => {
      if (quest !== undefined) void flows.openClaude(view.key, quest)
    },
    onCheckAgain: () => void flows.checkAgain(view.key),
    onCancel: () => flows.cancel(view.key),
    onCopy: text => void flows.copy(text),
    onStepBudget: () => void flows.stepBudget(view.key, view.budget),
  })

  // A realm picked anywhere, the one already open too, shows its Home.
  const openRealm = (key: string) => {
    setSideOpen(false)
    void workspace.pick(key)
    go(ROUTES.home)
  }
  // A quest opened from another page: Quests shows it and its details, whatever
  // the board was narrowed to and however narrow the window.
  const showQuest = (realm: string, id: string) => {
    if (workspace.getState().selected !== realm) void workspace.pick(realm)
    workspace.openQuest(realm, id)
    setAsked({ realm, id })
    go(ROUTES.quests)
  }

  const openFolder = async () => {
    const pick = await realms.openFolder(openRealm)
    if (pick !== null) setAdding({ pick, isDetected: false })
  }

  const connect = (key: string, name: string, login: string | null) => {
    void workspace.setRealmAccount(key, login)
    workspace.say({ tone: 'success', text: login === null ? t.github.disconnected(name) : t.github.connectedTo(login, name) })
  }

  const closeWon = () => {
    workspace.showWon(null)
    workspace.dismissBadges()
  }

  // ⌘N and ⌘Z, or Ctrl with them, work from every screen. Inside a text field ⌘Z is the field's,
  // and on Designs it's the editor's.
  useWindowKeys(event => {
    if (event.key === 'Escape' && state.won !== null) closeWon()
    if (!isCommand(event) || sheet !== null || isPaletteOpen) return
    const tab = TABS[Number(event.key) - 1]
    if (event.metaKey && event.ctrlKey && event.key === 's') {
      event.preventDefault()
      toggleSide()
    } else if (tab !== undefined && /^[1-9]$/.test(event.key)) {
      event.preventDefault()
      go(tab.route)
    } else if (event.key === ',') {
      event.preventDefault()
      go(ROUTES.settings)
    } else if (event.key === 'k') {
      event.preventDefault()
      setPaletteOpen(true)
    } else if (event.key === 'o') {
      event.preventDefault()
      void openFolder()
    } else if (event.key.toLowerCase() === 'n' && (event.shiftKey || event.key === 'N') && readable !== null) {
      // ⇧⌘N, from any screen: Notes opens and makes an Untitled note. The
      // Notes page's own sheets cover it, as the app's do.
      event.preventDefault()
      if (document.querySelector('[role="dialog"]') !== null) return
      newNote()
    } else if (event.key === 'n' && readable !== null) {
      event.preventDefault()
      setSheet({ kind: 'new', parentId: null })
    } else if (event.key === 'z' && !event.shiftKey && !isTyping(event.target) && route !== ROUTES.designs) {
      event.preventDefault()
      void workspace.undo()
    }
  })

  const latestMenu = useRef<(item: MenuItem) => void>(() => {})
  latestMenu.current = item => {
    if (item.kind === 'toggleRealms') toggleSide()
    else if (item.kind === 'installCommand') void realms.install()
    else if (item.kind === 'showRecord') {
      if (state.selected !== null) void realms.show(state.selected)
    } else if (item.kind === 'captureTeacide') void captureForTeacide()
    else window.dispatchEvent(menuKey(item.key, item.isMeta))
  }
  // ⌥⌘T: this window as it is, into the realm's Tea-cide tray.
  const captureForTeacide = async () => {
    const key = state.selected
    if (key === null) {
      workspace.say({ tone: 'error', text: t.teacide.captureNoRealm })

      return
    }
    const page = route === ROUTES.academy ? t.academy.title : ([...TABS, ...MORE_PAGES].find(tab => tab.route === tabOf(route) && route !== ROUTES.teacide)?.label ?? t.teacide.title)
    const answer = await ask(engine, () => engine.captureTeacide(key, t.teacide.captureLabel(page)))
    if (!answer.ok) {
      workspace.say({ tone: 'error', text: answer.message })

      return
    }
    tellTrayChanged(key)
    // On Tea-cide's own page the new card in the tray says it; elsewhere a toast does, with the way there.
    if (route !== ROUTES.teacide) workspace.say({ tone: 'success', text: t.teacide.captured(answer.data.label), action: { label: t.teacide.openTray, run: () => go(ROUTES.teacide), isGoing: true } })
  }
  // A comparison that ends while the Academy isn't showing it says so, with the way there.
  const comparing = useRef<{ key: string; realm: string; run: string } | null>(null)
  const academyShown = useRef<string | null>(null)
  academyShown.current = route === ROUTES.academy ? state.selected : null
  useEffect(
    () =>
      engine.onAcademyRun(live => {
        if (live !== null) {
          comparing.current = live

          return
        }
        const ended = comparing.current
        comparing.current = null
        if (ended === null || ended.key === academyShown.current) return
        void ask(engine, () => engine.readAcademy(ended.key)).then(answer => {
          const run = answer.ok ? answer.data.lessons.flatMap(l => l.runs).find(r => r.id === ended.run) : undefined
          // One that was stopped was stopped by the person, who knows.
          if (run?.state === 'cancelled') return
          workspace.say({
            tone: 'info',
            text: t.academy.ended(ended.realm, run === undefined ? null : chipOf(run, false).word),
            action: { label: t.academy.open, run: () => { void workspace.pick(ended.key); go(ROUTES.academy) }, isGoing: true },
          })
        })
      }),
    [engine, workspace],
  )
  useEffect(() => engine.onMenu(item => latestMenu.current(item)), [engine])

  // What brought the app forward, whether it's listening yet or not.
  useEffect(() => {
    const arrived = (opened: Opened) => void realms.arrived(opened, pick => setAdding({ pick, isDetected: true }), openRealm)
    const stop = engine.onOpened(arrived)
    void realms.takeWaiting(arrived)

    return stop
  }, [engine, realms])

  const newNote = () => {
    askNotes({ kind: 'new' })
    go(ROUTES.notes)
  }
  const openNote = (id: string) => {
    if (readable === null) return
    const show = () => {
      askNotes({ kind: 'open', id })
      go(ROUTES.notes)
    }
    // A Jot toast can outlive a realm switch; its note still belongs there.
    // Notes opens once that realm is read, unless you've gone elsewhere by then.
    const from = window.location.hash
    if (workspace.getState().selected !== readable.key) void workspace.pick(readable.key).then(() => { if (workspace.getState().selected === readable.key && window.location.hash === from) show() })
    else show()
  }
  // With Notes on screen, or about to be, the page makes the note so its list
  // stays true; elsewhere the app makes it and you stay where you are.
  const jot = (words: string, isOpening: boolean) => {
    if (readable === null) return
    if (!isOpening && route !== ROUTES.notes) {
      void jotIdea(engine, workspace, readable.key, words, openNote)
      return
    }
    askNotes({ kind: 'jot', text: words, isOpening })
    go(ROUTES.notes)
  }
  const paletteInput: Omit<PaletteInput, 'notes'> = {
    view: readable,
    realms: state.projects.status === 'ready' ? state.projects.data : [],
    onStart: quest => readable !== null && void flows.start(readable.key, quest),
    onOpenQuest: id => readable !== null && showQuest(readable.key, id),
    onFinish: () => readable?.active != null && setSheet({ kind: 'finish', quest: readable.active }),
    onBack: () => readable?.active != null && void flows.back(readable.key, readable.active),
    onOpenClaude: () => readable?.active != null && void flows.openClaude(readable.key, readable.active),
    onNewQuest: title => setSheet({ kind: 'new', parentId: null, ...(title === '' ? {} : { title }) }),
    onNewNote: newNote,
    onOpenNote: openNote,
    onJot: jot,
    onGo: go,
    onPickRealm: openRealm,
    onOpenFolder: () => void openFolder(),
  }

  const hud = () => (
    <Hud game={state.game} quest={questAheadOf(readable)} onRetry={() => void workspace.retry()} onOpenRealm={openRealm}>
      {readable !== null && <GithubChip login={state.settings.realmAccounts[readable.key] ?? null} onOpen={() => setConnecting(readable)} />}
    </Hud>
  )

  const classes = ['rm', `t-${skyOf(state.settings.sky, hour)}`, state.won === null ? moodOf(session) : 'm-cheer', isPetted ? 'pet' : '', route === ROUTES.home && readable !== null ? 'on-realm' : '', state.settings.isCalm ? 'calm' : '', isSideOpen ? 'side-open' : ''].filter(c => c !== '')

  return (
    <div class={classes.join(' ')} style={{ '--title-bar': engine.onMac ? `${TITLE_BAR_PX}px` : 'var(--space-3)' }} data-testid="root">
      <Sky />
      <Sidebar engine={engine} projects={state.projects} selected={state.selected} detected={state.detected} route={route} onPick={openRealm} onOpenFolder={() => void openFolder()} onGo={() => setSideOpen(false)} onRetry={isRealmless(route) ? () => void workspace.retry() : null} />
      <div class="frame">
        <header class="top">
          <button type="button" class="icon-btn big panel side-toggle" aria-label={t.narrow.showRealms} aria-expanded={isSideOpen} onClick={toggleSide}>
            ☰
          </button>
          {isTabMenu && (
            <select class="chip-select tab-menu" aria-label={t.narrow.section} value={isHelperPage ? route : tabOf(route)} disabled={isBroken && isTab} onChange={event => go((event.target as HTMLSelectElement).value as Route)}>
              {[...TABS, ...MORE_PAGES, ...HELPER_PAGES.filter(page => page.route === route)].map(tab => (
                <option key={tab.route} value={tab.route}>
                  {tab.label}
                </option>
              ))}
            </select>
          )}
          {!isTabMenu && <nav class="tabs panel" aria-label={t.nav.sections}>
            {TABS.map(tab =>
              isBroken && isTab ? (
                <span key={tab.route} class="tab" aria-disabled="true">
                  {tab.label}
                </span>
              ) : (
                <a key={tab.route} class={tab.route === tabOf(route) ? 'tab on' : 'tab'} href={hrefOf(tab.route)} aria-current={tab.route === tabOf(route) ? 'page' : undefined}>
                  {tab.label}
                </a>
              ),
            )}
          </nav>}
          {isSkyFolded ? <SkyButton sky={state.settings.sky} onPick={sky => void workspace.setSky(sky)} /> : <SkyDial sky={state.settings.sky} onPick={sky => void workspace.setSky(sky)} />}
          {readable !== null && (
            <button type="button" class={width >= NEW_QUEST_IS_WORDED_FROM ? 'icon-btn big panel worded' : 'icon-btn big panel'} aria-label={t.actions.newQuest} title={t.nav.newQuestTitle(keyLabel('⌘N', engine.onMac))} onClick={() => setSheet({ kind: 'new', parentId: null })}>
              <span aria-hidden="true">+</span>{width >= NEW_QUEST_IS_WORDED_FROM && ` ${t.actions.newQuest}`}
            </button>
          )}
          {/* Last, so Tab reaches the tabs, the sky and + before the HUD's row
              under them. */}
          {!isLow && hud()}
        </header>
        <div class="main" data-scroll="page" ref={main}>
          {isLow && hud()}
          {state.note !== null && (
            <p class="note panel" role="status">
              {state.note}
            </p>
          )}
          <KeptContext.Provider value={kept}>
            <CalmContext.Provider value={state.settings.isCalm}>
              <Content desk={{ terminals, stores, benches, drafts, rooms, arriving, onArrived: () => setArriving(null) }} state={state} workspace={workspace} engine={engine} route={route} edits={edits} flows={flows} actionsFor={actionsFor} isCovered={sheet !== null || isPaletteOpen} asked={asked} onAskedShown={() => setAsked(null)} onShowQuest={showQuest} onOpenRealm={openRealm} onSheet={setSheet} onCopy={text => void flows.copy(text)} onPet={() => setPetted(true)} realms={realms} onOpenFolder={() => void openFolder()} onConnect={setConnecting} />
            </CalmContext.Provider>
          </KeptContext.Provider>
        </div>
      </div>
      {/* After the panels, so a button scrolled up behind it can't take its drag
          away, and before the dialogs, which stay pressable over it. */}
      <div class="title-bar" aria-hidden="true" data-testid="title-bar" />
      {sheet !== null && readable !== null && <SheetView sheet={sheet} view={readable} engine={engine} edits={edits} flows={flows} stores={stores} onClose={() => setSheet(null)} />}
      {isPaletteOpen && <PaletteDialog key={state.selected} engine={engine} input={paletteInput} onClose={() => setPaletteOpen(false)} />}
      {adding !== null && <AddRealmDialog engine={engine} pick={adding.pick} isDetected={adding.isDetected} flows={realms} onAccount={(key, login) => void workspace.setRealmAccount(key, login)} onAdded={openRealm} onCopy={text => void flows.copy(text)} onClose={() => setAdding(null)} />}
      {connecting !== null && <ConnectDialog engine={engine} realm={connecting.name} connected={state.settings.realmAccounts[connecting.key] ?? null} onSave={login => connect(connecting.key, connecting.name, login)} onCopy={text => void flows.copy(text)} onClose={() => setConnecting(null)} />}
      {state.won !== null && <VictoryPanel won={state.won} isCalm={state.settings.isCalm} onClose={closeWon} />}
      <Toasts toasts={state.toasts} onDismiss={workspace.dismiss} />
    </div>
  )
}

// The app, told whether it runs on the Mac, so its keys have the right names.
export const App = (props: { workspace: Workspace; engine: EngineApi }) => (
  <OnMacContext.Provider value={props.engine.onMac}>
    <Frame {...props} />
  </OnMacContext.Provider>
)
