import { useState } from 'preact/hooks'

import type { ChatAction, NewQuestLine, PlanStep } from '../../../../../shared/chat'
import type { CalendarWhen } from '../../../../../shared/calendar'
import { MarkdownText } from '../../../../core/widgets/markdown_text'
import { t } from '../../../../l10n/en'

// What a card offers, drawn as what it will become: steps, quests, a note, a day.

const MOST_STEPS = 6
const SHOWN_STEPS = 5
const SHORT_NOTE = { lines: 7, chars: 420 }
type Step = NewQuestLine & Partial<Pick<PlanStep, 'points' | 'waitsFor' | 'after' | 'afterTitles'>>

const StepRow = ({ step, at, isPlan, isFirst }: { step: Step; at: number; isPlan: boolean; isFirst: boolean }) => {
  const { waitsFor = [], after = [], afterTitles = [], points = null } = step
  const isFree = waitsFor.length + after.length === 0
  const facts = [...(step.priority === 'mid' ? [] : [t.priority[step.priority]]), ...(points === null ? [] : [t.chat.offer.points(points)])]

  return (
    <li>
      <details open={isFirst}>
        <summary>
          <span class="offer-at" aria-hidden="true">{at + 1}</span>
          <span class="offer-step">
            <span class="offer-title"><b>{step.title}</b>{isPlan && <small class={isFree ? 'free' : undefined}>{isFree ? t.chat.offer.now : t.chat.offer.after(waitsFor.map(one => one + 1), after.length, afterTitles)}</small>}</span>
            {facts.length > 0 && <span class="offer-facts">{facts.join(' · ')}</span>}
          </span>
        </summary>
        {step.description !== null && <p>{step.description}</p>}
        {step.criteria.length > 0 && <><p class="offer-done">{t.chat.offer.doneWhen}</p><ul>{step.criteria.map((one, i) => <li key={i}>{one}</li>)}</ul></>}
      </details>
    </li>
  )
}

export const StepsBody = ({ goal, steps, isPlan }: { goal: string | null; steps: readonly Step[]; isPlan: boolean }) => {
  const [isWhole, setWhole] = useState(steps.length <= MOST_STEPS)
  const free = steps.filter(one => (one.waitsFor ?? []).length + (one.after ?? []).length === 0).length

  return (
    <>
      {goal !== null && <p class="offer-goal">{goal}</p>}
      {isPlan && <p class="card-note">{t.chat.offer.steps(steps.length, free)}</p>}
      <ol class="offer-steps">{(isWhole ? steps : steps.slice(0, SHOWN_STEPS)).map((step, i) => <StepRow key={i} step={step} at={i} isPlan={isPlan} isFirst={i === 0} />)}</ol>
      {!isWhole && <button type="button" class="chip-btn" onClick={() => setWhole(true)}>{t.chat.offer.moreSteps(steps.length - SHOWN_STEPS)}</button>}
    </>
  )
}

export const NoteBody = ({ text, where, onWeb }: { text: string; where: string; onWeb: (url: string) => void }) => {
  const isLong = text.length > SHORT_NOTE.chars || text.split('\n').length > SHORT_NOTE.lines
  const [isWhole, setWhole] = useState(!isLong)

  return (
    <>
      <p class="card-note">{where}</p>
      <div class={isWhole ? 'offer-note' : 'offer-note cut'}><MarkdownText text={text} onWeb={onWeb} /></div>
      {!isWhole && <button type="button" class="chip-btn" onClick={() => setWhole(true)}>{t.chat.offer.wholeNote}</button>}
    </>
  )
}

const partsOf = (day: string) => {
  const at = new Date(`${day.slice(0, 10)}T00:00:00Z`)
  const part = (options: Intl.DateTimeFormatOptions) => at.toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' })

  return { week: part({ weekday: 'short' }), day: String(at.getUTCDate()), month: part({ month: 'short' }), year: at.getUTCFullYear() }
}
// Always the real day, never "tomorrow": that is how a wrong one is noticed.
const whenLine = (when: CalendarWhen, thisYear: number): string => {
  const named = (day: string) => {
    const { week, day: date, month, year } = partsOf(day)

    return `${week} ${date} ${month}${year === thisYear ? '' : ` ${year}`}`
  }
  if (when.kind === 'allDay') return when.endDay === when.startDay ? `${named(when.startDay)} · ${t.chat.offer.allDay}` : `${named(when.startDay)} – ${named(when.endDay)}`
  const isSame = when.end.slice(0, 10) === when.start.slice(0, 10)

  return `${named(when.start)} · ${when.start.slice(11)}–${isSame ? '' : `${named(when.end)} `}${when.end.slice(11)}`
}

export const EventBody = ({ event }: Pick<Extract<ChatAction, { kind: 'event' }>, 'event'>) => {
  const first = partsOf(event.when.kind === 'timed' ? event.when.start : event.when.startDay)

  return (
    <div class="offer-event">
      <p class="offer-day" aria-hidden="true"><span>{first.week}</span><b>{first.day}</b><span>{first.month}</span></p>
      <div>
        <p>{whenLine(event.when, new Date().getFullYear())}</p>
        {event.place !== null && <p>{event.place}</p>}
        {event.notes !== null && <p class="card-note">{event.notes}</p>}
      </div>
    </div>
  )
}
