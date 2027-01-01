import { useRef, useState } from 'preact/hooks'

import type { AcademyKept, AcademyLearning } from '../../../../../shared/academy'
import type { EngineApi, Reply } from '../../../../../shared/engine_api'
import { clockTime } from '../../../../core/domain/clock'
import { t } from '../../../../l10n/en'
import { dayOf } from '../../domain/academy_text'
import type { Learning, LearningSwitch } from '../state_management/learning_store'
import { Act } from './act'
import { Confirm } from './confirm'

type Props = {
  engine: EngineApi
  realm: { key: string; name: string }
  learning: Learning
  blockedImport: string | null
  onImport: (quest: string) => void
  onBlocked: (reason: string) => void
}

// Learning from finished quests: the switch, what is kept, and what the daily
// sorting found worth a look. It only lists; importing one goes through the
// same sheet, with the same preview, as any other quest.
export const LearningPanel = ({ engine, realm, learning, blockedImport, onImport, onBlocked }: Props) => {
  const words = t.academy.learning
  const { load, isBusy } = learning
  const [isAsking, setAsking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [said, setSaid] = useState('')
  const status = useRef<HTMLParagraphElement>(null)

  const run = async (work: () => ReturnType<Learning['change']>, done: string) => {
    if (isBusy) return
    setProblem(null)
    const answer = await work()
    if (answer === null) return
    if (!answer.ok) {
      setProblem(answer.message)

      return
    }
    setAsking(false)
    setSaid(done)
    // The button that was pressed may be gone.
    setTimeout(() => status.current?.focus(), 0)
  }
  const change = (call: () => Promise<Reply<AcademyLearning>>, done: string) => run(() => learning.change(call), done)

  if (load.status === 'loading') return null
  if (load.status === 'failed') return <p class="note panel">{load.message}</p>
  const { isOn, isPaused, isDamaged, sortedAt, kept, review, fine, waiting } = load.data
  const titleOf = (one: AcademyKept) => one.title ?? words.gone
  const set = (to: LearningSwitch, done: string) => void run(() => learning.set(to), done)
  const facts = (one: AcademyKept, reason?: string) => (
    <div class="ac-learned">
      <b>{titleOf(one)}</b>
      {reason !== undefined && <span>{reason}</span>}
      <span class="card-note">{one.says}</span>
    </div>
  )

  return (
    <details class="panel ac-fold ac-learning">
      <summary>{words.summary(!isOn ? 'off' : isPaused ? 'paused' : 'on', review.length)}</summary>
      <p ref={status} class={said === '' ? 'sr' : 'card-note'} role="status" tabIndex={-1}>
        {said}
      </p>
      {problem !== null && !isAsking && (
        <p class="field-error" role="alert">
          <span aria-hidden="true">⚠ </span>
          {problem}
        </p>
      )}
      {isDamaged && <p>{words.damaged}</p>}
      {!isOn && (
        <>
          <p>{words.keeps(realm.name)}</p>
          <p>{words.never}</p>
        </>
      )}
      {isOn && <p class="card-note">{words.sorted(sortedAt === null ? null : `${dayOf(sortedAt)}, ${clockTime(sortedAt)}`, waiting, fine)}</p>}
      <div class="ac-actions">
        {!isOn && <Act label={words.turnOn(realm.name)} blocked={null} isBusy={isBusy} onPress={() => set('on', words.nowOn(realm.name))} onBlocked={onBlocked} />}
        {isOn && !isPaused && <Act label={words.pause} blocked={null} isBusy={isBusy} onPress={() => set('pause', words.nowPaused)} onBlocked={onBlocked} />}
        {isOn && isPaused && <Act label={words.resume} blocked={null} isBusy={isBusy} onPress={() => set('resume', words.nowResumed)} onBlocked={onBlocked} />}
        {isOn && <Act label={words.turnOff} blocked={null} isBusy={isBusy} onPress={() => set('off', words.nowOff)} onBlocked={onBlocked} />}
      </div>
      {review.length > 0 && (
        <>
          <h3>{words.reviewLabel}</h3>
          <ul class="ac-rows" aria-label={words.reviewLabel}>
            {review.map(one => (
              <li key={one.quest} class="ac-learned-row">
                {facts(one, one.reason)}
                <div class="ac-actions">
                  <button
                    type="button"
                    class="chip-btn"
                    aria-label={words.importLabel(titleOf(one))}
                    aria-disabled={blockedImport !== null ? 'true' : undefined}
                    onClick={() => (blockedImport === null ? onImport(one.quest) : onBlocked(blockedImport))}
                  >
                    {words.import}
                  </button>
                  <button type="button" class="chip-btn" aria-label={words.asideLabel(titleOf(one))} onClick={() => void change(() => engine.setAsideAcademyOutcome(realm.key, one.quest), words.asideNow)}>
                    {words.aside}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {kept.length > 0 && (
        <details>
          <summary>{words.everything(kept.length)}</summary>
          <ul class="ac-rows">
            {kept.map(one => (
              <li key={one.quest} class="ac-learned-row">
                {facts(one, dayOf(one.finished))}
                <button type="button" class="chip-btn" aria-label={words.deleteLabel(titleOf(one))} onClick={() => void change(() => engine.deleteAcademyOutcomes(realm.key, one.quest), words.deleted)}>
                  {words.delete}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" class="btn" onClick={() => setAsking(true)}>
            {words.deleteAll}
          </button>
        </details>
      )}
      {isAsking && (
        <Confirm title={words.deleteTitle} doLabel={words.deleteDo} isBusy={isBusy} problem={problem} onDo={() => void change(() => engine.deleteAcademyOutcomes(realm.key, null), words.deletedAll)} onCancel={() => setAsking(false)}>
          <p>{words.deleteLine(kept.length)}</p>
        </Confirm>
      )}
    </details>
  )
}
