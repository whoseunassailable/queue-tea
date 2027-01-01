import { useState } from 'preact/hooks'

import type { Brain, ChatCard, StartOn } from '../../../../../shared/chat'
import { Spinner } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { brainName } from '../../domain/brain_names'
import { CHAT_NAMES } from '../../domain/chat_people'
import { EventBody, NoteBody, StepsBody } from './offer_bodies'

export const startKey = (on: StartOn): string => (typeof on === 'string' ? on : `local:${on.local}`)

type Props = { card: ChatCard; brains: readonly Brain[]; onDo: (on: StartOn) => Promise<string | null>; onDrop: () => Promise<string | null>; onPick?: (on: StartOn) => void; onWeb: (url: string) => void; onChange: () => void }

const bodyOf = ({ action, lines }: ChatCard, onWeb: (url: string) => void) => {
  if (action.kind === 'plan') return <StepsBody goal={action.goal} steps={action.steps} isPlan />
  if (action.kind === 'addMany') return <StepsBody goal={null} steps={action.quests} isPlan={false} />
  if (action.kind === 'note') return <NoteBody text={action.body} where={t.chat.offer.newNote(action.folder)} onWeb={onWeb} />
  if (action.kind === 'noteAdd') return <NoteBody text={action.text} where={t.chat.offer.atItsEnd} onWeb={onWeb} />
  if (action.kind === 'event') return <EventBody event={action.event} />

  return lines.length === 0 ? null : <ul class="chat-card-lines">{lines.map((line, i) => <li key={i}>{line}</li>)}</ul>
}
const doWords = ({ action }: ChatCard): string => {
  if (action.kind === 'send') return t.chat.sendNamed(CHAT_NAMES[action.helper])

  return action.kind === 'plan' ? t.chat.addQuests(action.steps.length) : action.kind === 'addMany' ? t.chat.addQuests(action.quests.length) : t.chat.doNamed[action.kind]
}

// What would change, waiting for a yes. For a start it also asks what the
// quests run on.
export const ChatCardView = ({ card, brains, onDo, onDrop, onPick, onWeb, onChange }: Props) => {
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
  const isShown = isWaiting || card.state === 'doing'

  return (
    <section class={`chat-card ${card.state}`} aria-label={card.title}>
      <h4 class="chat-card-title">
        {card.title}
        {!isWaiting && <span class={`chat-card-state ${card.state}`}>{t.chat.cardStates[card.state]}</span>}
      </h4>
      {isShown && bodyOf(card, onWeb)}
      {card.note !== undefined && isWaiting && <p class="card-note">{card.note}</p>}
      {card.state === 'doing' && <p class="chat-card-now" role="status"><Spinner /> {t.chat.doing}</p>}
      {card.outcome !== null && <p class="chat-card-outcome" role={card.state === 'failed' ? 'alert' : 'status'}>{card.outcome}</p>}
      {/* What was put off or is done takes little room; it can still be read. */}
      {!isShown && card.lines.length > 0 && <details class="chat-card-was"><summary>{t.chat.whatItWas}</summary>{bodyOf(card, onWeb)}</details>}
      {isWaiting && card.action.kind === 'start' && (
        <label class="chat-card-on">
          {t.chat.startOn}
          <select class="chip-select" value={startKey(on)} onChange={event => { const next = choices.find(one => startKey(one) === event.currentTarget.value) ?? 'claude'; setOn(next); onPick?.(next) }}>
            {choices.map(one => <option key={startKey(one)} value={startKey(one)}>{typeof one === 'string' ? t.chat.runners[one] : t.chat.localRunner(brainName({ kind: 'local', model: one.local }))}</option>)}
          </select>
        </label>
      )}
      {isWaiting && typeof on !== 'string' && card.action.kind === 'start' && <p class="card-note">{t.chat.localNote}</p>}
      {problem !== null && <p class="field-error" role="alert">{problem}</p>}
      {isWaiting && (
        <div class="chat-card-actions">
          <button type="button" class="btn primary" disabled={isSending} onClick={() => void press(() => onDo(on))}>{doWords(card)}</button>
          {card.action.kind === 'plan' && <button type="button" class="btn" disabled={isSending} onClick={onChange}>{t.chat.changePlan}</button>}
          <button type="button" class="btn" disabled={isSending} onClick={() => void press(onDrop)}>{t.chat.notNow}</button>
        </div>
      )}
    </section>
  )
}
