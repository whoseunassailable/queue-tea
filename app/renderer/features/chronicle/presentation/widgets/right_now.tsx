import type { ManaAllowance, ManaView } from '../../../../../shared/engine_api'
import { clockTime, formatMinutes, manaLeft, refillTime, weekdayOf } from '../../../../core/domain/format'
import { t } from '../../../../l10n/en'

const ATTENTION_PERCENT = 90

const Orb = ({ allowance, view }: { allowance: ManaAllowance; view: ManaView }) => {
  const left = manaLeft(allowance)
  const used = Math.round(allowance.percent)
  const rules = t.mana.rules(view.options.freshAtTokens.toLocaleString('en-US'), view.options.handoffAtPercent)

  return (
    <div class="chron-mana-body">
      <div class={used >= ATTENTION_PERCENT ? 'mana-orb low' : 'mana-orb'} role="img" aria-label={t.mana.orbLabel(left)}>
        <div class="liquid" style={{ height: `${left}%` }}>
          <svg class="wave" viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 10C25 0 25 20 50 10S75 0 100 10 125 20 150 10 175 0 200 10V20H0Z" />
          </svg>
        </div>
        <div class="read">
          <b>{left}%</b>
          <span>{t.mana.left}</span>
        </div>
      </div>
      <div class="chron-mana-text">
        <p class="big mana-used">{allowance.isStale ? t.mana.lastSeen(used, clockTime(allowance.seenAt)) : t.mana.used(used, refillTime(allowance))}</p>
        <p class="card-note">{allowance.isStale ? rules : `${t.mana.from(clockTime(allowance.seenAt))} ${rules}`}</p>
      </div>
    </div>
  )
}

// The allowance is the account's, whichever realms the page shows, so its
// title says so.
const ManaCard = ({ view }: { view: ManaView }) => (
  <section class="panel panel-pad chron-mana" aria-labelledby="mana-h">
    <h3 id="mana-h">{t.mana.orb}</h3>
    {view.allowance === null ? (
      <div class="chron-mana-text">
        <p class="big mana-used">{t.mana.unknown}</p>
        <p class="card-note">{t.mana.unknownLine}</p>
      </div>
    ) : (
      <Orb allowance={view.allowance} view={view} />
    )}
  </section>
)

const Today = ({ view }: { view: ManaView }) => (
  <section class="panel panel-pad" aria-labelledby="today-h">
    <h3 id="today-h">{t.mana.today(`${weekdayOf(view.today.day)} ${Number(view.today.day.slice(8, 10))}`)}</h3>
    <p class="big">{formatMinutes(view.today.onQuests + view.today.elsewhere)}</p>
    <dl class="kv">
      <dt>{t.mana.onQuests}</dt>
      <dd>{formatMinutes(view.today.onQuests)}</dd>
      <dt>{t.mana.elsewhere}</dt>
      <dd>{formatMinutes(view.today.elsewhere)}</dd>
    </dl>
  </section>
)

const Quest = ({ view }: { view: ManaView }) => {
  const { active, lines } = view
  if (active === null) return null

  return (
    <section class="panel panel-pad chron-quest" aria-labelledby="quest-h">
      <h3 id="quest-h">{active.isBoss ? t.mana.boss : t.mana.active}</h3>
      <p>{t.mana.questLine(active.title, formatMinutes(active.minutes))}</p>
      <dl class="kv">
        <dt>{t.mana.messages}</dt>
        <dd>{t.mana.messagesLine(active.understandingMessages, active.improvingMessages)}</dd>
        <dt>{t.mana.files}</dt>
        <dd>{t.mana.filesLine(active.filesRead, active.filesChanged)}</dd>
        {lines !== null && (
          <>
            <dt>{t.mana.lines}</dt>
            <dd>{t.mana.linesLine(lines.added, lines.removed, lines.since)}</dd>
          </>
        )}
      </dl>
    </section>
  )
}

// Right now: mana, today, and the quest in hand when there is one.
export const RightNow = ({ view }: { view: ManaView }) => (
  <section class={view.active === null ? 'chron-now two' : 'chron-now'} aria-label={t.chronicle.now}>
    <ManaCard view={view} />
    <Today view={view} />
    <Quest view={view} />
  </section>
)
