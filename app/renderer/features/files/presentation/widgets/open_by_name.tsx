import { useMemo, useState } from 'preact/hooks'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { Place } from '../../../../../shared/files'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { Dialog } from '../../../../core/widgets/dialog'
import { Failed } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { foundFor } from '../../domain/open_by_name'

const Marked = ({ path, at }: { path: string; at: readonly number[] }) => {
  const marked = new Set(at)

  return <>{[...path].map((letter, i) => (marked.has(i) ? <b key={i}>{letter}</b> : letter))}</>
}

// ⌘P: a file by part of its name; with nothing typed, the ones opened last.
export const OpenByName = ({ engine, place, recent, onOpen, onClose }: { engine: EngineApi; place: Place; recent: readonly string[]; onOpen: (path: string) => void; onClose: () => void }) => {
  const read = useEngineRead(engine, () => engine.listFiles(place), [place.realm, place.questId])
  const [typed, setTyped] = useState('')
  const [at, setAt] = useState(0)
  const paths = read.load.status === 'ready' ? read.load.data.paths : []
  const found = useMemo(() => foundFor(typed, paths, recent), [typed, paths, recent])
  const picked = Math.min(at, found.length - 1)
  const open = () => {
    const one = found[picked]
    if (one === undefined) return
    onClose()
    onOpen(one.path)
  }

  return (
    <Dialog title={t.code.openByName} isSheet onCancel={onClose} onSubmit={open}>
      <input
        class="input"
        value={typed}
        placeholder={t.code.partOfName}
        aria-label={t.code.partOfName}
        role="combobox"
        aria-expanded={found.length > 0}
        aria-controls="fl-found"
        aria-activedescendant={picked >= 0 ? `fl-found-${picked}` : undefined}
        onInput={event => { setTyped(event.currentTarget.value); setAt(0) }}
        onKeyDown={event => {
          const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
          if (step === 0 || found.length === 0) return
          event.preventDefault()
          const next = (picked + step + found.length) % found.length
          setAt(next)
          document.getElementById(`fl-found-${next}`)?.scrollIntoView?.({ block: 'nearest' })
        }}
      />
      {read.load.status === 'loading' && <p class="hint" role="status">{t.code.reading}</p>}
      {read.load.status === 'failed' && <Failed message={read.load.message} onRetry={read.retry} />}
      {read.load.status === 'ready' && found.length === 0 && <p class="hint">{typed.trim() === '' ? t.code.typeAName : t.code.noFile(typed.trim())}</p>}
      <ul class="fl-found" id="fl-found" role="listbox" aria-label={t.code.files}>
        {found.map((one, i) => (
          <li key={one.path} id={`fl-found-${i}`} role="option" aria-selected={i === picked} class={i === picked ? 'on' : undefined} onMouseMove={() => setAt(i)} onClick={() => { onClose(); onOpen(one.path) }}>
            <Marked path={one.path} at={one.at} />
          </li>
        ))}
      </ul>
    </Dialog>
  )
}
