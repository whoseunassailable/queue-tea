import { useState } from 'preact/hooks'

import type { ChronicleScope, ChronicleView, EngineApi } from '../../../../../shared/engine_api'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { LeftOut, LeftOutLine } from '../../../../core/widgets/left_out'
import { PageHeader } from '../../../../core/widgets/page_header'
import { ReadView } from '../../../../core/widgets/read_view'
import { Empty } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { RightNow } from '../widgets/right_now'
import { Victories } from '../widgets/victories'
import { WeekPanel } from '../widgets/week_panel'

const DAY_MS = 86_400_000
const WEEK_DAYS = 7

const shiftDays = (day: string, days: number): string => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)

// No victory and no time ever: the week and its victories would only be zeros.
const isBlank = (view: ChronicleView): boolean => !view.hasAny && !view.hasTime

// The records left out of these figures, if any, with the way to put them right.
const leftOutOf = (view: ChronicleView, onOpenRealm: (key: string) => void) =>
  view.unreadable[0] === undefined ? null : { line: t.unreadable.leftOut(t.unreadable.line(view.unreadable.map(r => r.name)), view.unreadable.length), open: view.unreadable[0], onOpen: onOpenRealm }

const Blank = ({ view, scope, onScope, onOpenRealm }: { view: ChronicleView; scope: ChronicleScope; onScope: (scope: ChronicleScope) => void; onOpenRealm: (key: string) => void }) => {
  const { empty } = t.chronicle
  const isRealm = scope === 'realm'
  const others = isRealm && view.others.length > 0
  const leftOut = leftOutOf(view, onOpenRealm)

  return (
    <Empty isSlot title={isRealm ? empty.realm : empty.all} line={isRealm ? empty.realmLine : empty.allLine} hint={others ? empty.others(view.others) : leftOut !== null ? <LeftOutLine {...leftOut} /> : undefined}>
      {others && (
        <button type="button" class="btn" onClick={() => onScope('all')}>
          {empty.seeAll}
        </button>
      )}
    </Empty>
  )
}

type PageProps = { engine: EngineApi; realm: string; name: string; path: string; scope: ChronicleScope; onScope: (scope: ChronicleScope) => void; onFollowUp: (title: string) => void; onOpenRealm: (key: string) => void }

// What happened and what's happening: right now (mana, today, the quest in
// hand), then a week at a time with its victories.
export const ChroniclePage = ({ engine, realm, name, path, scope, onScope, onFollowUp, onOpenRealm }: PageProps) => {
  const [week, setWeek] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | null>(null)

  return (
    <main class="page chron">
      <PageHeader
        title={t.chronicle.title}
        meta={scope === 'all' ? t.pageMeta.acrossRealms : name}
        metaIsScope
        actions={
          <div class="seg" role="group" aria-label={t.chronicle.which}>
            <button type="button" class={scope === 'realm' ? 'on' : ''} aria-pressed={scope === 'realm'} onClick={() => onScope('realm')}>
              {t.chronicle.thisRealm}
            </button>
            <button type="button" class={scope === 'all' ? 'on' : ''} aria-pressed={scope === 'all'} onClick={() => onScope('all')}>
              {t.chronicle.allRealms}
            </button>
          </div>
        }
      />
      {/* One per scope, so one's figures never stand under the other's name. */}
      <Figures key={`${realm}/${scope}`} engine={engine} realm={realm} name={name} path={path} scope={scope} week={week} onWeek={setWeek} picked={picked} onPicked={setPicked} onScope={onScope} onFollowUp={onFollowUp} onOpenRealm={onOpenRealm} />
    </main>
  )
}

type FiguresProps = PageProps & { week: string | null; onWeek: (week: string) => void; picked: string | null; onPicked: (day: string | null) => void }

const Figures = ({ engine, realm, name, path, scope, week, onWeek, picked, onPicked, onScope, onFollowUp, onOpenRealm }: FiguresProps) => {
  const now = useEngineRead(engine, () => engine.readMana(realm, scope), [realm, scope])
  const read = useEngineRead(engine, () => engine.readChronicle(scope === 'all' ? null : realm, week), [realm, scope, week])
  const first = read.load.status === 'ready' ? (read.load.data.days[0]?.day ?? null) : null
  const step = (by: number) => {
    if (first === null) return
    const next = shiftDays(first, by * WEEK_DAYS)
    // The week asked for already, which couldn't be read: ask again.
    if (next === week) read.refresh()
    else onWeek(next)
    onPicked(null)
  }

  return (
    <>
      <ReadView read={now} line={t.loading.mana}>
        {view => <RightNow view={view} realm={scope === 'all' ? name : null} onRetry={now.retry} />}
      </ReadView>
      <ReadView read={read} line={t.loading.chronicle}>
        {view => {
          const leftOut = leftOutOf(view, onOpenRealm)

          return isBlank(view) ? (
            <Blank view={view} scope={scope} onScope={onScope} onOpenRealm={onOpenRealm} />
          ) : (
            <>
              <WeekPanel view={view} picked={picked} showRealm={scope === 'all'} note={leftOut !== null && <LeftOut {...leftOut} />} onPick={onPicked} onStep={step} />
              <Victories view={view} path={path} showRealm={scope === 'all'} onLastWeek={() => step(-1)} onFollowUp={onFollowUp} />
            </>
          )
        }}
      </ReadView>
    </>
  )
}
