import { useState } from 'preact/hooks'

import type { Brain, ChatCard, StartOn } from '../../../../../shared/chat'
import { Spinner } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'

export const startKey = (on: StartOn): string => (typeof on === 'string' ? on : `local:${on.local}`)

type Props = { card: ChatCard; brains: readonly Brain[]; onDo: (on: StartOn) => Promise<string | null>; onDrop: () => Promise<string | null> }

// What would change, waiting for a yes. For a start it also asks what the
// quests run on.
export const ChatCardView = ({ card, brains, onDo, onDrop }: Props) => {
  const [on, setOn] = useState<StartOn>('claude')
  const [problem, setProblem] = useState<string | null>(null)
  const [isSending, setSending] = useState(false)
  const choices: StartOn[] = ['claude', 'codex', ...brains.flatMap(brain => (brain.kind === 'local' ? [{ local: brain.model }] : []))]
  const press = async (work: () => Promise<string | null>) => {
    if (isSending) return
    setSending(true)
    setProblem(await work())
    setSending(false)
  }
  const isWaiting = card.state === 'waiting'

  return (
    <section class={`chat-card ${card.state}`} aria-label={card.title}>
      <h4 class="chat-card-title">
        {card.title}
        {!isWaiting && <span class={`chat-card-state ${card.state}`}>{t.chat.cardStates[card.state]}</span>}
      </h4>
      {card.lines.length > 0 && (
        <ul class="chat-card-lines">
          {card.lines.map((line, i) => <li key={i}>{line}</li>)}
        </ul>
      )}
      {card.note !== undefined && isWaiting && <p class="card-note">{card.note}</p>}
      {card.state === 'doing' && <p class="chat-card-now" role="status"><Spinner /> {t.chat.doing}</p>}
      {card.outcome !== null && <p class="chat-card-outcome" role={card.state === 'failed' ? 'alert' : 'status'}>{card.outcome}</p>}
      {isWaiting && card.action.kind === 'start' && (
        <label class="chat-card-on">
          {t.chat.startOn}
          <select class="chip-select" value={startKey(on)} onChange={event => setOn(choices.find(one => startKey(one) === event.currentTarget.value) ?? 'claude')}>
            {choices.map(one => <option key={startKey(one)} value={startKey(one)}>{typeof one === 'string' ? t.chat.runners[one] : t.chat.localRunner(one.local)}</option>)}
          </select>
        </label>
      )}
      {isWaiting && typeof on !== 'string' && card.action.kind === 'start' && <p class="card-note">{t.chat.localNote}</p>}
      {problem !== null && <p class="field-error" role="alert">{problem}</p>}
      {isWaiting && (
        <div class="chat-card-actions">
          <button type="button" class="btn go" disabled={isSending} onClick={() => void press(() => onDo(on))}>{t.chat.doIt}</button>
          <button type="button" class="btn" disabled={isSending} onClick={() => void press(onDrop)}>{t.chat.notNow}</button>
        </div>
      )}
    </section>
  )
}
