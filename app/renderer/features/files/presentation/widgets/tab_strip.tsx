import { useEffect, useRef } from 'preact/hooks'

import { useTabFocus } from '../../../../core/widgets/tab_focus'
import type { Pane } from '../../domain/editor_tabs'
import { t } from '../../../../l10n/en'

type Props = {
  pane: Pane
  dirty: ReadonlySet<string>
  canSplit: boolean
  onPick: (path: string) => void
  onKeep: (path: string) => void
  onClose: (path: string) => void
  onSplit: () => void
}

const nameOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1)
// Two open files of one name are told apart by their folder.
const labelOf = (path: string, tabs: Pane['tabs']): string => {
  const isShared = tabs.some(tab => tab.path !== path && nameOf(tab.path) === nameOf(path))
  const parts = path.split('/')

  return isShared && parts.length > 1 ? `${nameOf(path)} · ${parts.at(-2)}` : nameOf(path)
}

// A pane's open files. One in italics was only looked at, and the next file
// takes its place.
export const TabStrip = ({ pane, dirty, canSplit, onPick, onKeep, onClose, onSplit }: Props) => {
  const list = useRef<HTMLDivElement>(null)
  useTabFocus(list, pane.tabs.length)
  // Many tabs scroll sideways; the one in front stays in view.
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.closest('.fl-tab')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [pane.active, pane.tabs.length])

  return (
    <div class="fl-strip">
      <div class="fl-tabs" ref={list} role="tablist" aria-label={t.code.openFiles}>
        {pane.tabs.map((tab, i) => (
          <span key={tab.path} class={tab.path === pane.active ? 'fl-tab on' : 'fl-tab'} role="presentation">
            <button
              type="button"
              role="tab"
              aria-selected={tab.path === pane.active}
              tabIndex={tab.path === pane.active ? 0 : -1}
              title={tab.path}
              class={tab.isPreview ? 'preview' : undefined}
              onClick={() => onPick(tab.path)}
              onDblClick={() => onKeep(tab.path)}
              onAuxClick={event => event.button === 1 && onClose(tab.path)}
              onKeyDown={event => {
                const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
                const next = pane.tabs[(i + step + pane.tabs.length) % pane.tabs.length]
                if (event.key === 'Delete') onClose(tab.path)
                if (step === 0 || next === undefined) return
                event.preventDefault()
                onPick(next.path)
                const strip = event.currentTarget.closest('[role="tablist"]')
                requestAnimationFrame(() => strip?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus())
              }}
            >
              {labelOf(tab.path, pane.tabs)}
            </button>
            <button type="button" class="fl-close" aria-label={dirty.has(tab.path) ? t.code.closeUnsaved(nameOf(tab.path)) : t.code.close(nameOf(tab.path))} onClick={() => onClose(tab.path)}>
              {dirty.has(tab.path) ? '●' : '×'}
            </button>
          </span>
        ))}
      </div>
      {canSplit && <button type="button" class="fl-split" aria-label={t.code.split} title={t.code.split} onClick={onSplit}><span aria-hidden="true" /></button>}
    </div>
  )
}
