import type { ComponentChildren } from 'preact'

import type { ActiveQuest, QuestRow } from '../../../../../shared/engine_api'
import type { TerminalInfo } from '../../../../../shared/terminal'
import { formatMinutes } from '../../../../core/domain/format'
import { t } from '../../../../l10n/en'
import { DueTag } from '../../../calendar/presentation/widgets/due_tag'
import { runStateOf, sessionOf } from '../../domain/realm_view'

type Props = {
  realm: string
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

const NEXT_SHOWN = 5

// The quests in hand, each a way into its own view, and what could start next.
export const QuestsColumn = ({ realm, active, next, waiting, terminals, opened, isBusy, notice, onOpen, onStart, onNew, onAll }: Props) => (
  <aside class="rw-quests" aria-label={t.realm.quests}>
    {notice}
    <section class="panel rw-block">
      <h2>{t.realm.active}</h2>
      {active.length === 0 && <p class="hint">{t.realm.noneActive}</p>}
      <ul>
        {active.map(quest => {
          const state = runStateOf(quest, sessionOf(terminals, realm, quest.id, quest.codexSince))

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
    </section>
    <section class="panel rw-block">
      <h2>{t.realm.next}</h2>
      {next.length === 0 && (
        <p class="hint">
          {waiting === 0 ? t.realm.noneNext : t.realm.allWait(waiting)}{' '}
          {waiting === 0 && <button type="button" class="link-btn" onClick={onNew}>{t.actions.newQuest}</button>}
        </p>
      )}
      <ul>
        {next.slice(0, NEXT_SHOWN).map(quest => (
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
      {(next.length > NEXT_SHOWN || waiting > 0) && <button type="button" class="link-btn" onClick={onAll}>{t.realm.seeAll}</button>}
    </section>
  </aside>
)
