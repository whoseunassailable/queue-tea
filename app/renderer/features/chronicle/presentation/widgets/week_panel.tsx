import type { ComponentChildren } from 'preact'

import type { ChronicleView } from '../../../../../shared/engine_api'
import { dayName, dayOf, formatMinutes } from '../../../../core/domain/format'
import { Legend, WeekChart } from '../../../../core/widgets/week_chart'
import { t } from '../../../../l10n/en'

// A week with no time is said in one line, rather than as a row of zeros.
const Summary = ({ view }: { view: ChronicleView }) =>
  view.minutes === 0 ? (
    <p class="summary">
      <b>{t.chronicle.noTimeSummary(view.isThisWeek)}</b>
    </p>
  ) : (
    <p class="summary">
      <b>{t.chronicle.summary(view.victories.length, formatMinutes(view.minutes))}</b>
      {` · ${t.chronicle.split(formatMinutes(view.onQuests), formatMinutes(view.elsewhere))} · ${t.chronicle.moved(view.asExpected, view.harder, view.easier)} · `}
      <b>{t.quest.xp(view.xp)}</b>
      {` · ${t.chronicle.before(formatMinutes(view.lastWeek.minutes), view.isThisWeek)}`}
    </p>
  )

const DayLine = ({ view, picked }: { view: ChronicleView; picked: string | null }) => {
  const day = view.days.find(d => d.day === picked)
  if (day === undefined) return <p class="day-line">{t.chronicle.pickDay}</p>
  const total = day.onQuests + day.elsewhere
  const name = dayName(day.day)

  return <p class="day-line">{total === 0 ? t.chronicle.dayEmpty(name) : t.chronicle.dayLine(name, formatMinutes(total), formatMinutes(day.onQuests), formatMinutes(day.elsewhere))}</p>
}

// The week's time by quest, the most first, then the time not on a quest.
// Nothing at all when the week has no time.
// Across all realms each quest names its realm, as two can share a title.
const ByQuest = ({ view, showRealm }: { view: ChronicleView; showRealm: boolean }) => {
  // A week with no time says so once, in its summary, so this part stays out.
  if (view.byQuest.length === 0 && view.elsewhere === 0) return null
  const most = Math.max(1, view.elsewhere, ...view.byQuest.map(row => row.minutes))
  const bar = (key: string, label: string, minutes: number, isElsewhere = false) => (
    <div key={key} class="bar-row">
      <span>{label}</span>
      <span class="num">{formatMinutes(minutes)}</span>
      <span class="track">
        <span class={isElsewhere ? 'out' : undefined} style={{ width: `${(minutes / most) * 100}%` }} />
      </span>
    </div>
  )

  return (
    <section class="chron-byq" aria-labelledby="byq-h">
      <h3 id="byq-h">{t.chronicle.byQuest}</h3>
      {view.byQuest.map((row, i) => bar(`${i}-${row.title}`, showRealm ? t.chronicle.questIn(row.title, row.realm) : row.title, row.minutes))}
      {view.elsewhere > 0 && bar('elsewhere', t.chronicle.elsewhereRow, view.elsewhere, true)}
    </section>
  )
}

type Props = { view: ChronicleView; picked: string | null; showRealm: boolean; note?: ComponentChildren; onPick: (day: string) => void; onStep: (step: number) => void }

// One week: its own steps back and forth, what it came to, each day, and
// where the time went. A note, such as the records left out of these figures,
// sits under the summary it qualifies.
export const WeekPanel = ({ view, picked, showRealm, note, onPick, onStep }: Props) => {
  const first = view.days[0]!.day
  const last = view.days.at(-1)!.day

  return (
    <section class="panel panel-pad chron-week" aria-labelledby="week-h">
      <div class="sec-row chron-week-h">
        <h2 id="week-h">{t.chronicle.week(view.isThisWeek)}</h2>
        <div class="week-nav">
          <button type="button" class="icon-btn" aria-label={t.chronicle.earlier} onClick={() => onStep(-1)}>
            ‹
          </button>
          <span>{t.weekRange(first, last)}</span>
          <button type="button" class="icon-btn" aria-label={t.chronicle.later} disabled={view.isThisWeek} onClick={() => onStep(1)}>
            ›
          </button>
        </div>
      </div>
      <div class="chron-week-body">
        <div class="chron-chart">
          <Summary view={view} />
          {note}
          <WeekChart days={view.days} picked={picked} label={t.chronicle.chart(dayOf(first), dayOf(last))} onPick={onPick} />
          <Legend />
          <DayLine view={view} picked={picked} />
        </div>
        <ByQuest view={view} showRealm={showRealm} />
      </div>
    </section>
  )
}
