import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'

import type { AcademyEvidenceRow, AcademyLesson, LessonField, LessonFields, LessonForm } from '../../../../../shared/academy'
import { LESSON_FIELDS, LESSON_FORMS, lessonProblems } from '../../../../../shared/academy'
import { Field, Group, Pick } from '../../../../core/widgets/field'
import { focusFirstError } from '../../../../core/widgets/modal_focus'
import { t } from '../../../../l10n/en'
import { SourceChip } from './academy_list'
import { Act } from './act'

type Props = {
  lesson: AcademyLesson
  evidence: readonly AcademyEvidenceRow[]
  realm: string
  pending: string | null
  isEditing: boolean
  // Mark reviewed, where this pane holds it.
  next: ComponentChildren
  onEdit: () => void
  onSave: (fields: LessonFields, version: string) => Promise<boolean>
  onCancel: () => void
  onReject: () => void
  onRedraft: () => void
  onBlocked: (reason: string) => void
  onOpenEvidence: (id: string) => void
}

const fieldsOf = ({ form, trigger, text, counterexample, reviewWhen }: AcademyLesson): LessonFields => ({ form, trigger, text, counterexample, reviewWhen })
const labelOf = (field: LessonField, form: LessonForm) => (field === 'text' && form === 'steps' ? t.academy.stepsField : t.academy.fields[field])

export const LessonPane = ({ lesson, evidence, realm, pending, isEditing, next, onEdit, onSave, onCancel, onReject, onRedraft, onBlocked, onOpenEvidence }: Props) => {
  // The words being edited and the version they came from. A refused save moves
  // to the version now shown, so pressing Save again is a knowing choice.
  const [draft, setDraft] = useState(() => ({ fields: fieldsOf(lesson), version: lesson.version }))
  const [touched, setTouched] = useState<ReadonlySet<LessonField>>(new Set())
  const form = useRef<HTMLFormElement>(null)
  const latest = useRef(lesson.version)
  latest.current = lesson.version
  useEffect(() => {
    if (!isEditing) return
    setDraft({ fields: fieldsOf(lesson), version: lesson.version })
    setTouched(new Set())
    form.current?.querySelector('textarea')?.focus()
  }, [isEditing])
  const problems = lessonProblems(draft.fields)

  const save = async (event: Event) => {
    event.preventDefault()
    if (pending !== null) return
    setTouched(new Set(LESSON_FIELDS))
    if (Object.keys(problems).length > 0) {
      setTimeout(() => focusFirstError(form.current), 0)

      return
    }
    if (!(await onSave(draft.fields, draft.version))) setDraft(was => ({ ...was, version: latest.current }))
  }

  return (
    <article class="ac-pane panel" aria-labelledby="ac-title">
      <header class="ac-pane-top">
        <h2 id="ac-title" tabIndex={-1}>
          {lesson.name}
        </h2>
        <span class={`tag plain ac-status ${lesson.status}`}>{t.academy.statuses[lesson.status]}</span>
        <SourceChip source={lesson.source} />
      </header>
      <p class="card-note">{t.academy.statusLines[lesson.status]}</p>
      {isEditing ? (
        <form ref={form} class="ac-form" aria-label={t.academy.editLabel(lesson.name)} noValidate onSubmit={event => void save(event)}>
          <Group label={t.academy.formLabel}>
            {LESSON_FORMS.map(one => (
              <Pick key={one} name="ac-form" label={t.academy.forms[one].name} detail={t.academy.forms[one].detail} isPicked={draft.fields.form === one} onPick={() => setDraft({ ...draft, fields: { ...draft.fields, form: one } })} />
            ))}
          </Group>
          {LESSON_FIELDS.map(field => (
            <Field
              key={field}
              label={labelOf(field, draft.fields.form)}
              value={draft.fields[field]}
              error={touched.has(field) ? problems[field] : undefined}
              isRequired
              isLong
              onInput={value => setDraft({ ...draft, fields: { ...draft.fields, [field]: value } })}
              onBlur={() => setTouched(new Set([...touched, field]))}
            />
          ))}
          <div class="ac-actions">
            <button type="submit" class="btn primary">
              {pending === 'save' ? t.academy.saving : t.academy.save}
            </button>
            <button type="button" class="btn" onClick={onCancel}>
              {t.academy.cancel}
            </button>
          </div>
        </form>
      ) : (
        <dl class="ac-fields">
          {LESSON_FIELDS.map(field => (
            <div key={field}>
              <dt>{field === 'text' && lesson.form === 'steps' ? t.academy.stepsShown : t.academy.fields[field]}</dt>
              <dd>{field === 'text' && lesson.form === 'steps' ? <ol>{lesson.text.split('\n').map((step, at) => <li key={at}>{step}</li>)}</ol> : lesson[field]}</dd>
            </div>
          ))}
        </dl>
      )}
      <p class="card-note">{t.academy.scope(realm, lesson.role)}</p>
      <details>
        <summary>{t.academy.whatChanges}</summary>
        <p class="card-note">{t.academy.whatChangesLine[lesson.form]}</p>
        <pre class="ac-text">+ {lesson.given}</pre>
      </details>
      <section>
        <h3>{t.academy.cameFrom}</h3>
        <ul class="ac-links">
          {lesson.sources.map(id => {
            const row = evidence.find(e => e.id === id)

            return <li key={id}>{row === undefined ? <span class="card-note">⚠ {t.academy.evidenceGone}</span> : <button type="button" class="chip-btn" onClick={() => onOpenEvidence(id)}>{row.title}</button>}</li>
          })}
        </ul>
      </section>
      {lesson.status !== 'rejected' && lesson.status !== 'superseded' && (
        <div class="ac-actions">
          {lesson.status === 'draft' && !isEditing && <Act label={t.academy.edit} blocked={lesson.can.edit.blocked} onPress={onEdit} onBlocked={onBlocked} />}
          {next}
          {lesson.status !== 'draft' && <Act label={t.academy.redraft} blocked={lesson.can.redraft.blocked} isBusy={pending === 'redraft'} busyLabel={t.academy.drafting} onPress={onRedraft} onBlocked={onBlocked} />}
          <Act label={t.academy.reject} blocked={lesson.can.reject.blocked} onPress={onReject} onBlocked={onBlocked} />
        </div>
      )}
    </article>
  )
}
