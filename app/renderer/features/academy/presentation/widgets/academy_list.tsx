import type { AcademyEvidenceRow, AcademyLesson, AcademyLive } from '../../../../../shared/academy'
import { t } from '../../../../l10n/en'
import { chipOf, dayOf } from '../../domain/academy_text'

export type Tab = 'evidence' | 'lessons'

export const SourceChip = ({ source }: { source: AcademyEvidenceRow['source'] }) => <span class={`tag plain ac-source ${source}`}>{t.academy.sources[source]}</span>

type Props = {
  tab: Tab
  evidence: readonly AcademyEvidenceRow[]
  lessons: readonly AcademyLesson[]
  live: AcademyLive | null
  pickedId: string | null
  onPick: (id: string) => void
}

// The picked tab's rows. Each is a button, so Return opens it and ↑ ↓ move between them.
export const AcademyList = ({ tab, evidence, lessons, live, pickedId, onPick }: Props) => (
  <ul class="ac-rows" aria-label={t.academy.tabs[tab](tab === 'evidence' ? evidence.length : lessons.length)}>
    {tab === 'evidence'
      ? evidence.map(row => (
          <li key={row.id}>
            <button type="button" class={row.id === pickedId ? 'ac-row on' : 'ac-row'} aria-current={row.id === pickedId ? 'true' : undefined} data-row={row.id} onClick={() => onPick(row.id)}>
              <b>{row.title}</b>
              <span class="ac-row-tags">
                <SourceChip source={row.source} />
                <span class="card-note">{row.diagnosis.cause ?? t.academy.needsCheck}</span>
              </span>
              <span class="card-note">{t.academy.added(dayOf(row.added))}</span>
            </button>
          </li>
        ))
      : lessons.map(row => {
          const [run] = row.runs
          const chip = run === undefined ? null : chipOf(run, live?.run === run.id)

          return (
            <li key={row.name}>
              <button type="button" class={row.id === pickedId ? 'ac-row on' : 'ac-row'} aria-current={row.id === pickedId ? 'true' : undefined} data-row={row.id} onClick={() => onPick(row.id)}>
                <b>
                  {row.name} · {row.trigger}
                </b>
                <span class="ac-row-tags">
                  <span class={`tag plain ac-status ${row.status}`}>{t.academy.statuses[row.status]}</span>
                  {row.source === 'synthetic' && <SourceChip source="synthetic" />}
                  <span class="card-note">{chip === null ? t.academy.notCompared : `${chip.mark} ${chip.word}`}</span>
                </span>
              </button>
            </li>
          )
        })}
  </ul>
)
