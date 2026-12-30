import type { ComponentChildren } from 'preact'

import type { AcademyEvidenceRow, AcademyLesson } from '../../../../../shared/academy'
import type { EngineApi } from '../../../../../shared/engine_api'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { Notice, Spinner } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { dayOf } from '../../domain/academy_text'
import { SourceChip } from './academy_list'
import { Act } from './act'

type Props = {
  engine: EngineApi
  realm: string
  row: AcademyEvidenceRow
  lessons: readonly AcademyLesson[]
  next: ComponentChildren
  onRemove: () => void
  onBlocked: (reason: string) => void
  onOpenLesson: (id: string) => void
}

export const EvidencePane = ({ engine, realm, row, lessons, next, onRemove, onBlocked, onOpenLesson }: Props) => {
  const text = useEngineRead(engine, () => engine.readAcademyEvidence(realm, row.id), [realm, row.id])
  const { cause, alternatives, checks } = row.diagnosis
  const drawn = lessons.filter(l => row.lessons.includes(l.id))

  return (
    <article class="ac-pane panel" aria-labelledby="ac-title">
      <header class="ac-pane-top">
        <h2 id="ac-title" tabIndex={-1}>
          {row.title}
        </h2>
        <SourceChip source={row.source} />
        <span class="card-note">{t.academy.added(dayOf(row.added))}</span>
      </header>
      <section>
        <h3>{t.academy.diagnosis}</h3>
        {cause === null ? (
          <p>{t.academy.unknownCause}</p>
        ) : (
          <p>
            <b>{cause}.</b> {t.academy.fixedRules}
          </p>
        )}
        {alternatives.length > 0 && (
          <details>
            <summary>{t.academy.alternatives(alternatives.length)}</summary>
            <ul>
              {alternatives.map(one => (
                <li key={one}>{one}</li>
              ))}
            </ul>
          </details>
        )}
        {checks.length > 0 && (
          <>
            <h4>{cause === null ? t.academy.checksFirst : t.academy.proveWrong}</h4>
            <ul>
              {checks.map(one => (
                <li key={one}>{one}</li>
              ))}
            </ul>
          </>
        )}
      </section>
      <section>
        <h3>{t.academy.lessonsFrom}</h3>
        {drawn.length === 0 ? (
          <p class="card-note">{t.academy.noLessonsFrom}</p>
        ) : (
          <ul class="ac-links">
            {drawn.map(l => (
              <li key={l.id}>
                <button type="button" class="chip-btn" onClick={() => onOpenLesson(l.id)}>
                  {l.name} · {t.academy.statuses[l.status]}
                </button>
              </li>
            ))}
          </ul>
        )}
        {next}
      </section>
      <section>
        <h3>{t.academy.stored}</h3>
        {text.load.status === 'loading' ? (
          <p role="status">
            <Spinner /> {t.academy.readingText}
          </p>
        ) : text.load.status === 'failed' ? (
          <Notice line={text.load.message} onRetry={text.retry} />
        ) : (
          <pre class="ac-text" tabIndex={0} aria-label={t.academy.stored}>
            {text.load.data}
          </pre>
        )}
      </section>
      <Act label={t.academy.remove} blocked={row.remove.blocked} onPress={onRemove} onBlocked={onBlocked} />
    </article>
  )
}
