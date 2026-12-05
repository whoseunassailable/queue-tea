import type { ComponentChildren } from 'preact'

import type { ActiveQuest, SessionInfo } from '../../../../../shared/engine_api'
import { dayAndTime, formatMinutes } from '../../../../core/domain/format'
import { Spinner } from '../../../../core/widgets/states'
import { GoldReward, XpReward } from '../../../../core/widgets/tags'
import { t } from '../../../../l10n/en'
import { askingLine, openLabel } from '../../domain/flow_lines'
import { ClaudeOut } from './claude_out'
import type { QuestActions } from '../state_management/flow_keys'

// notice is a part of the card that failed to read, such as git, shown under its status.
type CardProps = { active: ActiveQuest; session: SessionInfo; actions: QuestActions; kind: 'full' | 'compact'; onDetail?: () => void; notice?: ComponentChildren }

// The quest in hand, on Home at full size and on the board in short.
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
        <span class={active.isBoss ? 'tag boss' : 'tag plain'}>{active.isBoss ? t.quest.boss : t.quest.active}</span>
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
      </p>
      {kind === 'full' && (
        <div class="q-reward">
          <XpReward xp={active.xp} />
          <GoldReward gold={active.xp} />
          <span class="q-saga">{t.quest.effort(active.improvingMessages, active.filesChanged)}</span>
        </div>
      )}
      {isWithCodex ? (
        <p class="q-status">{t.quest.withCodex(dayAndTime(active.codexSince!))}</p>
      ) : waiting === null ? (
        <p class="q-status">{t.session[session.state]}</p>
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
          <button type="button" class="btn go" onClick={() => actions.onFinish(active)}>
            {t.actions.finish}
          </button>
          <button type="button" class="btn" onClick={() => actions.onBack(active)}>
            {t.actions.back}
          </button>
          <button type="button" class="btn" onClick={() => actions.onSealActive(active)}>
            {t.actions.seal}
          </button>
          <button type="button" class="btn" onClick={() => actions.onContinueIn(active, isWithCodex ? 'claude' : 'codex')}>
            {isWithCodex ? t.actions.continueClaude : t.actions.continueCodex}
          </button>
          {isWithCodex && (
            <button type="button" class="btn" onClick={() => actions.onContinueIn(active, 'codex')}>
              {t.actions.reopenCodex}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
