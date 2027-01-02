import { useEffect, useMemo, useRef, useState } from 'preact/hooks'

import type { EngineApi, GameView, HomeGroup, HomeNav, LiveFacts, SessionState } from '../../../../../shared/engine_api'
import { isCommand } from '../../../../core/domain/command_key'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { GROWS_AT, HOME_BADGES } from '../../../../core/constants/constants'
import { dayOf, formatMinutes } from '../../../../core/domain/format'
import { totalsOf } from '../../../../core/domain/totals'
import type { Totals } from '../../../../core/domain/totals'
import { Dragon } from '../../../../core/widgets/art'
import { useKeptState } from '../../../../core/widgets/kept_state'
import { ListDetail, useListDetail } from '../../../../core/widgets/list_detail'
import { Notice } from '../../../../core/widgets/states'
import { useWindowKeys } from '../../../../core/widgets/window_keys'
import { t } from '../../../../l10n/en'
import { EMPTY_BOARD } from '../../../quests/domain/search'
import type { BoardView } from '../../../quests/domain/search'
import type { Sheet } from '../../../quests/presentation/pages/quests_page'
import { runFlowKey } from '../../../quests/presentation/state_management/flow_keys'
import type { QuestActions } from '../../../quests/presentation/state_management/flow_keys'
import type { QuestEdits } from '../../../quests/presentation/state_management/quest_edits'
import { useQuestKeys } from '../../../quests/presentation/state_management/quest_keys'
import { SearchAndFilters, TimeControl } from '../../../quests/presentation/widgets/board_tools'
import { EmptyBoard } from '../../../quests/presentation/widgets/empty_board'
import { FlowCard } from '../../../quests/presentation/widgets/flow_card'
import type { Load, QuestFlow, ReadableView } from '../../../workspace/state_management/workspace_store'
import { allItemsOf, canStartRow, dashboardOf, FIRST_NAV, groupsOf, nextUpOf, pickedOf, shownOf, stepItem, toggleGroup, visibleItemsOf } from '../../domain/dashboard'
import type { Opened } from '../../domain/dashboard'
import { ActiveHomeCard, HomeGroupView, NextUp, RowHomeCard } from '../widgets/home_cards'
import { HomeDetail } from '../widgets/home_detail'
import '../home.css'

// The game as Home shows it: null while it loads or failed, and unknown while
// a record can't be read, so the dragon and badges never show a reset.
const totalsFrom = (game: Load<GameView>): Totals<GameView> | null => (game.status === 'ready' ? totalsOf(game.data, game.data.unreadable) : null)

const Lair = ({ game, session, onPet }: { game: Load<GameView>; session: SessionState; onPet: () => void }) => {
  const totals = totalsFrom(game)
  // Loading and unknown draw the same placeholder dragon, named only as yours.
  const stage = totals?.kind === 'known' ? totals.game.stage : 'hatchling'

  return (
    <section class="lair" aria-label={totals?.kind === 'unknown' ? t.unreadable.dragon : t.dragon.plaque(t.stage[stage])}>
      <Dragon stage={stage} onPet={onPet} />
      <div class="plaque panel">
        <span class="plaque-name">{totals?.kind === 'unknown' ? t.unreadable.dragon : t.dragon.plaque(t.stage[stage])}</span>
        {totals?.kind === 'known' && <span class="plaque-sub">{t.dragon.level(totals.game.level, GROWS_AT[stage])}</span>}
        {totals?.kind === 'unknown' && (
          <span class="plaque-sub" title={totals.line}>
            {t.unreadable.levelHead}
          </span>
        )}
        <span class="plaque-mood">{t.mood[session]}</span>
      </div>
    </section>
  )
}

const Glory = ({ view, game }: { view: ReadableView; game: Load<GameView> }) => {
  const totals = totalsFrom(game)
  const known = totals?.kind === 'known' ? totals.game : null

  return (
    <section class="glory panel" aria-labelledby="g-title">
      <div class="sec-h">
        <h2 id="g-title">{t.glory.title}</h2>
        {known !== null && <span class="sec-sub">{t.glory.line(known.victories)}</span>}
      </div>
      {view.victories.length === 0 && <p class="hint">{totals?.kind === 'unknown' || (known !== null && known.victories > 0) ? t.empty.noVictoriesHere : t.empty.noVictories}</p>}
      {view.victories.map(v => (
        <p key={v.id} class="victory-row">
          <span>{v.title}</span>
          <span class="v-meta">{t.glory.victory(dayOf(v.finished), formatMinutes(v.minutes), v.xp)}</span>
        </p>
      ))}
      {known !== null && (
        <ul class="badges" aria-label={t.glory.badges}>
          {[...known.badges]
            .sort((a, b) => Number(b.earnedOn !== null) - Number(a.earnedOn !== null))
            .slice(0, HOME_BADGES)
            .map(badge => (
              <li key={badge.id} class={badge.earnedOn === null ? 'badge' : 'badge got'}>
                <span>
                  <b>{t.badges[badge.id]}</b>
                  <i>{badge.earnedOn === null ? t.glory.progress(badge.have, badge.need) : t.glory.earned(dayOf(badge.earnedOn))}</i>
                </span>
              </li>
            ))}
        </ul>
      )}
    </section>
  )
}

// What git shows that the record doesn't: drift, and the quest's branch not
// checked out. Each sits in a warning strip, like the commit warning above it,
// so it never floats bare on the sky.
const LiveLines = ({ live, onSwitch }: { live: LiveFacts | null; onSwitch: () => void }) => (
  <>
    {live?.drift.map(line => (
      <p key={line} class="warning-strip panel" role="status">
        <span class="grow">{line}</span>
      </p>
    ))}
    {live?.mismatch != null && (
      <p class="warning-strip panel" role="status">
        <span class="grow">{live.mismatch.uncommitted === null ? t.live.mismatch(live.mismatch.on, live.mismatch.branch) : t.live.mismatchHeld(live.mismatch.on, live.mismatch.branch)}</span>
        {live.mismatch.uncommitted === null && (
          <button type="button" class="chip-btn" onClick={onSwitch}>
            {t.live.switch}
          </button>
        )}
      </p>
    )}
  </>
)

type HomeProps = {
  engine: EngineApi
  view: ReadableView
  game: Load<GameView>
  flow: QuestFlow | undefined
  actions: QuestActions
  edits: QuestEdits
  questNotes: Record<string, string>
  savedQuest: string | null
  // What Home remembers of this realm, and the sagas folded, as on Quests.
  nav: HomeNav | undefined
  folds: readonly string[]
  isSheetOpen: boolean
  letterKeys: boolean
  onNav: (nav: HomeNav) => void
  onFold: (id: string) => void
  onPet: () => void
  onSheet: (sheet: Sheet) => void
  onSwitch: (branch: string) => Promise<boolean>
  // A quest in hand's own view, in Companion.
  onWork: (id: string) => void
}

const ALL_FOLDED: Opened = { active: false, ready: false, sealed: false }
const ALL_OPENED: Opened = { active: true, ready: true, sealed: true }

export const HomePage = ({ engine, view, game, flow, actions, edits, questNotes, savedQuest, nav, folds, isSheetOpen, letterKeys, onNav, onFold, onPet, onSheet, onSwitch, onWork }: HomeProps) => {
  const read = useEngineRead(engine, () => engine.readLive(view.key), [view.key, view.active?.id, view.active?.branch])
  const [dismissed, setDismissed] = useState<string | null>(null)
  const live = read.load.status === 'ready' ? read.load.data : null
  // A git read that failed, now or on a refresh, in plain words with Try again,
  // and the engine's own words on hover. In the quest's card it's "this quest";
  // elsewhere it names the quest, so it can't read as the one above it.
  const gitDetail = read.note ?? (read.load.status === 'failed' ? read.load.message : null)
  const gitNoticeOf = (line: string) => (gitDetail === null ? null : <Notice line={line} detail={gitDetail} onRetry={read.refresh} />)
  const warning = live?.warning != null && live.warning !== dismissed ? live.warning : null
  const switchBranch = () => {
    if (live?.mismatch?.uncommitted === null) void onSwitch(live.mismatch.branch).then(isDone => isDone && read.refresh())
  }

  // Home keeps its own search, so narrowing it leaves Quests as it was.
  const [board, setBoard] = useState<BoardView>(EMPTY_BOARD)
  const [allOf, setAllOf] = useKeptState(`home/all/${view.key}`, ALL_FOLDED)
  const remembered = nav ?? FIRST_NAV
  const dashboard = useMemo(() => dashboardOf(view, board, folds), [view, board, folds])
  const groups = useMemo(() => groupsOf(dashboard), [dashboard])
  const items = useMemo(() => allItemsOf(groups), [groups])
  // A search or a filter shows every match: what it leaves out is enough.
  const opened = dashboard.isNarrowed ? ALL_OPENED : allOf
  const nextUp = useMemo(() => nextUpOf(view), [view])
  const picked = pickedOf(items, remembered.open, nextUp)
  const pickedId = picked?.id ?? null
  const search = board.search.trim()
  const isBusy = flow?.kind === 'working'

  const layout = useListDetail()
  const { list } = layout
  // The list keeps the picked card in view as the arrows move it. Only the
  // arrows: a pick that arrives with the page, or from a click, would scroll
  // the whole screen and hide the tabs under the title bar.
  const isMovedByKeys = useRef(false)
  useEffect(() => {
    if (!isMovedByKeys.current) return
    isMovedByKeys.current = false
    list.current?.querySelector('.hcard.on')?.scrollIntoView?.({ block: 'nearest' })
  }, [pickedId])

  const pick = (id: string) => onNav({ ...remembered, open: id })
  const pickAndOpen = (id: string) => {
    pick(id)
    layout.open()
  }
  // A quest started from Home is picked, so its details follow it into hand.
  const homeActions: QuestActions = {
    ...actions,
    onStart: (quest, platform) => {
      pick(quest.id)
      actions.onStart(quest, platform)
    },
  }
  const toggle = (group: HomeGroup) => onNav({ ...remembered, folded: toggleGroup(remembered.folded, group) })

  const searchBox = useRef<HTMLInputElement>(null)
  useWindowKeys(event => {
    if (event.key === 'f' && isCommand(event)) {
      event.preventDefault()
      searchBox.current?.focus()
    }
  })

  useQuestKeys(!isSheetOpen, letterKeys, key => {
    if (key.kind === 'cancel' && layout.isFloating && layout.isOpen) {
      layout.close()

      return true
    }
    // The keys for the quest in hand act on the one picked, else the first.
    const inHand = picked?.kind === 'active' ? picked.quest : view.active
    if (runFlowKey(key, inHand === null ? view : { ...view, active: inHand }, flow, actions)) return true
    if (key.kind === 'up' || key.kind === 'down') {
      const next = stepItem(visibleItemsOf(groups, remembered.folded, opened, pickedId), pickedId, key.kind === 'up' ? -1 : 1)
      if (next !== null) {
        isMovedByKeys.current = true
        pick(next.id)
      }
    } else if (key.kind === 'detail' && picked !== null) layout.open(true)
    else if (key.kind === 'start') {
      const quest = picked?.kind === 'row' && canStartRow(picked.row) ? picked.row.quest : nextUp
      if (quest === null) return false
      if (!isBusy) homeActions.onStart(quest)
    } else if (key.kind === 'seal') {
      if (picked?.kind === 'row' && picked.row.quest.sealedBecause === null) onSheet({ kind: 'seal', quest: picked.row.quest })
      else if (inHand !== null) actions.onSealActive(inHand)
      else return false
    } else if (key.kind === 'switch') switchBranch()
    else if (key.kind === 'dismiss' && warning !== null) setDismissed(warning)
    else return false

    return true
  })

  const isOn = (id: string) => id === pickedId
  // The git notice belongs to the quest in hand's card; when that card isn't
  // on screen, it sits at the top of the realm's quests instead.
  const isNoticeInCard = layout.isDetailShown && picked?.kind === 'active' && picked.quest.id === view.active?.id && picked.quest.review === null
  const isEmpty = view.ready.length === 0 && view.sealed.length === 0
  const isNothing = dashboard.isNarrowed && items.length === 0
  const few = (group: HomeGroup) => shownOf(group, groups[group], opened[group], pickedId)
  const shown = (group: HomeGroup) => few(group).shown
  const groupProps = (group: HomeGroup) => ({
    id: `hg-${group}`,
    label: t.home.groups[group],
    what: t.home.groupHolds[group],
    count: groups[group].length,
    shown: shown(group).length,
    isFolded: remembered.folded.includes(group),
    isAll: opened[group],
    canFold: few(group).canFold && !dashboard.isNarrowed,
    onToggle: () => toggle(group),
    onAll: () => setAllOf({ ...allOf, [group]: !allOf[group] }),
  })
  const rowCards = (group: 'ready' | 'sealed') => (
    <ul class="hcards">
      {shown(group).map(item =>
        item.kind === 'row' ? <RowHomeCard key={item.id} row={item.row} isBusy={isBusy} isPicked={isOn(item.id)} onPick={pickAndOpen} onStart={quest => homeActions.onStart(quest)} onFold={onFold} /> : null,
      )}
    </ul>
  )

  return (
    <ListDetail
      layout={layout}
      page="home"
      listClass="home-list"
      detailClass="home-detail"
      backLabel={t.home.back}
      closeLabel={t.narrow.closeDetail}
      pickedSelector=".hcard.on .hc-pick"
      // Home's page heading, read out but not drawn: the dragon and the quests
      // say where you are. Focus lands on it when nothing else is left to.
      header={<h1 class="visually-hidden">{t.nav.home}</h1>}
      listScroll={JSON.stringify(board)}
      detailScroll={pickedId ?? undefined}
      list={
        <>
          <Lair game={game} session={view.session.state} onPet={onPet} />
          {warning !== null && (
            <div class="warning-strip panel" role="alert">
              <span class="grow">{warning}</span>
              <button type="button" class="chip-btn" onClick={() => setDismissed(warning)}>
                {t.actions.ok}
              </button>
            </div>
          )}
          {flow === undefined ? (
            <NextUp next={nextUp} hasActive={view.activeQuests.length > 0} hasWaiting={view.ready.length > 0} session={view.session} isBusy={isBusy} actions={homeActions} onNew={() => onSheet({ kind: 'new', parentId: null })} />
          ) : (
            <FlowCard flow={flow} actions={actions} />
          )}
          <LiveLines live={live} onSwitch={switchBranch} />
          <section class="home-quests panel" aria-labelledby="home-list-title">
            <div class="sec-h">
              <h2 id="home-list-title">{t.home.list(view.name)}</h2>
              <span class="sec-sub">{t.home.counts(view.activeQuests.length, view.canStart, view.sealedCount)}</span>
            </div>
            {!isNoticeInCard && gitNoticeOf(t.live.couldntCheckFor(view.active?.title ?? null))}
            <SearchAndFilters view={board} hasTime={view.budget !== null} searchBox={searchBox} onChange={patch => setBoard({ ...board, ...patch })} onClear={() => setBoard({ ...board, filters: EMPTY_BOARD.filters })} />
            {isNothing && (
              <p class="hint">
                {t.filters.noMatch(search)}{' '}
                {search !== '' && (
                  <button type="button" class="link-btn" onClick={() => setBoard({ ...board, search: '' })}>
                    {t.filters.clearSearch}
                  </button>
                )}
              </p>
            )}
            <HomeGroupView {...groupProps('active')}>
              {groups.active.length === 0 ? (
                <p class="hint">{t.home.noneActive}</p>
              ) : (
                <ul class="hcards">
                  {shown('active').map(item =>
                    item.kind === 'active' ? <ActiveHomeCard key={item.id} quest={item.quest} session={item.quest.session ?? view.session} actions={actions} isPicked={isOn(item.id)} onPick={pickAndOpen} /> : null,
                  )}
                </ul>
              )}
            </HomeGroupView>
            <HomeGroupView {...groupProps('ready')} side={<TimeControl budget={view.budget} onStep={actions.onStepBudget} />}>
              {isEmpty && <EmptyBoard onNewQuest={() => onSheet({ kind: 'new', parentId: null })} />}
              {!isEmpty && groups.ready.length === 0 && !dashboard.isNarrowed && <p class="hint">{t.empty.allSealed}</p>}
              {groups.ready.length > 0 && rowCards('ready')}
            </HomeGroupView>
            <HomeGroupView {...groupProps('sealed')}>
              {groups.sealed.length === 0 ? <p class="hint">{t.home.noneSealed}</p> : rowCards('sealed')}
            </HomeGroupView>
          </section>
          <Glory view={view} game={game} />
        </>
      }
      detail={view.activeQuests.length + view.ready.length + view.sealed.length === 0 ? null : <HomeDetail engine={engine} view={view} picked={picked} flow={flow} actions={homeActions} edits={edits} questNotes={questNotes} savedQuest={savedQuest} onSheet={onSheet} onWork={onWork} liveNotice={isNoticeInCard ? gitNoticeOf(t.live.couldntCheck) : null} />}
    />
  )
}
