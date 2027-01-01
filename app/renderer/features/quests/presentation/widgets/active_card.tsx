import type { ComponentChildren } from 'preact'

import type { ActiveQuest, SessionInfo } from '../../../../../shared/engine_api'
import { dayAndTime, formatMinutes } from '../../../../core/domain/format'
import { MenuButton } from '../../../../core/widgets/menu_button'
import type { MenuItem } from '../../../../core/widgets/menu_button'
import { Spinner } from '../../../../core/widgets/states'
import { GoldReward, NoSessionRing, XpReward } from '../../../../core/widgets/tags'
import { t } from '../../../../l10n/en'
import { DueTag } from '../../../calendar/presentation/widgets/due_tag'
import { askingLine, openLabel } from '../../domain/flow_lines'
import { ClaudeOut } from './claude_out'
import type { QuestActions } from '../state_management/flow_keys'

// notice is a part of the card that failed to read, such as git, shown under its status.
type CardProps = { active: ActiveQuest; session: SessionInfo; actions: QuestActions; kind: 'full' | 'compact'; onDetail?: () => void; notice?: ComponentChildren }

// The rest of what can happen to the quest in hand, under More: back to the
// board (b), carrying on in the other assistant, and, set apart, Seal.
const moreOf = (active: ActiveQuest, actions: QuestActions): MenuItem[] => {
  const isWithCodex = active.codexSince !== null

  return [
    { key: 'back', label: t.actions.back, keys: 'b', onPick: () => actions.onBack(active) },
    { key: 'continue', label: isWithCodex ? t.actions.continueClaude : t.actions.continueCodex, onPick: () => actions.onContinueIn(active, isWithCodex ? 'claude' : 'codex') },
    ...(isWithCodex ? [{ key: 'reopen', label: t.actions.reopenCodex, onPick: () => actions.onContinueIn(active, 'codex') }] : []),
    { key: 'seal', label: t.actions.seal, isAfterBreak: true, onPick: () => actions.onSealActive(active) },
  ]
}

// The quest in hand, on Home at full size and on the board in short. One
// primary (open its session), Finish beside it, and the rest under More.
export const ActiveCard = ({ active, session, actions, kind, onDetail, notice }: CardProps) => {
  const started = active.started === null ? null : dayAndTime(active.started)
  const waiting = askingLine(active, session.state)
  const isWithCodex = active.codexSince !== null

  return (
    <section class={kind === 'full' ? 'quest panel' : 'active-q panel'} aria-labelledby={`active-title-${active.id}`}>
      {kind === 'compact' && (
        <div class="sec-row">
          <h2>{t.quest.active}</h2>
        </div>
      )}
      <div class="q-top">
        {/* The short card's heading already says Active quest. */}
        {(active.isBoss || kind === 'full') && <span class={active.isBoss ? 'tag boss' : 'tag plain'}>{active.isBoss ? t.quest.boss : t.quest.active}</span>}
        <span class="q-meta">{t.quest.inProgress(formatMinutes(active.minutes), started)}</span>
      </div>
      {kind === 'full' ? (
        <h1 class="q-title" id={`active-title-${active.id}`} tabIndex={-1}>
          {active.title}
        </h1>
      ) : (
        <p class="aq-title" id={`active-title-${active.id}`}>
          <button type="button" class="title-btn" aria-label={t.detail.openActive(active.title)} onClick={onDetail}>
            {active.title}
          </button>
        </p>
      )}
      <p class="q-line">
        {active.branch !== null && <span class="mono">{active.branch} · </span>}
        {t.difficulty[active.difficulty]}
        {active.due !== null && <> · <DueTag due={active.due} /></>}
      </p>
      {kind === 'full' && (
        <div class="q-reward">
          <XpReward xp={active.xp} />
          <GoldReward gold={active.xp} />
          <span class="q-saga">{t.home.effort(active.improvingMessages)}</span>
        </div>
      )}
      {isWithCodex ? (
        <p class="q-status">{t.quest.withCodex(dayAndTime(active.codexSince!))}</p>
      ) : waiting === null ? (
        <p class="q-status">{session.state === 'none' && <NoSessionRing />}{t.session[session.state]}</p>
      ) : (
        <ul class="steps" role="status">
          <li>
            <span class="st wait">
              <Spinner />
            </span>
            {waiting}
          </li>
        </ul>
      )}
      {notice}
      {!isWithCodex && <ClaudeOut allowance={session.allowance} />}
      {active.asking === 'putBack' ? (
        <div class="q-actions">
          <button type="button" class="btn" onClick={() => actions.onBackNow(active)}>
            {t.actions.backNow}
          </button>
        </div>
      ) : (
        <div class="q-actions">
          <button type="button" class="btn primary" onClick={() => actions.onOpenClaude(active)}>
            {openLabel(active, session.state)}
          </button>
          <button type="button" class="btn" onClick={() => actions.onFinish(active)}>
            {t.actions.finish}
          </button>
          <MenuButton look="button" label={t.actions.more} choices={moreOf(active, actions)} />
        </div>
      )}
    </section>
  )
}
