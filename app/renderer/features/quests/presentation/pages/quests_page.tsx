import { useEffect, useRef, useState } from 'preact/hooks'

import type { Priority } from '../../../../../../types'
import type { ActiveQuest, EngineApi } from '../../../../../shared/engine_api'
import { ROUTES, hrefOf } from '../../../../config/routing/routes'
import { isCommand } from '../../../../core/domain/command_key'
import { dayOf } from '../../../../core/domain/format'
import { fewOf } from '../../../../core/domain/few'
import { useKeptState } from '../../../../core/widgets/kept_state'
import { ListDetail, useListDetail } from '../../../../core/widgets/list_detail'
import { PageHeader } from '../../../../core/widgets/page_header'
import { ShowAll } from '../../../../core/widgets/show_all'
import { Empty, Spinner } from '../../../../core/widgets/states'
import { useWindowKeys } from '../../../../core/widgets/window_keys'
import { t } from '../../../../l10n/en'
import type { QuestFlow, ReadableView } from '../../../workspace/state_management/workspace_store'
import { openRow, rowsOf, sagaHiding, stepFrom, withWholeSagas } from '../../domain/board'
import type { Row } from '../../domain/board'
import { EMPTY_BOARD, filterEntries, isFiltering, showsSection } from '../../domain/search'
import type { BoardView } from '../../domain/search'
import { runFlowKey } from '../state_management/flow_keys'
import type { QuestActions } from '../state_management/flow_keys'
import type { QuestEdits } from '../state_management/quest_edits'
import { useQuestKeys } from '../state_management/quest_keys'
import type { QuestKey } from '../state_management/quest_keys'
import { ActiveCard } from '../widgets/active_card'
import { ActiveDetail } from '../widgets/active_detail'
import { AddChapter } from '../widgets/add_chapter'
import { SharedRow } from '../widgets/shared_row'
import { SearchAndFilters, TimeControl } from '../widgets/board_tools'
import { EmptyBoard } from '../widgets/empty_board'
import { FlowCard } from '../widgets/flow_card'
import { JudgementCard } from '../widgets/judgement_card'
import { QuestDetail } from '../widgets/quest_detail'
import { QuestRowView } from '../widgets/quest_row'

// What the page opens above itself.
export type Sheet =
  | { kind: 'new'; parentId: string | null; title?: string }
  | { kind: 'seal'; quest: Row['quest'] }
  | { kind: 'sealActive'; quest: ActiveQuest }
  | { kind: 'finish'; quest: ActiveQuest }
  | { kind: 'move'; quest: Row['quest']; preset?: { id: string; title: string } }
  | { kind: 'remove'; quest: Row['quest']; chapters: number }

type PageProps = {
  engine: EngineApi
  view: ReadableView
  picked: string | undefined
  // A quest opened from another page, until it's shown here.
  asked: string | null
  onAskedShown: () => void
  folded: readonly string[]
  savedQuest: string | null
  isRefreshing: boolean
  isSheetOpen: boolean
  letterKeys: boolean
  edits: QuestEdits
  flow: QuestFlow | undefined
  actions: QuestActions
  questNotes: Record<string, string>
  board: BoardView | undefined
  onBoard: (board: BoardView) => void
  onOpen: (id: string) => void
  onFold: (id: string) => void
  onSheet: (sheet: Sheet) => void
}

// The list item to focus again once the details close: the quest in hand's
// title on its card when that's what's open, otherwise the board's picked row.
export const pickedSelectorOf = (activeId: string | null) =>
  activeId === null ? '.qrow.sel .qrow-open' : `.active-q[aria-labelledby="active-title-${activeId.replace(/["\\]/g, '\\$&')}"] .title-btn`

const IN_HAND_SHOWN = 3

export const QuestsPage = ({ engine, view, picked, asked, onAskedShown, folded, savedQuest, isRefreshing, isSheetOpen, letterKeys, edits, flow, actions, questNotes, board, onBoard, onOpen, onFold, onSheet }: PageProps) => {
  const shown = board ?? EMPTY_BOARD
  const { filters } = shown
  const isNarrowed = isFiltering(shown)
  // While it's narrowed a fold can't hide a match.
  const foldsNow = isNarrowed ? [] : folded
  const narrow = (entries: typeof view.ready) => withWholeSagas(rowsOf(filterEntries(entries, shown, view.activeSaga, view.budget), foldsNow), view)
  const ready = showsSection(filters, 'ready') ? narrow(view.ready) : []
  const sealed = showsSection(filters, 'sealed') ? narrow(view.sealed) : []
  const rows = [...ready, ...sealed]
  const open = openRow(rows, picked)
  const isEmpty = view.ready.length === 0 && view.sealed.length === 0
  // A realm with no quests at all has nothing to search or filter.
  const hasNoQuests = isEmpty && view.activeQuests.length === 0
  // The pane shows the quest in hand once it's picked, and while it stays so.
  const activeOpen = view.activeQuests.find(quest => quest.id === picked) ?? null
  // The first few of the quests being worked on, or all of them while it's
  // narrowed. One that asks whether it's done always shows: it waits for you.
  const [isAllInHand, setAllInHand] = useKeptState(`quests/all/${view.key}`, false)
  const working = fewOf(view.activeQuests.filter(quest => quest.review === null), IN_HAND_SHOWN, isAllInHand || isNarrowed, activeOpen?.id ?? null)
  const search = shown.search.trim()
  const searchBox = useRef<HTMLInputElement>(null)
  const layout = useListDetail(asked !== null)
  // A quest opened from another page shows with its details, so whatever hides
  // it here gives way: the search and filters first, then its saga's fold.
  useEffect(() => {
    if (asked === null) return
    const isShown = activeOpen?.id === asked || rows.some(row => row.quest.id === asked)
    const saga = isShown || isNarrowed ? null : sagaHiding(view, asked, folded)
    if (!isShown && isNarrowed) onBoard(EMPTY_BOARD)
    else if (saga !== null) onFold(saga)
    else {
      layout.open(false)
      onAskedShown()
    }
  })
  // From a row, the press says whether it was the keyboard's; from Enter
  // with no row focused, it was.
  const openDetail = (id: string, isByKeys?: boolean) => {
    onOpen(id)
    layout.open(isByKeys)
  }
  const [dragged, setDragged] = useState<Row | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  const endDrag = () => {
    setDragged(null)
    setOverId(null)
  }
  const dragOver = (row: Row, event: DragEvent) => {
    if (dragged === null || dragged.quest.id === row.quest.id) return
    // Only a row that takes the drop cancels the event.
    event.preventDefault()
    setOverId(row.quest.id)
  }
  const drop = (row: Row) => {
    const from = dragged
    endDrag()
    if (from !== null && from.quest.id !== row.quest.id) onSheet({ kind: 'move', quest: from.quest, preset: { id: row.quest.id, title: row.quest.title } })
  }
  useWindowKeys(event => {
    if (event.key === 'f' && isCommand(event)) {
      event.preventDefault()
      searchBox.current?.focus()
    }
  })
  const last = view.victories[0]?.finished ?? null

  const remove = (row: Row) => {
    if (row.sagaOf !== null) onSheet({ kind: 'remove', quest: row.quest, chapters: row.sagaOf.chapters.length })
    else void edits.remove(view.key, row.quest)
  }
  const unseal = (row: Row) => {
    if (row.quest.sealedBecause !== null) void edits.unseal(view.key, row.quest)
  }
  const toggleActiveSaga = (row: Row) => void edits.setActiveSaga(view.key, view.activeSagaId === row.quest.id ? null : row.quest)

  const canStart = (row: Row | null): row is Row => row !== null && row.quest.sealedBecause === null && flow?.kind !== 'working'

  useQuestKeys(!isSheetOpen, letterKeys, (key: QuestKey) => {
    if (key.kind === 'cancel' && layout.isFloating && layout.isOpen) {
      layout.close()

      return
    }
    if (key.kind === 'detail') {
      if (open !== null) openDetail(open.quest.id, true)

      return
    }
    if (runFlowKey(key, activeOpen === null ? view : { ...view, active: activeOpen }, flow, actions)) return
    if (key.kind === 'start') {
      if (canStart(open)) actions.onStart(open.quest)

      return
    }
    if (key.kind === 'up' || key.kind === 'down') {
      const next = stepFrom(rows, open?.quest.id, key.kind === 'up' ? -1 : 1)
      if (next !== null) onOpen(next.quest.id)

      return
    }
    if (open === null) return
    if (key.kind === 'fold' || key.kind === 'unfold') {
      if (open.sagaOf !== null && (key.kind === 'fold') !== open.isFolded) onFold(open.quest.id)
      else if (key.kind === 'fold' && open.quest.parents[0] !== undefined) onOpen(open.quest.parents[0].id)
    } else if (key.kind === 'priority') {
      if (key.priority !== open.quest.priority) void edits.setPriority(view.key, open.quest, key.priority)
    } else if (key.kind === 'playNext') void edits.togglePlayNext(view.key, open.quest)
    else if (key.kind === 'seal') onSheet({ kind: 'seal', quest: open.quest })
    else if (key.kind === 'unseal') unseal(open)
    else if (key.kind === 'partOf') onSheet({ kind: 'move', quest: open.quest })
    else if (key.kind === 'activeSaga') toggleActiveSaga(open)
    else remove(open)
  })

  const rowOf = (row: Row) => (
    <QuestRowView
      key={row.quest.id}
      row={row}
      isOpen={activeOpen === null && row.quest.id === open?.quest.id}
      isSaved={row.quest.id === savedQuest}
      onOpen={openDetail}
      onFold={onFold}
      onAddChild={id => onSheet({ kind: 'new', parentId: id })}
      onPriority={(r, priority: Priority) => void edits.setPriority(view.key, r.quest, priority)}
      search={search}
      isDropTarget={row.quest.id === overId}
      onDragStart={setDragged}
      onDragEnd={endDrag}
      onDragOver={dragOver}
      onDrop={drop}
    />
  )
  // Each unfolded saga ends with the chapters it shares with another saga,
  // whose rows stand there, then its Add a chapter row.
  const withAdds = (list: Row[]) =>
    list.flatMap((row, i) => {
      const next = list[i + 1]
      const saga = row.isChapter ? [...list.slice(0, i)].reverse().find(r => r.sagaOf !== null) : row
      const endsSaga = saga?.sagaOf != null && !saga.isFolded && next?.isChapter !== true
      if (!endsSaga || saga?.sagaOf == null) return [rowOf(row)]
      const shared = saga.sagaOf.shared.map(chapter => <SharedRow key={`shared-${saga.quest.id}-${chapter.id}`} chapter={chapter} onOpen={openDetail} />)

      return [rowOf(row), ...shared, <AddChapter key={`add-${saga.quest.id}`} realm={view.key} saga={saga.quest} edits={edits} />]
    })

  // The search and filters narrow every section here, so they sit in the page's header, which stays.
  const tools = (
    <SearchAndFilters
      view={shown}
      hasTime={view.budget !== null}
      searchBox={searchBox}
      onChange={patch => onBoard({ ...shown, ...patch })}
      onClear={() => onBoard({ ...shown, filters: EMPTY_BOARD.filters })}
    />
  )

  return (
    <ListDetail
      layout={layout}
      page="quests"
      listClass="qlist"
      backLabel={t.narrow.back}
      closeLabel={t.narrow.closeDetail}
      pickedSelector={pickedSelectorOf(activeOpen?.id ?? null)}
      header={<PageHeader title={t.nav.quests} meta={view.name} metaIsScope tools={hasNoQuests ? undefined : tools} />}
      listScroll={JSON.stringify(shown)}
      detailScroll={(activeOpen ?? open?.quest)?.id}
      list={<>
        {flow !== undefined && <FlowCard flow={flow} actions={actions} />}
        {flow === undefined && view.activeQuests.length > 0 && (
          <div class="q-inhand" id="q-inhand">
            {view.activeQuests.map(active => active.review !== null
              ? showsSection(filters, 'judgement') && <JudgementCard key={active.id} active={active} session={active.session ?? view.session} actions={actions} kind="compact" />
              : working.shown.includes(active) && showsSection(filters, 'active') && <ActiveCard key={active.id} active={active} session={active.session ?? view.session} actions={actions} kind="compact" onDetail={() => openDetail(active.id)} />)}
            {working.canFold && !isNarrowed && showsSection(filters, 'active') && (isAllInHand || working.shown.length < working.total) && <ShowAll total={working.total} what={t.realm.activeQuests} list="q-inhand" isOpen={isAllInHand} onToggle={() => setAllInHand(!isAllInHand)} />}
          </div>
        )}
        {hasNoQuests && (
          <Empty isSlot title={t.empty.boardTitle} line={t.empty.boardLine}>
            <button type="button" class="btn primary" onClick={() => onSheet({ kind: 'new', parentId: null })}>
              {t.actions.newQuest}
            </button>
          </Empty>
        )}
        {!hasNoQuests && showsSection(filters, 'ready') && <section class="board-list panel" aria-labelledby="qb-h">
          <div class="sec-row">
            <h2 id="qb-h">{t.board.title}</h2>
            <span class="sec-sub">{t.board.counts(view.canStart, view.sealedCount)}</span>
            <TimeControl budget={view.budget} onStep={actions.onStepBudget} />
            {isRefreshing && (
              <span class="sec-sub" role="status">
                <Spinner />
                {t.loading.stillReading}
              </span>
            )}
          </div>
          {view.activeSaga !== null && <p class="saga-line">{t.board.activeSaga(view.activeSaga)}</p>}
          {isEmpty && <EmptyBoard onNewQuest={() => onSheet({ kind: 'new', parentId: null })} />}
          {!isEmpty && ready.length === 0 && !isNarrowed && <p class="hint">{t.empty.allSealed}</p>}
          {isNarrowed && rows.length === 0 && (
            <p class="hint">
              {t.filters.noMatch(search)}{' '}
              {/* With only filters on, the chips above are the way out. */}
              {search !== '' && (
                <button type="button" class="link-btn" onClick={() => onBoard({ ...shown, search: '' })}>
                  {t.filters.clearSearch}
                </button>
              )}
            </p>
          )}
          {ready.length > 0 && <ul class="rows">{withAdds(ready)}</ul>}
          {!isEmpty && (
            <button type="button" class="add-row" onClick={() => onSheet({ kind: 'new', parentId: null })}>
              + {t.actions.newQuest}
            </button>
          )}
        </section>}
        {showsSection(filters, 'sealed') && (
          <section class="fold panel" aria-label={t.board.sealed}>
            <h2>{t.board.sealed}</h2>
            <span class="sec-sub">{sealed.length === 0 ? `0 · ${t.board.sealedNone}` : view.sealedCount}</span>
            {sealed.length > 0 && <ul class="rows sealed-rows">{sealed.map(rowOf)}</ul>}
          </section>
        )}
        {showsSection(filters, 'victories') && (
          <section class="fold panel" aria-label={t.board.victories}>
            <h2>{t.board.victories}</h2>
            <span class="sec-sub">{t.board.victoriesLine(view.victoryCount, last === null ? null : dayOf(last))}</span>
            {view.victoryCount > 0 && <a class="link-btn" href={hrefOf(ROUTES.chronicle)}>{t.board.victoriesLink}</a>}
          </section>
        )}
      </>}
      // With no quest at all there is none to pick, so the empty text takes the width.
      detail={hasNoQuests ? null : activeOpen !== null ? <ActiveDetail engine={engine} realm={view.key} active={activeOpen} isSaved={activeOpen.id === savedQuest} edits={edits} /> : <QuestDetail
        engine={engine}
        realm={view.key}
        row={open}
        isBusy={flow?.kind === 'working'}
        note={open === null ? undefined : questNotes[open.quest.id]}
        onStart={platform => canStart(open) && actions.onStart(open.quest, platform)}
        allowance={view.session.allowance}
        isActiveSaga={open !== null && view.activeSagaId === open.quest.id}
        isSaved={open !== null && open.quest.id === savedQuest}
        edits={edits}
        onSeal={() => open !== null && onSheet({ kind: 'seal', quest: open.quest })}
        onUnseal={() => open !== null && unseal(open)}
        onPartOf={() => open !== null && onSheet({ kind: 'move', quest: open.quest })}
        onRemove={() => open !== null && remove(open)}
        onPlayNext={() => open !== null && void edits.togglePlayNext(view.key, open.quest)}
        onActiveSaga={() => open !== null && toggleActiveSaga(open)}
      />}
    />
  )
}
