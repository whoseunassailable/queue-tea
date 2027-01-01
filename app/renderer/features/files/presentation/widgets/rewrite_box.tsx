import { useEffect, useRef, useState } from 'preact/hooks'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { Place, Rewrite } from '../../../../../shared/files'
import { ask as askEngine } from '../../../../core/api/engine_client'
import { t } from '../../../../l10n/en'
import type { Picked } from '../../data/monaco'
import { DiffBox } from './diff_pane'

// onUse says whether the lines could still be put in.
type Props = { engine: EngineApi; place: Place; picked: Picked; onUse: (text: string) => boolean; onClose: () => void }
type State = { kind: 'asking'; problem: string | null } | { kind: 'working'; since: number } | { kind: 'made'; made: Rewrite; problem: string | null }

const linesOf = (text: string): number => text.split('\n').length

const useSeconds = (since: number | null): number => {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (since === null) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1_000)

    return () => clearInterval(timer)
  }, [since])

  return since === null ? 0 : Math.max(0, Math.floor((now - since) / 1_000))
}

// Changes the picked lines by words. What the model wrote is shown beside what
// is there, and goes in only when you take it.
export const RewriteBox = ({ engine, place, picked, onUse, onClose }: Props) => {
  const [wish, setWish] = useState('')
  const [state, setState] = useState<State>({ kind: 'asking', problem: null })
  const box = useRef<HTMLTextAreaElement>(null)
  const seconds = useSeconds(state.kind === 'working' ? state.since : null)
  // A box that goes away while a model works stops it.
  const working = useRef(false)
  working.current = state.kind === 'working'
  useEffect(() => () => {
    if (working.current) void askEngine(engine, () => engine.stopRewrite())
  }, [])
  useEffect(() => {
    if (state.kind === 'asking') box.current?.focus()
  }, [state.kind])

  const send = async () => {
    if (wish.trim() === '') return setState({ kind: 'asking', problem: t.code.changeEmpty })
    setState({ kind: 'working', since: Date.now() })
    const { path, before, text, after } = picked
    const answer = await askEngine(engine, () => engine.rewrite(place.realm, { path, before, picked: text, after, wish }))
    setState(answer.ok ? { kind: 'made', made: answer.data, problem: null } : { kind: 'asking', problem: answer.message })
  }

  return (
    <section class="fl-rewrite" style={state.kind === 'made' ? { '--lines': linesOf(picked.text) + linesOf(state.made.text) } : undefined} aria-label={t.code.changeTitle(picked.from, picked.to)} onKeyDown={event => {
      if (event.key !== 'Escape' || state.kind === 'working') return
      event.preventDefault()
      event.stopPropagation()
      onClose()
    }}>
      {state.kind === 'made' ? (
        <>
          <p class="hint">{t.code.changeMade(state.made.by)}</p>
          {state.made.text === picked.text ? <p>{t.code.changeSame}</p> : <DiffBox path={picked.path} before={picked.text} after={state.made.text} />}
          {state.problem !== null && <p class="field-error" role="alert">{state.problem}</p>}
          <div class="sheet-actions">
            <button type="button" class="btn" onClick={onClose}>{t.code.changeLeave}</button>
            <button type="button" class="btn" onClick={() => setState({ kind: 'asking', problem: null })}>{t.code.changeAgain}</button>
            {state.made.text !== picked.text && <button type="button" class="btn primary" onClick={() => (onUse(state.made.text) ? onClose() : setState({ ...state, problem: t.code.changeMoved }))}>{t.code.changeUse}</button>}
          </div>
        </>
      ) : (
        <form onSubmit={event => { event.preventDefault(); void send() }}>
          <label>
            <span>{t.code.changeTitle(picked.from, picked.to)}</span>
            <textarea
              class="input"
              ref={box}
              rows={2}
              value={wish}
              disabled={state.kind === 'working'}
              placeholder={picked.text === '' ? t.code.changeHintNew : t.code.changeHint}
              aria-invalid={state.kind === 'asking' && state.problem !== null}
              onInput={event => setWish(event.currentTarget.value)}
              onKeyDown={event => {
                if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return
                event.preventDefault()
                void send()
              }}
            />
          </label>
          {state.kind === 'asking' && state.problem !== null && <p class="field-error" role="alert">{state.problem}</p>}
          <div class="sheet-actions">
            {state.kind === 'working' ? (
              <>
                <p role="status" class="grow">{t.code.changeWorking}</p>
                <span aria-hidden="true">{t.code.changeSeconds(seconds)}</span>
                <button type="button" class="btn" onClick={() => void askEngine(engine, () => engine.stopRewrite())}>{t.code.changeStop}</button>
              </>
            ) : (
              <>
                <button type="button" class="btn" onClick={onClose}>{t.actions.cancel}</button>
                <button type="submit" class="btn primary">{t.code.changeAsk}</button>
              </>
            )}
          </div>
        </form>
      )}
    </section>
  )
}
