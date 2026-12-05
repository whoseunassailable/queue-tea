import type { ComponentChildren } from 'preact'
import { useId, useState } from 'preact/hooks'

import { Pick, Tick } from '../../../../core/widgets/field'
import { t } from '../../../../l10n/en'
import { partModeOf, sagasOf, tickPart, withQuestPart } from '../../domain/quest_form'
import type { PartChoices } from '../../domain/quest_form'
import '../part_of.css'

type Props = {
  choices: PartChoices
  parts: string[]
  isRequired: boolean
  error?: string | undefined
  onChange: (parts: string[]) => void
  // The New saga… title field, drawn under its row while it's ticked.
  newSagaField: ComponentChildren
}

// Part of, as two answers: On its own, which excludes the rest, or In a saga,
// where any number of sagas add up. Lone quests wait behind one select, since
// picking one turns it into a saga. The error takes the hint's place and
// describes the saga list, so a failed submit puts focus on its first tick.
export const PartOfPicker = ({ choices, parts, isRequired, error, onChange, newSagaField }: Props) => {
  const id = useId()
  const errorId = `${id}-error`
  // The sagas ticked before On its own was picked, so In a saga brings them back.
  const [kept, setKept] = useState<string[]>([])
  const mode = partModeOf(parts)
  const questIds = choices.quests.map(quest => quest.id)
  const quest = parts.find(part => questIds.includes(part)) ?? ''
  const count = sagasOf({ parts }).length
  const hint = mode === 'alone' ? t.form.aloneHint : count >= 2 ? t.form.sharedHint(count) : t.form.shareHint

  return (
    <fieldset class="form-group part-of">
      <legend>
        {t.form.partOf}
        {isRequired && ' *'}
      </legend>
      <div class="segments part-mode">
        <Pick
          name={`${id}-mode`}
          label={t.form.alone}
          isPicked={mode === 'alone'}
          onPick={() => {
            setKept(parts)
            onChange(['none'])
          }}
        />
        <Pick name={`${id}-mode`} label={t.form.inSaga} isPicked={mode === 'saga'} onPick={() => onChange(kept)} />
      </div>
      <fieldset class="saga-picks" hidden={mode === 'alone'} aria-describedby={error === undefined ? undefined : errorId}>
        <legend class="sr">{t.form.sagas}</legend>
        {choices.sagas.map(saga => (
          <label key={saga.id} class="pick saga-pick">
            <input type="checkbox" checked={parts.includes(saga.id)} onChange={() => onChange(tickPart(parts, saga.id))} />
            <span class="pick-label">{saga.title}</span>
            <span class="saga-meta">
              {saga.isActive && <span class="saga-active">{t.form.active}</span>}
              {saga.total > 0 && (
                <>
                  <span>
                    {t.form.sagaDone(saga.done, saga.total)}
                    <span class="sr"> {t.form.chaptersDone}</span>
                  </span>
                  <span class="saga-bar" aria-hidden="true">
                    <i style={{ width: `${Math.round((saga.done / saga.total) * 100)}%` }} />
                  </span>
                </>
              )}
            </span>
          </label>
        ))}
        <Tick label={t.form.newSaga} isTicked={parts.includes('new')} onTick={() => onChange(tickPart(parts, 'new'))} />
        {parts.includes('new') && <div class="saga-new">{newSagaField}</div>}
        {choices.quests.length > 0 && (
          <div class="saga-from">
            <label for={`${id}-quest`}>{t.form.fromQuest}</label>
            <select id={`${id}-quest`} class="chip-select" value={quest} onChange={event => onChange(withQuestPart(parts, questIds, (event.target as HTMLSelectElement).value || null))}>
              <option value="">{t.form.pickQuest}</option>
              {choices.quests.map(choice => (
                <option key={choice.id} value={choice.id}>
                  {choice.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </fieldset>
      {error === undefined ? (
        <p class="hint part-hint">{hint}</p>
      ) : (
        <p class="field-error" id={errorId}>
          {error}
        </p>
      )}
    </fieldset>
  )
}
