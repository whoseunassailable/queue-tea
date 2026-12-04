import { useState } from 'preact/hooks'

import type { ChronicleView, VictoryLine } from '../../../../../shared/engine_api'
import { dayAndTime, dayName, formatMinutes } from '../../../../core/domain/format'
import { PriorityTag, XpReward } from '../../../../core/widgets/tags'
import { t } from '../../../../l10n/en'

const SHORT_COMMIT = 7

const RANK = { light: 0, medium: 1, hard: 2 } as const

const movedClass = (line: VictoryLine): string => {
  const moved = RANK[line.actual] - RANK[line.expected]
  if (moved === 0) return ''

  return moved > 0 ? 'harder' : 'easier'
}

const Row = ({ line, showRealm, isOpen, onOpen }: { line: VictoryLine; showRealm: boolean; isOpen: boolean; onOpen: () => void }) => (
  <tr class={isOpen ? 'tbl-open' : undefined}>
    <td class="t">
      <button type="button" class="title-btn" aria-label={t.chronicle.open(line.title)} aria-expanded={isOpen} onClick={onOpen}>
        {line.title}
      </button>
    </td>
    <td>
      <PriorityTag priority={line.priority} />
    </td>
    {showRealm && <td>{line.realm}</td>}
    <td class="num">{dayName(line.finished.slice(0, 10))}</td>
    <td class="num">{formatMinutes(line.minutes)}</td>
    <td>
      {`${t.difficulty[line.expected]} → `}
      <span class={movedClass(line)}>{t.difficulty[line.actual]}</span>
    </td>
    <td>
      <XpReward xp={line.xp} />
    </td>
  </tr>
)

const Detail = ({ line, canFollowUp, onFollowUp }: { line: VictoryLine; canFollowUp: boolean; onFollowUp: (title: string) => void }) => (
  <section class="panel panel-pad" aria-label={line.title}>
    <div class="sec-row">
      <h2>{line.title}</h2>
    </div>
    <dl class="kv">
      <dt>{t.chronicle.detail.time}</dt>
      <dd>{t.chronicle.span(formatMinutes(line.minutes), line.started === null ? null : dayAndTime(line.started), dayAndTime(line.finished))}</dd>
      <dt>{t.chronicle.detail.effort}</dt>
      <dd>{t.chronicle.effort(line.improvingMessages)}</dd>
      <dt>{t.chronicle.detail.files}</dt>
      <dd>{t.chronicle.files(line.filesRead, line.filesChanged)}</dd>
      <dt>{t.chronicle.detail.lines}</dt>
      <dd>{t.chronicle.lines(line.linesAdded, line.linesRemoved, line.filesTouched)}</dd>
      {line.branch !== null && (
        <>
          <dt>{t.chronicle.detail.branch}</dt>
          <dd class="mono">{line.branch}</dd>
        </>
      )}
      {line.startCommit !== null && (
        <>
          <dt>{t.chronicle.detail.from}</dt>
          <dd class="mono">{line.startCommit.slice(0, SHORT_COMMIT)}</dd>
        </>
      )}
    </dl>
    {canFollowUp && (
      <div class="row-end">
        <span class="card-note grow">{t.chronicle.followUpNote}</span>
        <button type="button" class="btn" onClick={() => onFollowUp(t.chronicle.followUpTitle(line.title))}>
          {t.chronicle.followUp}
        </button>
      </div>
    )}
  </section>
)

type WinsProps = { view: ChronicleView; path: string; showRealm: boolean; onLastWeek: () => void; onFollowUp: (title: string) => void }

const Wins = ({ view, path, showRealm, onLastWeek, onFollowUp }: WinsProps) => {
  const [openId, setOpen] = useState<string | null>(null)
  const open = view.victories.find(v => v.id === openId)
  if (!view.hasAny) return <p class="hint">{t.chronicle.none}</p>
  if (view.victories.length === 0) {
    return (
      <>
        <p class="hint">{view.isThisWeek ? t.chronicle.noneThisWeek : t.chronicle.noneThatWeek}</p>
        {view.isThisWeek && view.lastWeek.victories > 0 && (
          <button type="button" class="link-btn" onClick={onLastWeek}>
            {t.chronicle.lastWeek(view.lastWeek.victories, formatMinutes(view.lastWeek.minutes))}
          </button>
        )}
      </>
    )
  }
  const { columns } = t.chronicle

  return (
    <>
      <div class="tbl-wrap">
        <table class="tbl">
          <thead>
            <tr>
              <th>{columns.quest}</th>
              <th>{columns.priority}</th>
              {showRealm && <th>{columns.realm}</th>}
              <th>{columns.wonOn}</th>
              <th>{columns.time}</th>
              <th>{columns.moved}</th>
              <th>{columns.xp}</th>
            </tr>
          </thead>
          <tbody>
            {view.victories.map(line => (
              <Row key={line.id} line={line} showRealm={showRealm} isOpen={line.id === openId} onOpen={() => setOpen(line.id === openId ? null : line.id)} />
            ))}
          </tbody>
        </table>
      </div>
      {open !== undefined && <Detail line={open} canFollowUp={open.realmPath === path} onFollowUp={onFollowUp} />}
    </>
  )
}

// The week's victories, each opening on what it took.
export const Victories = (props: WinsProps) => (
  <section class="panel panel-pad" aria-labelledby="wins-h">
    <div class="sec-row">
      <h2 id="wins-h">{t.chronicle.wins(props.view.isThisWeek)}</h2>
    </div>
    <Wins {...props} />
  </section>
)
