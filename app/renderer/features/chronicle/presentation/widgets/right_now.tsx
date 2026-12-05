import type { DayTime, ManaAllowance, ManaView } from '../../../../../shared/engine_api'
import { clockTime, formatMinutes, manaLeft, refillTime, weekdayOf } from '../../../../core/domain/format'
import { Failed } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'

const ATTENTION_PERCENT = 90

const Orb = ({ allowance, view }: { allowance: ManaAllowance; view: ManaView }) => {
  const left = manaLeft(allowance)
  const used = Math.round(allowance.percent)
  const seen = clockTime(allowance.seenAt)
  // An old reading's refill time may already have passed, so it isn't shown.
  const refills = allowance.isStale ? null : refillTime(allowance)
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
        <p class="big mana-used">{t.mana.used(used)}</p>
        {refills !== null && <p class="mana-refills">{t.mana.refills(refills)}</p>}
        {/* When the reading is old the note says so first, and that line stays
            when the card is narrow. */}
        <p class={allowance.isStale ? 'card-note stale' : 'card-note'}>
          <span>{allowance.isStale ? t.mana.lastSeen(seen) : t.mana.from(seen)}</span> <span class="mana-rules">{rules}</span>
        </p>
      </div>
    </div>
  )
}

// The allowance is the account's, whichever realms the page shows, so its
// meta line says so.
const ManaCard = ({ view }: { view: ManaView }) => (
  <section class="panel panel-pad chron-mana" aria-labelledby="mana-h">
    <div class="sec-row">
      <h2 id="mana-h">{t.mana.orb}</h2>
      <span class="sec-sub">{t.mana.orbSub}</span>
    </div>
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

const Today = ({ today }: { today: DayTime }) => (
  <section class="panel panel-pad" aria-labelledby="today-h">
    <div class="sec-row">
      <h2 id="today-h">{t.mana.today}</h2>
      <span class="sec-sub">{`${weekdayOf(today.day)} ${Number(today.day.slice(8, 10))}`}</span>
    </div>
    <p class="big">{formatMinutes(today.onQuests + today.elsewhere)}</p>
    <dl class="kv">
      <dt>{t.mana.onQuests}</dt>
      <dd>{formatMinutes(today.onQuests)}</dd>
      <dt>{t.mana.elsewhere}</dt>
      <dd>{formatMinutes(today.elsewhere)}</dd>
    </dl>
  </section>
)

// Across all realms the quest in hand is still this realm's, so its title's
// meta line names the realm.
const Quest = ({ view, realm }: { view: ManaView; realm: string | null }) => {
  const { active, lines } = view
  if (active === null) return null

  return (
    <section class="panel panel-pad chron-quest" aria-labelledby="quest-h">
      <div class="sec-row">
        <h2 id="quest-h">{active.isBoss ? t.mana.boss : t.mana.active}</h2>
        {realm !== null && <span class="sec-sub">{realm}</span>}
      </div>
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

type Props = { view: ManaView; realm: string | null; onRetry: () => void }

// Right now: mana, today, and the quest in hand when there is one. When this
// realm's record can't be read, its parts say so beside the mana. `realm`
// names this realm when the page shows all of them.
export const RightNow = ({ view, realm, onRetry }: Props) => {
  const cards = 1 + (view.today === null ? 0 : 1) + (view.active === null && view.realmFailed === null ? 0 : 1)

  return (
    <section class={cards === 3 ? 'chron-now' : 'chron-now two'} aria-label={t.chronicle.now}>
      <ManaCard view={view} />
      {view.today !== null && <Today today={view.today} />}
      {view.realmFailed === null ? (
        <Quest view={view} realm={realm} />
      ) : (
        <section class="panel panel-pad">
          <Failed message={view.realmFailed} onRetry={onRetry} />
        </section>
      )}
    </section>
  )
}
