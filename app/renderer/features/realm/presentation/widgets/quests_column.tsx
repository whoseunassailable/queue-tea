import type { ComponentChildren } from 'preact'

import type { ActiveQuest, QuestRow } from '../../../../../shared/engine_api'
import type { TerminalInfo } from '../../../../../shared/terminal'
import { fewOf, needFirst } from '../../../../core/domain/few'
import { formatMinutes } from '../../../../core/domain/format'
import { ShowAll } from '../../../../core/widgets/show_all'
import { t } from '../../../../l10n/en'
import { DueTag } from '../../../calendar/presentation/widgets/due_tag'
import { needOf, runStateOf, sessionOf } from '../../domain/realm_view'
import { useKept } from '../state_management/rooms'
import type { Room } from '../state_management/rooms'

type Props = {
  realm: string
  room: Room
  active: readonly ActiveQuest[]
  next: readonly QuestRow[]
  waiting: number
  terminals: readonly TerminalInfo[]
  opened: string | null
  isBusy: boolean
  // What is under way or was held back, at the top.
  notice: ComponentChildren
  onOpen: (id: string) => void
  onStart: (quest: QuestRow) => void
  onNew: () => void
  onAll: () => void
}

const FIRST_SHOWN = 5

// The quests in hand, each a way into its own view, and what could start next.
// Both lists show their first five, and the rest in place on asking.
export const QuestsColumn = ({ realm, room, active, next, waiting, terminals, opened, isBusy, notice, onOpen, onStart, onNew, onAll }: Props) => {
  const [isActiveOpen, setActiveOpen] = useKept(room, 'isActiveOpen')
  const [isNextOpen, setNextOpen] = useKept(room, 'isNextOpen')
  const stateOf = (quest: ActiveQuest) => runStateOf(quest, sessionOf(terminals, realm, quest.id, quest.codexSince))
  const inHand = fewOf(needFirst(active, quest => needOf(stateOf(quest))), FIRST_SHOWN, isActiveOpen, opened)
  const startable = fewOf(next, FIRST_SHOWN, isNextOpen, null)

  return (
    <aside class="rw-quests" data-scroll="quests" aria-label={t.realm.quests}>
      {notice}
      <section class="panel rw-block">
        <h2>{t.realm.active(inHand.total)}</h2>
        {active.length === 0 && <p class="hint">{t.realm.noneActive}</p>}
        <ul id="rw-active">
          {inHand.shown.map(quest => {
            const state = stateOf(quest)

            return (
              <li key={quest.id}>
                <button type="button" class={quest.id === opened ? 'rw-quest on' : 'rw-quest'} aria-current={quest.id === opened ? 'true' : undefined} onClick={() => onOpen(quest.id)}>
                  <span class={`rw-dot ${state}`} aria-hidden="true" />
                  <span class="rw-name">
                    <b>{quest.title}</b>
                    <small>{t.realm.runLine(t.realm.runs[state], formatMinutes(quest.minutes))}{quest.due !== null && <> <span class="rw-due"><DueTag due={quest.due} /></span></>}</small>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        {/* Nothing left to show once the one folded away is the one that is open. */}
        {inHand.canFold && (isActiveOpen || inHand.shown.length < inHand.total) && <ShowAll total={inHand.total} what={t.realm.activeQuests} list="rw-active" isOpen={isActiveOpen} onToggle={() => setActiveOpen(!isActiveOpen)} />}
      </section>
      <section class="panel rw-block">
        <h2>{t.realm.next(startable.total)}</h2>
        {next.length === 0 && (
          <p class="hint">
            {waiting === 0 ? t.realm.noneNext : t.realm.allWait(waiting)}{' '}
            {waiting === 0 && <button type="button" class="link-btn" onClick={onNew}>{t.actions.newQuest}</button>}
          </p>
        )}
        <ul id="rw-can-start">
          {startable.shown.map(quest => (
            <li key={quest.id} class="rw-next">
              <span class="rw-name">
                <b>{quest.title}</b>
                <small><span title={t.realm.nextTitle(t.priority[quest.priority], t.difficulty[quest.difficulty])}>{t.realm.nextLine(t.priority[quest.priority], t.difficulty[quest.difficulty])}</span>{quest.due !== null && <> <span class="rw-due"><DueTag due={quest.due} /></span></>}</small>
              </span>
              <button type="button" class="chip-btn" disabled={isBusy} aria-label={t.realm.startNamed(quest.title)} onClick={() => onStart(quest)}>
                {quest.branch === null ? t.realm.start : t.realm.resume}
              </button>
            </li>
          ))}
        </ul>
        {startable.canFold && <ShowAll total={startable.total} what={t.realm.nextQuests} list="rw-can-start" isOpen={isNextOpen} onToggle={() => setNextOpen(!isNextOpen)} />}
        {next.length === 0 && waiting > 0 && <button type="button" class="link-btn" onClick={onAll}>{t.realm.seeAll}</button>}
      </section>
    </aside>
  )
}
