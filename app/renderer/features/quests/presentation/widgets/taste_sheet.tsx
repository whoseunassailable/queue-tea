import { useLayoutEffect, useRef, useState } from 'preact/hooks'

import type { EngineApi, TasteShot } from '../../../../../shared/engine_api'
import type { TasteChoice } from '../../../../../../types'
import { ask } from '../../../../core/api/engine_client'
import { useModalFocus } from '../../../../core/widgets/modal_focus'
import { Portal } from '../../../../core/widgets/portal'
import { Spinner } from '../../../../core/widgets/states'
import { useModalKeys } from '../../../../core/widgets/window_keys'
import { hrefOf, ROUTES } from '../../../../config/routing/routes'
import { t } from '../../../../l10n/en'
import { askNotes } from '../../../notes/presentation/state_management/notes_asks'
import { CHOICE_KEYS, CHOICES, childNote, shotFor } from '../../domain/taste_view'
import type { TasteRow } from '../../domain/taste_view'
import { SeverityWord } from './taste_severity'

type Props = {
  engine: EngineApi
  realm: string
  questId: string
  questTitle: string
  round: number
  rows: TasteRow[]
  shots: TasteShot[]
  start: { row: number; shot: number }
  onClose: () => void
  onChanged: () => void
}

const KEY_OF: Record<TasteChoice, string> = {
  fix: 'F',
  child: 'C',
  later: 'L',
  skip: 'N',
  again: 'A',
}

// One finding at a time: the screenshot first, what Tea-cide saw beside it,
// and the five things that can happen to it at the foot. Tea-cide's
// suggestion is marked; nothing is decided until Rohan picks.
export const TasteSheet = ({ engine, realm, questId, questTitle, round, rows, shots, start, onClose, onChanged }: Props) => {
  // The order stays as it was when the sheet opened, so deciding a finding
  // doesn't move the one beside it.
  const order = useRef(rows.map(r => r.index))
  const [at, setAt] = useState(Math.min(start.row, Math.max(0, rows.length - 1)))
  const [shot, setShot] = useState(start.shot > 0 ? Math.min(start.shot, shots.length - 1) : shotFor(rows[Math.min(start.row, rows.length - 1)]?.note.text ?? '', shots))
  const [hovered, setHovered] = useState<TasteChoice | null>(null)
  const [chosen, setChosen] = useState<Record<number, TasteChoice | null>>({})
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const undoButton = useRef<HTMLButtonElement>(null)
  useModalFocus(box, onClose)
  useLayoutEffect(() => {
    box.current?.querySelector<HTMLElement>('.tq-choices button')?.focus()
  }, [])

  const index = order.current[at] ?? -1
  const row = rows.find(r => r.index === index) ?? null
  // What Rohan picked, or Tea-cide's default when he hasn't: Fix here for a
  // Medium-or-higher finding, undecided for a smaller one.
  const picked: TasteChoice | null = row === null ? null : index in chosen ? (chosen[index] ?? null) : (row.note.decision?.choice ?? null)
  const fallback: TasteChoice | null = row?.suggested === 'fix' ? 'fix' : null
  const choice = picked ?? fallback
  const isDefault = picked === null && fallback !== null
  const meaningOf = hovered ?? picked ?? row?.suggested ?? null

  const decide = async (next: TasteChoice | null) => {
    if (row === null || busy) return
    setBusy(true)
    setFailure(null)
    if (next === 'child') {
      const note = childNote(questTitle, row, round)
      const made = await ask(engine, () =>
        engine.createNote(realm, {
          title: note.title,
          folder: t.taste.name,
          body: note.body,
          type: 'feature',
        }),
      )
      if (!made.ok) {
        setBusy(false)
        setFailure(made.message)
        return
      }
      const saved = await ask(engine, () => engine.decideTaste(realm, questId, row.index, 'child'))
      setBusy(false)
      if (!saved.ok) {
        setFailure(saved.message)
        return
      }
      onChanged()
      onClose()
      // BrewQuest opens on the note, ready to draft the quest.
      askNotes({ kind: 'brew', id: made.data.id })
      window.location.hash = hrefOf(ROUTES.notes)
      return
    }
    const saved = await ask(engine, () => engine.decideTaste(realm, questId, row.index, next))
    setBusy(false)
    if (!saved.ok) {
      setFailure(saved.message)
      return
    }
    // Undo goes once its decision is undone: focus held on it moves to the
    // choice that was undone, beside it, where the reviewer picks again,
    // rather than to the dialog's first control at the top (modal_focus).
    if (next === null && picked !== null && document.activeElement === undoButton.current) {
      box.current?.querySelector<HTMLElement>(`.tq-choices [data-choice="${picked}"]`)?.focus()
    }
    setChosen(was => ({ ...was, [row.index]: next }))
    onChanged()
    // A choice moves on to the next finding still waiting; undo stays put.
    if (next !== null && at < order.current.length - 1) goTo(at + 1)
  }

  // Each finding opens on the screenshot it names, at 1440 or 900 px.
  const goTo = (next: number) => {
    const to = Math.max(0, Math.min(order.current.length - 1, next))
    setAt(to)
    setShot(shotFor(rows.find(r => r.index === order.current[to])?.note.text ?? '', shots))
  }
  const move = (by: number) => goTo(at + by)

  useModalKeys(box, event => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const key = event.key.toLowerCase()
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      move(1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      move(-1)
    } else if (event.key === 'ArrowRight' && shots.length > 1) {
      setShot(was => (was + 1) % shots.length)
    } else if (event.key === 'ArrowLeft' && shots.length > 1) {
      setShot(was => (was - 1 + shots.length) % shots.length)
    } else if (key === 'u') {
      if (picked !== null) void decide(null)
    } else {
      const picked = CHOICE_KEYS[key]
      if (picked !== undefined) void decide(picked)
    }
  })

  const shown = shots[shot] ?? null

  // The quest pane is a frosted panel, and its blur would hold a fixed sheet
  // inside it; the sheet sits on the app's root instead, over everything.
  return (
    <Portal>
      <div class="scrim" onMouseDown={event => event.target === event.currentTarget && onClose()}>
        <div ref={box} class="sheet panel tq-sheet" role="dialog" aria-modal="true" aria-label={t.taste.sheet.title}>
          <div class="tq-sheet-head">
            <h2 class="sheet-title">{t.taste.sheet.title}</h2>
            {/* One group, so Next disabled under the focus on the last
                finding hands it to Previous beside it (modal_focus). */}
            <span class="tq-nav" role="group" aria-label={t.taste.sheet.pagerLabel}>
              <button type="button" class="link-btn" aria-label={t.taste.sheet.previous} disabled={at === 0} onClick={() => move(-1)}>
                ↑
              </button>
              <span aria-live="polite">{t.taste.sheet.counter(at + 1, order.current.length)}</span>
              <button type="button" class="link-btn" aria-label={t.taste.sheet.next} disabled={at >= order.current.length - 1} onClick={() => move(1)}>
                ↓
              </button>
            </span>
            <button type="button" class="btn" onClick={onClose}>
              {t.taste.sheet.close}
            </button>
          </div>
          <div class="tq-sheet-body">
            <div>
              {shown === null ? (
                <p class="tq-noshot">{t.taste.sheet.noShot}</p>
              ) : (
                <figure class="tq-shot">
                  <img src={shown.src} alt={t.taste.shotAlt(shown.name, shown.width)} />
                  <figcaption>{t.taste.width(shown.width)}</figcaption>
                </figure>
              )}
              {shots.length > 1 && (
                <ul class="tq-thumbs" aria-label={t.taste.sheet.thumbsLabel}>
                  {shots.map((s, i) => (
                    <li key={s.name}>
                      <button type="button" aria-pressed={i === shot} onClick={() => setShot(i)}>
                        <img src={s.src} alt={t.taste.shotAlt(s.name, s.width)} />
                        <span aria-hidden="true">{t.taste.width(s.width)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {row !== null && (
              <div class="tq-read">
                <h3>{row.note.text}</h3>
                <div class="tq-chips">
                  <span class="tag okay">
                    <SeverityWord row={row} />
                  </span>
                  {round >= 2 && row.note.isFixed === false && <span class="tag okay">{t.taste.since.still}</span>}
                  {round >= 2 && row.note.isFixed === undefined && <span class="tag okay">{t.taste.since.fresh}</span>}
                  {isDefault && <span class="tag tq-fix">{t.taste.byDefault}</span>}
                  {picked !== null && <span class="tag tq-decide">{`${t.taste.sheet.chosen}: ${t.taste.decided[picked]}`}</span>}
                </div>
              </div>
            )}
          </div>
          {row !== null && (
            <div class="tq-sheet-foot">
              <div class="tq-choices" role="group" aria-label={t.taste.sheet.choicesLabel}>
                {CHOICES.map(c => {
                  // One shape for all five: the choice that holds is filled,
                  // Tea-cide's suggestion ringed while nothing is picked.
                  const isSuggested = c === row.suggested && picked === null
                  const cls = `btn${choice === c ? ' go' : ''}${isSuggested ? ' tq-suggested' : ''}`

                  return (
                    <button
                      key={c}
                      type="button"
                      data-choice={c}
                      class={cls}
                      aria-pressed={choice === c}
                      aria-keyshortcuts={KEY_OF[c]}
                      title={isSuggested ? t.taste.sheet.suggested : undefined}
                      // Marked, not disabled, while the decision saves: a
                      // disabled button lets go of the focus, and the keyboard
                      // reviewer's place with it. `decide` ignores the press.
                      aria-disabled={busy}
                      onMouseEnter={() => setHovered(c)}
                      onMouseLeave={() => setHovered(null)}
                      onFocus={() => setHovered(c)}
                      onBlur={() => setHovered(null)}
                      onClick={() => void decide(c)}
                    >
                      {t.taste.decided[c]}
                      <span class="tq-key" aria-hidden="true">
                        {KEY_OF[c]}
                      </span>
                    </button>
                  )
                })}
                {picked !== null && (
                  <button ref={undoButton} type="button" class="link-btn" aria-keyshortcuts="U" aria-disabled={busy} onClick={() => void decide(null)}>
                    {t.taste.sheet.undo}
                    <span class="tq-key" aria-hidden="true">
                      U
                    </span>
                  </button>
                )}
              </div>
              {meaningOf !== null && (
                <p class="tq-meaning">
                  {meaningOf === row.suggested && picked === null && hovered === null ? `${t.taste.sheet.suggested}: ` : ''}
                  <strong>{t.taste.decided[meaningOf]}.</strong> {t.taste.sheet.meanings[meaningOf]}
                </p>
              )}
              {busy && (
                <p class="tq-status" role="status">
                  <Spinner />
                  {t.taste.sheet.saving}
                </p>
              )}
              {failure !== null && (
                <p class="tq-status" role="alert">
                  {t.taste.sheet.notSaved(failure)}
                </p>
              )}
              <p class="tq-keys">{t.taste.sheet.keysHint}</p>
            </div>
          )}
        </div>
      </div>
    </Portal>
  )
}
