import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks'

import { PLAN_LIMITS, PLAN_STATUSES } from '../../../../../shared/plan'
import type { PlanStatus } from '../../../../../shared/plan'
import { fewOf } from '../../../../core/domain/few'
import { ShowAll } from '../../../../core/widgets/show_all'
import { PriorityTag } from '../../../../core/widgets/tags'
import { t } from '../../../../l10n/en'
import { DueTag } from '../../../calendar/presentation/widgets/due_tag'
import { countIn, DONE_SHOWN, folded, isFoldable, openWaits, targetsOf, transitionOf, unfolded } from '../../domain/plan_board'
import type { BoardCard, BoardLane, FoldStatus, MoveContext, MoveRefusal } from '../../domain/plan_board'

// Why a card can't go where it was dragged, in words that say what to do.
export const moveRefusalText = (refusal: MoveRefusal, title: string): string => {
  switch (refusal.code) {
    case 'otherRealm':
      return t.plan.refuse.otherRealm(refusal.realm)
    case 'wip':
      return t.plan.refuse.wip(refusal.limit)
    case 'stillWaits':
      return t.plan.refuse.stillWaits(title, refusal.waits.join(', '))
    case 'unsealFirst':
      return t.plan.refuse.unsealFirst(title)
    case 'startFirst':
      return t.plan.refuse.startFirst(title)
    case 'review':
      return t.plan.refuse.review
    case 'victory':
      return t.plan.refuse.victory
  }
}

type Props = {
  lanes: readonly BoardLane[]
  ctx: MoveContext
  isBusy: boolean
  // Which columns fold first when the board is narrow; the board's own width
  // decides how many do.
  foldOrder: readonly FoldStatus[]
  // Whether Done shows every quest, and whether a search or a filter is on.
  isDoneOpen: boolean
  isNarrowed: boolean
  onDoneOpen: (isOpen: boolean) => void
  onFoldOrder: (order: FoldStatus[]) => void
  onMove: (card: BoardCard, to: PlanStatus) => void
  onRefused: (text: string) => void
  onInspect: (realm: string, id: string) => void
  onOpenRealm: (realm: string) => void
  // The quest whose plan is open, marked on its card as the backlog marks its row.
  opened: { realm: string; id: string } | null
}

const keyOf = (realm: string, id: string) => `${realm}/${id}`
const cardKey = (card: BoardCard) => keyOf(card.realm.key, card.quest.id)

const Card = ({ card, ctx, isBusy, isOpen, onDrag, onTry, onInspect, onOpenRealm }: { card: BoardCard; ctx: MoveContext; isBusy: boolean; isOpen: boolean; onDrag: (card: BoardCard | null) => void; onTry: (card: BoardCard, to: PlanStatus) => void } & Pick<Props, 'onInspect' | 'onOpenRealm'>) => {
  const { quest, realm } = card
  const id = useId()
  const isHere = realm.key === ctx.openRealm
  const targets = targetsOf(card, ctx)
  // Every other column is offered, so a move that can't happen says why.
  const choices = isHere && quest.status !== 'done' ? PLAN_STATUSES.filter(s => s !== quest.status) : []
  const waits = openWaits(quest, realm)
  const isBlocked = quest.status === 'blocked'

  return (
    <li
      data-realm={realm.key}
      data-quest={quest.id}
      class={['pl-card', quest.status, isHere ? '' : 'elsewhere', isBlocked ? 'blocked' : '', isOpen ? 'open' : ''].filter(c => c !== '').join(' ')}
      aria-current={isOpen ? 'true' : undefined}
      draggable={targets.length > 0 && !isBusy}
      onDragStart={event => {
        event.dataTransfer?.setData('text/plain', quest.id)
        onDrag(card)
      }}
      onDragEnd={() => onDrag(null)}
    >
      <button type="button" class="pl-card-title" aria-label={t.plan.row.open(quest.title)} onClick={() => onInspect(realm.key, quest.id)}>
        {quest.isStar && <span class="pl-star" title={t.plan.row.star}>★ </span>}
        {quest.title}
      </button>
      <p class="pl-meta">
        <PriorityTag priority={quest.priority} />
        {quest.points !== null && <span class="pl-points">{t.plan.row.points(quest.points)}</span>}
        {quest.finished === null && <DueTag due={quest.due} />}
        {quest.tags.map(tag => (
          <span key={tag} class="pl-tag">
            {tag}
          </span>
        ))}
      </p>
      {isBlocked && (waits.length > 0 || quest.blockedReason !== null) && (
        <div class="pl-blockers">
          {waits.map(other => (
            <button key={other.id} type="button" class="pl-blocker" aria-label={t.plan.pane.inspect(other.title)} onClick={() => onInspect(realm.key, other.id)}>
              {t.plan.row.waitsFor(other.title)}
            </button>
          ))}
          {quest.blockedReason !== null && <span class="pl-blocker reason">{t.plan.row.sealed(quest.blockedReason)}</span>}
        </div>
      )}
      {!isHere && (
        <p class="pl-card-foot">
          <span class="hint">{t.plan.otherRealm(realm.name)}</span>
          <button type="button" class="link-btn" onClick={() => onOpenRealm(realm.key)}>
            {t.plan.openRealm(realm.name)}
          </button>
        </p>
      )}
      {choices.length > 0 && (
        <p class="pl-card-foot">
          <label class="sr" for={id}>
            {t.plan.moveTo(quest.title)}
          </label>
          <select
            id={id}
            class="chip-select"
            value=""
            disabled={isBusy}
            onChange={event => {
              const select = event.target as HTMLSelectElement
              const to = select.value as PlanStatus | ''
              select.value = ''
              if (to !== '') onTry(card, to)
            }}
          >
            <option value="">{t.plan.moveShort}</option>
            {choices.map(to => (
              <option key={to} value={to}>
                {t.plan.status[to]}
              </option>
            ))}
          </select>
        </p>
      )}
    </li>
  )
}

type WipProps = { limit: number | null; active: number; worktrees: number; onWip: (limit: number | null) => void }

// The WIP limit, in the board's toolbar beside Swimlanes.
export const WipControl = ({ limit, active, worktrees, onWip }: WipProps) => {
  const id = useId()
  const isOver = limit !== null && active > limit

  return (
    <div class="pl-wip">
      <label for={id}>{t.plan.wip}</label>
      <select id={id} class="chip-select" value={limit === null ? '' : String(limit)} onChange={event => {
        const value = (event.target as HTMLSelectElement).value
        onWip(value === '' ? null : Number(value))
      }}>
        <option value="">{t.plan.wipNone}</option>
        {Array.from({ length: PLAN_LIMITS.wip }, (_, i) => i + 1).map(n => (
          <option key={n} value={String(n)}>
            {n}
          </option>
        ))}
      </select>
      {limit !== null && (
        <span class={isOver ? 'pl-wip-count over' : 'pl-wip-count'} role={isOver ? 'alert' : undefined}>
          {isOver ? t.plan.wipOver(active, limit) : t.plan.wipOf(active, limit)}
        </span>
      )}
      {worktrees > 0 && <span class="hint">{t.plan.worktrees(worktrees)}</span>}
    </div>
  )
}

const foldClass = (order: readonly FoldStatus[], status: PlanStatus) => (isFoldable(status) ? ` fold-${order.indexOf(status) + 1}` : '')
const isShown = (el: Element | null): el is HTMLElement => el instanceof HTMLElement && el.offsetParent !== null
// Where the focus goes once a column has folded or opened.
type Refocus = { lane: string; status: FoldStatus; to: 'column' | 'rail' }

// Status columns, with lanes across them. Moves go through the same flows the
// Quests page uses; a move that can't happen says why. When the board is
// narrow, columns fold to a rail by its own width (plan.css), Done first, then
// Sealed, then Review; a rail opens its column and is still a drop target.
export const QuestBoard = ({ lanes, ctx, isBusy, foldOrder, onFoldOrder, isDoneOpen, isNarrowed, onDoneOpen, onMove, onRefused, onInspect, onOpenRealm, opened }: Props) => {
  const [dragging, setDragging] = useState<BoardCard | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const board = useRef<HTMLDivElement>(null)
  const refocus = useRef<Refocus | null>(null)
  const isLaned = lanes.length > 1 || lanes[0]?.label !== null
  const tryMove = (card: BoardCard, to: PlanStatus) => {
    const transition = transitionOf(card, to, ctx)
    if (transition.kind === 'refused') onRefused(moveRefusalText(transition.refusal, card.quest.title))
    else if (transition.kind === 'move') onMove(card, to)
  }
  const drop = (to: PlanStatus) => {
    const card = dragging
    setDragging(null)
    setOver(null)
    if (card !== null) tryMove(card, to)
  }
  const columnOf = (lane: string, status: PlanStatus) => {
    const section = [...(board.current?.querySelectorAll<HTMLElement>('.pl-lane') ?? [])].find(l => l.dataset.lane === lane)

    return section?.querySelector(`.pl-col[data-status="${status}"]`) ?? null
  }
  const unfold = (lane: string, status: FoldStatus) => {
    refocus.current = { lane, status, to: 'column' }
    onFoldOrder(unfolded(foldOrder, status))
  }

  // After a fold or an unfold, the focus follows the column: to its first
  // card once it opens, to its rail once it folds.
  useLayoutEffect(() => {
    const next = refocus.current
    if (next === null) return
    refocus.current = null
    const col = columnOf(next.lane, next.status)
    if (col === null) return
    const rail = col.querySelector('.pl-rail')
    if (next.to === 'rail') {
      if (isShown(rail)) rail.focus()

      return
    }
    const card = col.querySelector('.pl-card-title')
    if (isShown(card)) card.focus()
    else if (col instanceof HTMLElement) col.focus()
  }, [foldOrder])

  // ← and → move between the open columns of a lane and skip rails; [ folds
  // the focused column and ] opens it. A field or a select keeps its keys.
  const onKeyDown = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement
    if (event.metaKey || event.ctrlKey || event.altKey || !(target instanceof HTMLButtonElement)) return
    const col = target.closest<HTMLElement>('.pl-col')
    const lane = target.closest<HTMLElement>('.pl-lane')?.dataset.lane
    const status = col?.dataset.status as PlanStatus | undefined
    if (col === null || lane === undefined || status === undefined) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const cols = [...(col.parentElement?.children ?? [])]
      const step = event.key === 'ArrowLeft' ? -1 : 1
      for (let i = cols.indexOf(col) + step; i >= 0 && i < cols.length; i += step) {
        const card = cols[i]!.querySelector('.pl-card-title')
        if (isShown(card)) {
          event.preventDefault()
          card.focus()

          return
        }
      }
    } else if (event.key === '[' && isFoldable(status)) {
      event.preventDefault()
      refocus.current = { lane, status, to: 'rail' }
      onFoldOrder(folded(foldOrder, status))
    } else if (event.key === ']' && isFoldable(status) && target.classList.contains('pl-rail')) {
      event.preventDefault()
      unfold(lane, status)
    }
  }

  return (
    <div class="pl-board" ref={board} data-fold-1={foldOrder[0]} data-fold-2={foldOrder[1]} data-fold-3={foldOrder[2]} onKeyDown={onKeyDown}>
      <div class="pl-board-heads" role="presentation">
        {PLAN_STATUSES.map(status => (
          <div key={status} class={`pl-col-head ${status}${foldClass(foldOrder, status)}`}>
            <h2>
              {t.plan.status[status]} <span class="pl-count">{countIn(lanes, status)}</span>
            </h2>
          </div>
        ))}
      </div>
      {lanes.map(lane => (
        <section key={lane.key} class="pl-lane" data-lane={lane.key} aria-label={lane.label ?? t.plan.board}>
          {isLaned && <h3 class="pl-lane-title">{lane.label}</h3>}
          <div class="pl-columns">
            {PLAN_STATUSES.map(status => {
              const cards = lane.columns[status]
              // Done only grows, so it shows its newest; a search or a filter shows every match.
              const few = fewOf(cards.map(card => ({ id: cardKey(card), card })), status === 'done' ? DONE_SHOWN : cards.length, isDoneOpen || isNarrowed, opened === null ? null : keyOf(opened.realm, opened.id))
              const shown = few.shown.map(({ card }) => card)
              const listId = `pl-cards-${lane.key}-${status}`
              const dropKey = `${lane.key}:${status}`
              // A Sealed rail with quests keeps the sealed card's red edge, so
              // a blocked quest never folds out of sight.
              const isAlert = status === 'blocked' && cards.length > 0

              return (
                <div
                  key={status}
                  class={['pl-col', status, foldClass(foldOrder, status).trim(), over === dropKey ? 'over' : ''].filter(c => c !== '').join(' ')}
                  data-status={status}
                  // An empty column takes the focus when it opens.
                  tabIndex={cards.length === 0 ? -1 : undefined}
                  aria-label={t.plan.column(t.plan.status[status], cards.length)}
                  role="group"
                  onDragOver={event => {
                    if (dragging === null) return
                    event.preventDefault()
                    setOver(dropKey)
                  }}
                  onDragLeave={() => setOver(o => (o === dropKey ? null : o))}
                  onDrop={event => {
                    event.preventDefault()
                    drop(status)
                  }}
                >
                  <ul class="pl-cards" role="list" id={listId}>
                    {shown.map(card => (
                      <Card key={cardKey(card)} card={card} ctx={ctx} isBusy={isBusy} isOpen={opened !== null && opened.realm === card.realm.key && opened.id === card.quest.id} onDrag={setDragging} onTry={tryMove} onInspect={onInspect} onOpenRealm={onOpenRealm} />
                    ))}
                  </ul>
                  {few.canFold && !isNarrowed && (isDoneOpen || shown.length < cards.length) && <ShowAll total={cards.length} what={t.plan.doneQuests} list={listId} isOpen={isDoneOpen} onToggle={() => onDoneOpen(!isDoneOpen)} />}
                  {isFoldable(status) && (
                    <button type="button" class={isAlert ? 'pl-rail alert' : 'pl-rail'} aria-label={t.plan.rail.label(t.plan.status[status], cards.length)} title={t.plan.rail.title(t.plan.status[status])} onClick={() => unfold(lane.key, status)}>
                      <span class="pl-rail-name" aria-hidden="true">
                        {t.plan.rail.name(t.plan.status[status], cards.length)}
                      </span>
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
