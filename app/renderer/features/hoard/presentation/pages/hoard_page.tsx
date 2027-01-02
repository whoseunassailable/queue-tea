import type { Badge, EngineApi, GameState, HoardView, Stage } from '../../../../../shared/engine_api'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { dayOf } from '../../../../core/domain/format'
import { fewOf, needFirst } from '../../../../core/domain/few'
import { totalsOf } from '../../../../core/domain/totals'
import type { Totals } from '../../../../core/domain/totals'
import { Coins, EggArt, StageArt } from '../../../../core/widgets/art'
import { MEDALS } from '../../../../core/widgets/art/medals'
import { useKeptState } from '../../../../core/widgets/kept_state'
import { LeftOut } from '../../../../core/widgets/left_out'
import { PageHeader } from '../../../../core/widgets/page_header'
import { ReadView } from '../../../../core/widgets/read_view'
import { ShowAll } from '../../../../core/widgets/show_all'
import { t } from '../../../../l10n/en'
import { STAGES, stageState, stageXp } from '../../domain/stages'

const LEAST_REALMS = 5

// Each realm that reads keeps its own gold. The total is unknown while any
// record can't be read, and those realms say so in their own row, with the
// note under the rows saying why and where to put it right.
const Hoard = ({ view, totals, onOpenRealm }: { view: HoardView; totals: Totals<GameState>; onOpenRealm: (key: string) => void }) => {
  const [isAll, setAll] = useKeptState('hoard/all', false)
  // The richest first. Those with no gold yet wait behind the button.
  const realms = needFirst(view.realms, r => r.gold).map(realm => ({ id: realm.key, realm }))
  const few = fewOf(realms, Math.max(LEAST_REALMS, view.realms.filter(r => r.gold > 0).length), isAll, null)
  const most = Math.max(1, ...view.realms.map(r => r.gold))

  return (
    <section class="panel panel-pad" aria-labelledby="gold-h">
      <div class="sec-row">
        <h2 id="gold-h">{t.hoard.title}</h2>
      </div>
      <Coins />
      {totals.kind === 'known' ? (
        <p class="gold-big">
          {totals.game.gold} <span>{t.hoard.gold(totals.game.victories)}</span>
        </p>
      ) : (
        <p class="gold-big unknown" title={totals.line}>
          {t.unreadable.hoardFigure} <span>{t.unreadable.hoardGold}</span>
        </p>
      )}
      <div id="hoard-realms" class="hoard-realms">
        {few.shown.map(({ realm }) => (
          <div key={realm.key} class="bar-row">
            <span>{t.hoard.realm(realm.name, realm.victories)}</span>
            <span class="num">{t.hoard.goldCount(realm.gold)}</span>
            <span class="track">
              <span style={{ width: `${(realm.gold / most) * 100}%` }} />
            </span>
          </div>
        ))}
      </div>
      {few.canFold && <ShowAll total={few.total} what={t.hoard.realms} list="hoard-realms" isOpen={isAll} onToggle={() => setAll(!isAll)} />}
      {view.unreadable.map(realm => (
        <div key={realm.key} class="bar-row">
          <span>{t.unreadable.realmRow(realm.name)}</span>
          <span class="num">{t.unreadable.dash}</span>
          <span class="track" />
        </div>
      ))}
      {totals.kind === 'known' ? (
        <p class="card-note">{totals.game.victories === 0 ? t.hoard.noneYet : t.hoard.note}</p>
      ) : (
        <LeftOut line={t.unreadable.totals(totals.line, totals.count)} open={totals.open} onOpen={onOpenRealm} />
      )}
    </section>
  )
}

const stageLine = (stage: Stage, state: 'done' | 'now' | 'locked'): string => {
  if (state === 'done') return `${t.hoard.levels[stage]} · ${t.hoard.hatched}`
  if (state === 'now') return `${t.hoard.levels[stage]} · ${t.hoard.here}`

  return `${t.hoard.levels[stage]} · ${t.hoard.atXp(stageXp(stage).toLocaleString('en-US'))}`
}

// While a record can't be read the stages show only what each needs, with no
// "you are here", and there's no bar to the next level. Every stage past the
// egg wears the locked look, so nothing reads as reached; the egg, which every
// dragon has been, stays plain.
const unknownState = (stage: Stage): 'locked' | null => (stage === 'egg' ? null : 'locked')

const YourDragon = ({ totals }: { totals: Totals<GameState> }) => {
  const game = totals.kind === 'known' ? totals.game : null

  return (
    <section class="panel panel-pad" aria-labelledby="dragon-h">
      <div class="sec-row">
        <h2 id="dragon-h">{t.hoard.dragon}</h2>
        <span class="sec-sub">{game === null ? t.unreadable.levelHead : t.hoard.dragonSub(game.level, game.xp)}</span>
      </div>
      <ol class="stages">
        {STAGES.map(stage => {
          const state = game === null ? unknownState(stage) : stageState(stage, game.stage)

          return (
            <li key={stage} class={state === null ? 'stage-i' : `stage-i ${state}`}>
              <span class="art">{stage === 'egg' ? <EggArt /> : <StageArt stage={stage} />}</span>
              <b>{t.hoard.stages[stage]}</b>
              <i>{stageLine(stage, state ?? 'locked')}</i>
            </li>
          )
        })}
      </ol>
      {game !== null && (
        <div class="bar-row">
          <span>{t.hoard.toLevel(game.level + 1)}</span>
          <span class="num">{t.hoard.xpBar(game.xpIntoLevel, game.xpToNextLevel)}</span>
          <span class="track">
            <span style={{ width: `${(game.xpIntoLevel / game.xpToNextLevel) * 100}%` }} />
          </span>
        </div>
      )}
      <p class="card-note">{t.hoard.rules}</p>
    </section>
  )
}

const BadgeItem = ({ badge, isKnown }: { badge: Badge; isKnown: boolean }) => {
  const percent = Math.round((badge.have / badge.need) * 100)
  const line = t.hoard.badgeLine[badge.id](badge.have, badge.need)
  if (!isKnown) {
    return (
      <li class="bdg">
        <span class="medal" aria-hidden="true" dangerouslySetInnerHTML={{ __html: MEDALS[badge.id] }} />
        <span>
          <b>{t.badges[badge.id]}</b>
          <i>{t.hoard.badgeNeed[badge.id](badge.need)}</i>
        </span>
      </li>
    )
  }

  return (
    <li class={badge.earnedOn === null ? 'bdg' : 'bdg got'}>
      <span class="medal" aria-hidden="true" dangerouslySetInnerHTML={{ __html: MEDALS[badge.id] }} />
      <span>
        <b>{t.badges[badge.id]}</b>
        <i>{badge.earnedOn === null ? line : `${line} · ${dayOf(badge.earnedOn)}`}</i>
        {badge.earnedOn === null && (
          <span class="track" role="img" aria-label={t.hoard.wayAlong(percent)}>
            <span style={{ width: `${percent}%` }} />
          </span>
        )}
      </span>
    </li>
  )
}

export const HoardPage = ({ engine, onOpenRealm }: { engine: EngineApi; onOpenRealm: (key: string) => void }) => {
  const read = useEngineRead(engine, () => engine.readHoard(), [])

  return (
    <main class="page">
      <PageHeader title={t.nav.hoard} meta={t.pageMeta.acrossRealms} />
      <ReadView read={read} line={t.loading.hoard}>
        {view => {
          const totals = totalsOf(view.game, view.unreadable)
          const isKnown = totals.kind === 'known'

          return (
            <>
              <div class="hoard-grid">
                <Hoard view={view} totals={totals} onOpenRealm={onOpenRealm} />
                <YourDragon totals={totals} />
              </div>
              <section class="panel panel-pad" aria-labelledby="badges-h">
                <div class="sec-row">
                  <h2 id="badges-h">{t.hoard.badges}</h2>
                  <span class="sec-sub">{isKnown ? t.hoard.earned(view.game.badges.filter(b => b.earnedOn !== null).length, view.game.badges.length) : t.unreadable.unknown}</span>
                </div>
                <ul class="badge-grid">
                  {view.game.badges.map(badge => (
                    <BadgeItem key={badge.id} badge={badge} isKnown={isKnown} />
                  ))}
                </ul>
              </section>
            </>
          )
        }}
      </ReadView>
    </main>
  )
}
