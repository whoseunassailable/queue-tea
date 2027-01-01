import { useRef, useState } from 'preact/hooks'

import { noteFileUrl } from '../../../../../shared/note_attachments'
import type { Evidence } from '../../../../../shared/teacide'
import { TEACIDE_LIMITS } from '../../../../../shared/teacide'
import { keyLabel } from '../../../../core/domain/key_label'
import { useOnMac } from '../../../../core/widgets/on_mac'
import { Spinner } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { SHOT_ACCEPT } from '../../domain/screenshots'

type Props = {
  realm: string
  tray: readonly Evidence[]
  picked: ReadonlySet<string>
  busy: string | null
  problem: string | null
  error: string | undefined
  isLocked: boolean
  onPick: (id: string) => void
  onFiles: (files: File[]) => void
  onRemove: (shot: Evidence) => void
  onZoom: (shot: Evidence) => void
}

// The screenshots waiting for an audit: added from files, pasted, or captured
// with ⌥⌘T. Each one is ticked to go into the next audit, labelled E1, E2…
// in the order the brief will give them.
export const EvidenceTray = ({ realm, tray, picked, busy, problem, error, isLocked, onPick, onFiles, onRemove, onZoom }: Props) => {
  const onMac = useOnMac()
  const input = useRef<HTMLInputElement>(null)
  const [isOver, setOver] = useState(false)
  const labels = new Map(tray.filter(shot => picked.has(shot.id)).map((shot, at) => [shot.id, `E${at + 1}`]))

  return (
    <fieldset
      class={isOver ? 'tc-tray over' : 'tc-tray'}
      disabled={isLocked}
      onDragOver={event => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={event => {
        event.preventDefault()
        setOver(false)
        onFiles([...(event.dataTransfer?.files ?? [])])
      }}
    >
      <legend class="tc-label">
        <span>{t.teacide.screens} *</span>
        <span class="tc-label-end">
          <span class="card-note">{t.teacide.screensCount(picked.size, TEACIDE_LIMITS.evidence)}</span>
          <button type="button" class="chip-btn" onClick={() => input.current?.click()}>
            {t.teacide.addFiles}
          </button>
        </span>
      </legend>
      {tray.length === 0 ? (
        <p class="tc-tray-empty">{keyLabel(t.teacide.noScreens, onMac)}</p>
      ) : (
        <ul class="tc-shots">
          {tray.map(shot => (
            <li key={shot.id} class={picked.has(shot.id) ? 'tc-shot on' : 'tc-shot'}>
              <input type="checkbox" checked={picked.has(shot.id)} aria-label={t.teacide.useShot(shot.label)} title={t.teacide.useShot(shot.label)} onChange={() => onPick(shot.id)} />
              <button type="button" class="tc-thumb" aria-label={t.teacide.openShot(shot.label)} onClick={() => onZoom(shot)}>
                <img src={noteFileUrl(realm, shot.path)} alt="" loading="lazy" />
              </button>
              <span class="tc-shot-text">
                <b>{shot.label}</b>
                <span class="card-note">{t.teacide.shotMeta(labels.get(shot.id) ?? '—', shot.source, shot.added)}</span>
              </span>
              <button type="button" class="icon-btn tc-shot-x" aria-label={t.teacide.removeShot(shot.label)} title={t.teacide.removeShot(shot.label)} onClick={() => onRemove(shot)}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {tray.length > 0 && <p class="card-note">{t.teacide.trayHow}</p>}
      {error !== undefined && (
        <p class="field-error" role="alert">
          {error}
        </p>
      )}
      {busy !== null && (
        <p class="card-note" role="status">
          <Spinner /> {t.teacide.adding(busy)}
        </p>
      )}
      {problem !== null && (
        <p class="field-error" role="alert">
          {problem}
        </p>
      )}
      <div class="tc-tray-actions">
        {tray.length > 0 && <span class="card-note">{keyLabel(t.teacide.pasteHint, onMac)}</span>}
        <input
          ref={input}
          type="file"
          class="sr"
          accept={SHOT_ACCEPT}
          multiple
          tabIndex={-1}
          aria-hidden="true"
          onChange={event => {
            const box = event.target as HTMLInputElement
            onFiles([...(box.files ?? [])])
            box.value = ''
          }}
        />
      </div>
    </fieldset>
  )
}
