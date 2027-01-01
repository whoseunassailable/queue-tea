import { useEffect, useRef, useState } from 'preact/hooks'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { Place, SearchAsk, SearchFound, SearchHit } from '../../../../../shared/files'
import { ask } from '../../../../core/api/engine_client'
import { Failed, Spinner } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'

const WAIT_MS = 300
const TOGGLES = [
  { key: 'isCaseSensitive', sign: 'Aa' },
  { key: 'isWholeWord', sign: 'W' },
  { key: 'isRegex', sign: '.*' },
] as const
type State = { status: 'idle' | 'working' } | { status: 'failed'; message: string } | { status: 'found'; found: SearchFound }

const byFile = (hits: readonly SearchHit[]): [string, SearchHit[]][] => {
  const all = new Map<string, SearchHit[]>()
  for (const hit of hits) all.set(hit.path, [...(all.get(hit.path) ?? []), hit])

  return [...all]
}

// Find in files: it looks a moment after the last key, or at once on Enter,
// and the newest search is the one that shows. What is looked for stays with the workbench, and each
// time the search is asked for its box takes the keyboard.
export const SearchPane = ({ engine, place, wanted, asked, onWant: setWanted, onOpen }: { engine: EngineApi; place: Place; wanted: SearchAsk; asked: number; onWant: (wanted: SearchAsk) => void; onOpen: (hit: SearchHit) => void }) => {
  const box = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (asked === 0) return
    box.current?.focus()
    box.current?.select()
  }, [asked])
  const [state, setState] = useState<State>({ status: 'idle' })
  const number = useRef(0)
  // How often the same words were asked for again.
  const [again, setAgain] = useState(0)
  const searched = useRef(0)
  useEffect(() => {
    number.current += 1
    const mine = number.current
    if (wanted.text.trim() === '') {
      setState({ status: 'idle' })

      return undefined
    }
    const wait = again === searched.current ? WAIT_MS : 0
    searched.current = again
    const timer = setTimeout(() => {
      setState({ status: 'working' })
      void ask(engine, () => engine.searchFiles(place, wanted)).then(answer => {
        if (mine === number.current) setState(answer.ok ? { status: 'found', found: answer.data } : { status: 'failed', message: answer.message })
      })
    }, wait)

    return () => clearTimeout(timer)
  }, [engine, place.realm, place.questId, wanted, again])
  const groups = state.status === 'found' ? byFile(state.found.hits) : []

  return (
    <div class="fl-search">
      <div class="fl-find">
        <input ref={box} type="search" class="input" value={wanted.text} placeholder={t.code.searchFor} aria-label={t.code.searchFor} onInput={event => setWanted({ ...wanted, text: event.currentTarget.value })} onKeyDown={event => event.key === 'Enter' && !event.isComposing && setAgain(again + 1)} />
        {TOGGLES.map(({ key, sign }) => (
          <button key={key} type="button" class={wanted[key] ? 'fl-toggle on' : 'fl-toggle'} aria-pressed={wanted[key]} aria-label={t.code.searchHow[key]} title={t.code.searchHow[key]} onClick={() => setWanted({ ...wanted, [key]: !wanted[key] })}>
            {sign}
          </button>
        ))}
      </div>
      <p class="hint" role="status">
        {state.status === 'working' && <><Spinner /> {t.code.searching}</>}
        {state.status === 'found' && t.code.foundIn(state.found.hits.length, groups.length, state.found.isCut)}
        {state.status === 'idle' && t.code.searchLine}
      </p>
      {state.status === 'failed' && <Failed message={state.message} onRetry={() => setAgain(again + 1)} />}
      <div class="fl-hits">
        {groups.map(([path, hits]) => (
          <section key={path} aria-label={path}>
            <h4 title={path}>{path.slice(path.lastIndexOf('/') + 1)} <small>{path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : ''}</small></h4>
            {hits.map(hit => (
              <button key={`${hit.line}:${hit.column}`} type="button" class="fl-hit" onClick={() => onOpen(hit)}>
                <span>{hit.line}</span>
                <code>{hit.text.trim()}</code>
              </button>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
