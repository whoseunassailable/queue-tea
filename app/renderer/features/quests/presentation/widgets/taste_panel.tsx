import { useState } from 'preact/hooks'

import type { EngineApi, Recipe, TasteShot } from '../../../../../shared/engine_api'
import type { HelperReport } from '../../../../../../types'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { HelperBot } from '../../../guild/presentation/widgets/helper_bot'
import { t } from '../../../../l10n/en'
import { tasteLines, tasteRows } from '../../domain/taste_view'
import { SeverityWord } from './taste_severity'
import { TasteSheet } from './taste_sheet'
import '../taste.css'

// isQuiet: a quest not yet started shows the panel only once Tea-cide has
// something to say.
type Props = { engine: EngineApi; realm: string; questId: string; questTitle: string; recipe: Recipe; onChanged: () => void; isQuiet?: boolean }

// Tea-cide's report on this quest, when it has one, or null while it has not run.
export const tasteReportOf = (recipe: Recipe): { isOn: boolean; report: HelperReport | null } => {
  const row = recipe.helpers.find(h => h.helper === 'tea-cide')

  return { isOn: row !== undefined && row.route === 'runs', report: row?.report ?? null }
}

const Shots = ({ shots, onOpen }: { shots: TasteShot[]; onOpen: (index: number) => void }) => (
  <ul class="tq-strip" aria-label={t.taste.shots}>
    {shots.slice(0, 3).map((shot, i) => (
      <li key={shot.name}>
        <button type="button" onClick={() => onOpen(i)}>
          <img src={shot.src} alt={t.taste.shotAlt(shot.name, shot.width)} />
          <span>{t.taste.width(shot.width)}</span>
        </button>
      </li>
    ))}
  </ul>
)

// Tea-cide's place in the quest's order, what it said about the last round,
// and the findings that still ask something of Rohan or of Claude.
export const TastePanel = ({ engine, realm, questId, questTitle, recipe, onChanged, isQuiet = false }: Props) => {
  const { isOn, report } = tasteReportOf(recipe)
  const lines = tasteLines(report)
  const round = report?.round ?? 0
  const shots = useEngineRead(engine, () => (round >= 1 ? engine.readTasteShots(realm, questId, round) : Promise.resolve({ ok: true as const, data: [] })), [realm, questId, round])
  const [open, setOpen] = useState<{ row: number; shot: number } | null>(null)
  if (report === null && (!isOn || isQuiet)) return null
  const rows = report?.state === 'reported' ? tasteRows(report) : { open: [], fixed: [] }
  const shotList = shots.load.status === 'ready' ? shots.load.data : []

  return (
    <section class="tq" aria-label={t.taste.label}>
      <div class="tq-head">
        <span class="tq-face">
          <HelperBot id="tea-cide" mood="idle" size={36} />
        </span>
        <div class="tq-head-text">
          <div class="tq-title">
            <h3 class="tq-name">{t.taste.name}</h3>
            {lines.tag !== null && <span class={`tag tq-${lines.tag.tone}`}>{lines.tag.text}</span>}
          </div>
          <p class="tq-meta">{lines.meta}</p>
        </div>
      </div>
      <div class="bubble">
        <p>{lines.bubble}</p>
      </div>
      {round >= 1 && shotList.length > 0 && <Shots shots={shotList} onOpen={shot => setOpen({ row: 0, shot })} />}
      {round >= 1 && shots.load.status === 'failed' && <p class="hint" role="alert">{t.taste.shotsFailed(shots.load.message)}</p>}
      {rows.open.length > 0 && (
        <ul class="tq-rows" aria-label={t.taste.findingsLabel}>
          {rows.open.map((row, i) => (
            <li key={row.index}>
              <button type="button" class={row.isBlocking ? 'tq-row' : 'tq-row minor'} onClick={() => setOpen({ row: i, shot: 0 })}>
                <span class="tq-row-text">
                  <SeverityWord row={row} />
                  {round >= 2 && row.note.isFixed === false && <span class="tq-since">{t.taste.since.still} · </span>}
                  {round >= 2 && row.note.isFixed === undefined && <span class="tq-since">{t.taste.since.fresh} · </span>}
                  {row.note.text}
                </span>
                <span class="tq-row-end">
                  {row.choice !== null ? <span class="tag tq-row-choice">{t.taste.decided[row.choice]}</span> : <span class="tag tq-row-choice open">{t.taste.undecided}</span>}
                  <span class="tq-go" aria-hidden="true">
                    ›
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {rows.fixed.length > 0 && (
        <details class="tq-fixed">
          <summary>{t.taste.fixed(rows.fixed.length)}</summary>
          <ul aria-label={t.taste.fixedLabel}>
            {rows.fixed.map(row => (
              <li key={row.index}>{row.note.text}</li>
            ))}
          </ul>
        </details>
      )}
      <div class="tq-foot">
        <p class="tq-next">{lines.next}</p>
        {rows.open.length > 0 && (
          <button type="button" class="btn primary" onClick={() => setOpen({ row: 0, shot: 0 })}>
            {t.taste.review}
          </button>
        )}
      </div>
      {open !== null && report !== null && (
        <TasteSheet engine={engine} realm={realm} questId={questId} questTitle={questTitle} round={round} rows={rows.open} shots={shotList} start={open} onClose={() => setOpen(null)} onChanged={onChanged} />
      )}
    </section>
  )
}
