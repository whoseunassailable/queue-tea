import { useEffect, useMemo, useRef, useState } from 'preact/hooks'

import type { EngineApi, QuestRow, Settings } from '../../../../../shared/engine_api'
import { NO_FILTERS, PLAN_LANES, PLAN_STATUSES, questMatches, realmsShown } from '../../../../../shared/plan'
import type { BulkOp, PlanChange, PlanLanes, PlanQuest, PlanRealm, PlanStatus, PlanView, SavedPlanView } from '../../../../../shared/plan'
import { ROUTES } from '../../../../config/routing/routes'
import type { Route } from '../../../../config/routing/routes'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { LeftOutLine } from '../../../../core/widgets/left_out'
import { ListDetail, useListDetail } from '../../../../core/widgets/list_detail'
import { PageHeader } from '../../../../core/widgets/page_header'
import { ReadView } from '../../../../core/widgets/read_view'
import { Empty } from '../../../../core/widgets/states'
import { useWindowKeys } from '../../../../core/widgets/window_keys'
import { t } from '../../../../l10n/en'
import { PlanCalendar } from '../../../calendar/presentation/pages/plan_calendar'
import type { Sheet } from '../../../quests/presentation/pages/quests_page'
import type { QuestActions } from '../../../quests/presentation/state_management/flow_keys'
import type { QuestEdits } from '../../../quests/presentation/state_management/quest_edits'
import { isTyping } from '../../../quests/presentation/state_management/quest_keys'
import type { ReadableView, Workspace } from '../../../workspace/state_management/workspace_store'
import { boardOf, FOLD_ORDER, openCountOf, transitionOf } from '../../domain/plan_board'
import type { BoardCard, FoldStatus, Move, MoveContext } from '../../domain/plan_board'
import { backlogOf, foldKey, isFiltered, pointsOf } from '../../domain/plan_tree'
import type { ViewState } from '../../domain/saved_views'
import { planEdits } from '../state_management/plan_edits'
import { BacklogTree } from '../widgets/backlog_tree'
import { BulkBar } from '../widgets/bulk_bar'
import { PlanFilterBar } from '../widgets/plan_filters'
import { PlanPane } from '../widgets/plan_pane'
import { PlanSwitch } from '../widgets/plan_switch'
import { moveRefusalText, QuestBoard, WipControl } from '../widgets/quest_board'
import '../plan.css'

type Props = {
  engine: EngineApi
  workspace: Workspace
  view: ReadableView
  route: Route
  settings: Settings
  actions: QuestActions
  edits: QuestEdits
  onSheet: (sheet: Sheet) => void
  onSettings: (patch: Partial<Settings>) => void
  onOpenQuest: (realm: string, id: string) => void
  onOpenNote: (id: string) => void
  onOpenRealm: (realm: string) => void
  // Another realm opened from its card, staying on the board.
  onPickRealm: (realm: string) => void
  // A sheet or the palette is over the page, so Esc is theirs.
  isSheetOpen?: boolean
  newId?: () => string
}

const newViewId = () => `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

// The Quests page's row for a quest waiting in the open realm, chapters too.
const rowOf = (view: ReadableView, id: string): QuestRow | null => {
  for (const entry of [...view.ready, ...view.sealed]) {
    if (entry.quest.id === id) return entry.quest
    if (entry.kind === 'saga') {
      const chapter = entry.chapters.find(c => c.id === id)
      if (chapter !== undefined) return chapter
    }
  }

  return null
}

const withRealm = (plan: PlanView, realm: PlanRealm): PlanView => ({ ...plan, realms: plan.realms.map(r => (r.key === realm.key ? realm : r)) })

type Opened = { realm: string; id: string }
type Picked = { realm: string; ids: string[] }

// The backlog row's or board card's title button for a quest, which takes the
// focus back when its plan closes. Quotes and backslashes are escaped, so any
// key or id makes a valid selector.
const quoted = (text: string) => `"${text.replace(/["\\]/g, '\\$&')}"`
const openerOf = ({ realm, id }: Opened) => `[data-realm=${quoted(realm)}][data-quest=${quoted(id)}] :is(.pl-title, .pl-card-title)`

const Body = ({ plan, props, onChange, isBusy }: { plan: PlanView; props: Props; onChange: (key: string, change: PlanChange, said: string) => Promise<boolean>; isBusy: boolean }) => {
  const { view, route, settings, workspace } = props
  const isBoard = route === ROUTES.planBoard
  // The search, filters and saved view stay while you look at another page.
  const kept = workspace.getState().plans[view.key]
  const [state, setState] = useState<ViewState>(kept?.state ?? { filters: NO_FILTERS, search: '', lanes: 'none' })
  const [viewId, setViewId] = useState<string | null>(kept?.viewId ?? null)
  useEffect(() => workspace.setPlan(view.key, { state, viewId }), [state, viewId])
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set())
  // The board's columns that fold first when it is narrow, kept while you
  // switch views, as the swimlanes are.
  const [foldOrder, setFoldOrder] = useState<readonly FoldStatus[]>(FOLD_ORDER)
  const [picked, setPicked] = useState<Picked | null>(null)
  // The backlog and the board each open their own quest: a plan opened in one
  // doesn't follow you into the other.
  const [openedIn, setOpened] = useState<(Opened & { isBoard: boolean }) | null>(null)
  const opened: Opened | null = openedIn?.isBoard === isBoard ? openedIn : null
  // The quest whose row takes the focus back when its plan closes.
  const [lastOpened, setLastOpened] = useState<Opened | null>(null)
  const layout = useListDetail()
  const views = settings.planViews ?? []
  const known = plan.realms.map(r => r.key)
  const shownKeys = realmsShown(state.filters, view.key, known)
  const shown = plan.realms.filter(r => shownKeys.includes(r.key))
  const tags = [...new Set(shown.flatMap(r => r.quests.flatMap(q => q.tags)))].sort()
  const isFilteredNow = isFiltered(state.filters, state.search)
  // Nothing filed in the open realm, and no filter or realm picked that would need taking off.
  const isEmpty = !isFilteredNow && state.filters.realms.length === 0 && shown.every(r => r.quests.length === 0)
  const hasQuestsElsewhere = plan.realms.some(r => r.quests.length > 0)
  const realmOf = (key: string) => plan.realms.find(r => r.key === key)
  const say = (text: string, tone: 'warning' | 'success' = 'warning') => workspace.say({ tone, text })

  // Picks stay in one realm, and only quests still there count.
  const pickedRealm = picked === null ? undefined : realmOf(picked.realm)
  const pickedIds = pickedRealm === undefined || picked === null ? [] : picked.ids.filter(id => pickedRealm.quests.some(q => q.id === id))
  const pick = (realm: string, id: string) => {
    if (picked === null || picked.realm !== realm) {
      setPicked({ realm, ids: [id] })

      return
    }
    const ids = pickedIds.includes(id) ? pickedIds.filter(i => i !== id) : [...pickedIds, id]
    setPicked(ids.length === 0 ? null : { realm, ids })
  }
  const bulk = async (op: BulkOp, said: string) => {
    if (pickedRealm === undefined) return
    const isDone = await onChange(pickedRealm.key, { kind: 'bulk', ids: pickedIds, op }, said)
    if (isDone && op.kind === 'archive') setPicked(null)
  }

  const openPlan = (realm: string, id: string) => {
    setOpened({ realm, id, isBoard })
    setLastOpened({ realm, id })
    layout.open()
  }
  const closePlan = () => {
    setOpened(null)
    layout.close()
  }

  const openedRealm = opened === null ? undefined : realmOf(opened.realm)
  const openedQuest: PlanQuest | undefined = opened === null ? undefined : openedRealm?.quests.find(q => q.id === opened.id)

  const wipLimit = settings.wipLimits?.[view.key] ?? null
  const setWip = (limit: number | null) => {
    const { [view.key]: _gone, ...others } = settings.wipLimits ?? {}
    props.onSettings({ wipLimits: limit === null ? others : { ...others, [view.key]: limit } })
  }

  // The board's swimlanes and its WIP limit sit in the header's tools row,
  // with the filters, so every column's head is one short row.
  const lanesSwitch = isBoard && (
    <div class="pl-board-tools">
      <div class="seg pl-lanes" role="group" aria-label={t.plan.lanes.label}>
        <span class="hint">{t.plan.lanes.label}</span>
        {PLAN_LANES.map((lanes: PlanLanes) => (
          <button key={lanes} type="button" class={state.lanes === lanes ? 'on' : undefined} aria-pressed={state.lanes === lanes} onClick={() => setState({ ...state, lanes })}>
            {t.plan.lanes[lanes]}
          </button>
        ))}
      </div>
      <WipControl limit={wipLimit} active={view.activeQuests.length} worktrees={view.activeQuests.filter(q => q.worktreePath !== null).length} onWip={setWip} />
    </div>
  )
  const filterBar = (
    <PlanFilterBar
      state={state}
      realms={plan.realms}
      openRealm={view.key}
      tags={tags}
      views={views}
      viewId={viewId}
      onState={next => setState(next)}
      onOpenView={(saved: SavedPlanView | null) => {
        setViewId(saved?.id ?? null)
        if (saved !== null) setState({ filters: saved.filters, search: saved.search, lanes: saved.lanes })
      }}
      onViews={(next, said, open) => {
        props.onSettings({ planViews: next })
        setViewId(open)
        say(said, 'success')
      }}
      newId={props.newId ?? newViewId}
      lanes={lanesSwitch}
    />
  )

  const pane =
    openedRealm !== undefined && openedQuest !== undefined ? (
      <PlanPane
        // One pane per quest, so what's typed for one never shows on the next.
        key={`${openedRealm.key}/${openedQuest.id}`}
        realm={openedRealm}
        quest={openedQuest}
        isBusy={isBusy}
        onChange={(change, said) => onChange(openedRealm.key, change, said)}
        onInspect={id => openPlan(openedRealm.key, id)}
        onOpenInQuests={id => props.onOpenQuest(openedRealm.key, id)}
        // Over the list, or as a page, the layout has its own way to close.
        onClose={layout.isFloating ? undefined : closePlan}
      />
    ) : null

  // Esc closes the plan, wherever it shows, and the focus goes back to its row.
  useWindowKeys(event => {
    if (event.key !== 'Escape' || props.isSheetOpen === true || isTyping(event.target) || pane === null || !layout.isDetailShown) return
    event.preventDefault()
    closePlan()
  })

  const clear = () => setState({ ...state, filters: NO_FILTERS, search: '' })
  const newQuest = () => props.onSheet({ kind: 'new', parentId: null })

  // The backlog's tree, and its count beside the page's title.
  const tree = isBoard ? null : backlogOf(shown, state.filters, state.search, folded)
  const sum = tree === null ? null : pointsOf(tree.matches)
  // Every realm the plan read is in view, or only the ones named.
  // All realms only when none was left out: plan.realms drops a realm whose
  // record couldn't be read, so it alone can't say every realm is shown.
  const names = plan.unreadable.length === 0 && shown.length === plan.realms.length && shown.length > 0 ? t.plan.allRealms : shown.map(r => r.name).join(', ')
  const open = openCountOf(shown)

  const backlog = (groups: NonNullable<typeof tree>['groups']) => {
    return (
      <>
        {pickedRealm !== undefined && pickedIds.length > 0 && <BulkBar realm={pickedRealm} picked={pickedIds} isBusy={isBusy} onBulk={(op, said) => void bulk(op, said)} onClear={() => setPicked(null)} />}
        {groups.length === 0 ? (
          <NoMatch isFiltered={isFilteredNow} onClear={clear} onNew={newQuest} />
        ) : (
          <BacklogTree
            groups={groups}
            picked={new Set(pickedIds)}
            opened={opened?.id ?? null}
            isManyRealms={shown.length > 1}
            actions={{
              onOpen: openPlan,
              onPick: pick,
              onFold: (realm, id) => {
                const key = foldKey(realm, id)
                const next = new Set(folded)
                if (next.has(key)) next.delete(key)
                else next.add(key)
                setFolded(next)
              },
              onRank: (realm, quest, before) => void onChange(realm.key, { kind: 'rank', id: quest.id, before }, t.plan.ranked(quest.title)),
              onRefused: text => say(text),
              onAddChild: async (realm, parent, title) => {
                const isAdded = await onChange(realm.key, { kind: 'childQuest', parentId: parent.id, title }, t.plan.child.added(title))
                if (isAdded && folded.has(foldKey(realm.key, parent.id))) {
                  const next = new Set(folded)
                  next.delete(foldKey(realm.key, parent.id))
                  setFolded(next)
                }

                return isAdded
              },
            }}
          />
        )}
      </>
    )
  }

  const board = () => {
    // The board shows every status unless some are picked: Done is a column.
    const filters = state.filters.statuses.length === 0 ? { ...state.filters, statuses: [...PLAN_STATUSES] } : state.filters
    const cards: BoardCard[] = shown.flatMap(realm => realm.quests.filter(q => !q.isSaga && questMatches(q, filters, state.search)).map(quest => ({ quest, realm })))
    const lanes = boardOf(cards, state.lanes, t.plan.noSaga, p => t.priority[p])
    const ctx: MoveContext = { openRealm: view.key, active: view.activeQuests.length, wipLimit }
    const move = (card: BoardCard, to: PlanStatus) => {
      const transition = transitionOf(card, to, ctx)
      if (transition.kind === 'refused') {
        say(moveRefusalText(transition.refusal, card.quest.title))

        return
      }
      if (transition.kind === 'move' && !runMove(transition.move, card.quest.id)) say(t.plan.refuse.notFound)
    }
    const runMove = (kind: Move, id: string): boolean => {
      const { actions } = props
      if (kind === 'start' || kind === 'seal' || kind === 'unseal') {
        const row = rowOf(view, id)
        if (row === null) return false
        if (kind === 'start') actions.onStart(row)
        else if (kind === 'seal') props.onSheet({ kind: 'seal', quest: row })
        else void props.edits.unseal(view.key, row)

        return true
      }
      const active = view.activeQuests.find(q => q.id === id)
      if (active === undefined) return false
      if (kind === 'back') actions.onBack(active)
      else if (kind === 'sealActive') actions.onSealActive(active)
      else if (kind === 'finish') actions.onFinish(active)
      else actions.onNotYet(active)

      return true
    }
    return (
      <>
        {cards.length === 0 ? (
          <NoMatch isFiltered={isFilteredNow} onClear={clear} onNew={newQuest} />
        ) : (
          <QuestBoard
            lanes={lanes}
            ctx={ctx}
            isBusy={isBusy}
            foldOrder={foldOrder}
            onFoldOrder={setFoldOrder}
            onMove={move}
            onRefused={text => say(text)}
            onInspect={openPlan}
            onOpenRealm={props.onPickRealm}
            opened={opened}
          />
        )}
      </>
    )
  }

  const header = (
    <PageHeader
      title={t.plan.title}
      meta={
        <>
          {names}
          {names !== '' && !isEmpty && ' · '}
          {!isEmpty && <span role="status">{sum === null ? t.plan.boardSummary(open.quests, open.inPlay) : t.plan.summary(sum.quests, sum.sagas, sum.points, sum.unestimated)}</span>}
        </>
      }
      actions={<PlanSwitch route={route} />}
      tools={isEmpty ? undefined : filterBar}
    />
  )
  const unreadable = plan.unreadable[0] !== undefined && (
    <p class="note panel" role="status">
      <LeftOutLine line={t.unreadable.leftOut(t.unreadable.line(plan.unreadable.map(r => r.name)), plan.unreadable.length)} open={plan.unreadable[0]} onOpen={props.onOpenRealm} />
    </p>
  )

  if (isEmpty) {
    return (
      <main class="page pl">
        {header}
        {unreadable}
        <Empty isSlot title={t.plan.emptyTitle} line={t.plan.emptyLine}>
          <button type="button" class="btn primary" onClick={newQuest}>
            {t.actions.newQuest}
          </button>
          {/* The filters are away, so this is the way to the other realms' quests. */}
          {hasQuestsElsewhere && (
            <button type="button" class="btn" onClick={() => setState({ ...state, filters: { ...NO_FILTERS, realms: known } })}>
              {t.plan.showAllRealms}
            </button>
          )}
        </Empty>
      </main>
    )
  }

  // The backlog or the board is the list, and the opened quest's plan its
  // details: beside the list when the window is wide, over it when narrower,
  // and a page of its own when narrowest.
  return (
    <ListDetail
      layout={layout}
      page="pl"
      listClass="pl-main"
      backLabel={t.plan.pane.back}
      closeLabel={t.plan.pane.closeFloating}
      pickedSelector={lastOpened === null ? undefined : openerOf(lastOpened)}
      header={header}
      list={
        <>
          {unreadable}
          {tree === null ? board() : backlog(tree.groups)}
        </>
      }
      detail={pane}
    />
  )
}

// No quest to show: the filters hide them all, or every one is done.
const NoMatch = ({ isFiltered: isOn, onClear, onNew }: { isFiltered: boolean; onClear: () => void; onNew: () => void }) =>
  isOn ? (
    <div class="state panel">
      <p class="state-line">{t.plan.noMatch}</p>
      <button type="button" class="btn" onClick={onClear}>
        {t.plan.clearFilters}
      </button>
    </div>
  ) : (
    <Empty isSlot title={t.plan.emptyTitle} line={t.plan.emptyLine}>
      <button type="button" class="btn primary" onClick={onNew}>
        {t.actions.newQuest}
      </button>
    </Empty>
  )

// The backlog and the quest board, across realms. Planning fields live in each
// realm's own record; moves on the board go through the Quests page's flows.
const PlanLists = (props: Props) => {
  const { engine, workspace, view } = props
  const read = useEngineRead(engine, () => engine.readPlan(), [view])
  const latest = useRef(read)
  latest.current = read
  const [busy, setBusy] = useState(0)
  const edits = useMemo(
    () =>
      planEdits(engine, workspace, realm => {
        const now = latest.current.load
        if (now.status === 'ready') latest.current.adopt(withRealm(now.data, realm))
      }),
    [engine, workspace],
  )
  const change = async (key: string, plan: PlanChange, said: string): Promise<boolean> => {
    setBusy(n => n + 1)
    const answer = await edits.change(key, plan, said)
    setBusy(n => n - 1)

    return answer.ok
  }

  const lists = (
    <ReadView read={read} line={t.loading.plan}>
      {plan => <Body plan={plan} props={props} onChange={change} isBusy={busy > 0} />}
    </ReadView>
  )

  // Read, the plan draws its own page: the list and the opened quest's plan.
  if (read.load.status === 'ready') return lists

  // Until then the header has its name and the switch, so the switch stays
  // put and Calendar a press away; Body draws the full one.
  return (
    <main class="page pl">
      <PageHeader title={t.plan.title} actions={<PlanSwitch route={props.route} />} />
      {lists}
    </main>
  )
}

// Plan: the backlog and the board across realms, and the open realm's calendar.
export const PlanPage = (props: Props) => {
  const { engine, workspace, view, route } = props

  if (route !== ROUTES.planCalendar) return <PlanLists {...props} />

  return (
    <main class="page pl">
      <PlanCalendar
        // One calendar per realm, so a save still on its way lands in the realm it came from.
        key={view.key}
        engine={engine}
        realm={view}
        viewSwitch={<PlanSwitch route={route} />}
        onOpenQuest={id => props.onOpenQuest(view.key, id)}
        onOpenNote={props.onOpenNote}
        onSay={(text, tone = 'success') => workspace.say({ tone, text })}
        onClock={text => {
          workspace.say({ tone: 'info', text })
          const id = workspace.getState().toasts.at(-1)?.id

          return () => {
            if (id !== undefined) workspace.dismiss(id)
          }
        }}
      />
    </main>
  )
}
