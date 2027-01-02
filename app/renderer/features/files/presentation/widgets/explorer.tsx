import { useEffect, useRef, useState } from 'preact/hooks'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { Place } from '../../../../../shared/files'
import { ask } from '../../../../core/api/engine_client'
import { Dialog } from '../../../../core/widgets/dialog'
import { Field } from '../../../../core/widgets/field'
import { FoldMark } from '../../../../core/widgets/fold_mark'
import { MenuButton } from '../../../../core/widgets/menu_button'
import { t } from '../../../../l10n/en'
import { parentOf, rowsOf, stepFrom } from '../../domain/explorer'
import { nameError } from '../../domain/file_names'
import { useFolders } from '../state_management/use_place'

type Row = ReturnType<typeof rowsOf>[number]
type Asking = { kind: 'file'; under: string } | { kind: 'folder'; under: string } | { kind: 'rename'; path: string; isFolder: boolean } | { kind: 'trash'; path: string; isFolder: boolean }
type Props = {
  engine: EngineApi
  place: Place
  open: ReadonlySet<string>
  active: string | null
  dirty: ReadonlySet<string>
  onFolder: (path: string, isOpen: boolean) => void
  // isKept: opened to stay, not to look at.
  onFile: (path: string, isKept: boolean) => void
  onRenamed: (before: string, after: string) => void
  onTrashed: (path: string) => void
  onProblem: (message: string) => void
}

const nameOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1)
const INDENT_PX = 14
const MOVES = ['ArrowDown', 'ArrowUp', 'Home', 'End'] as const

// The folder as a tree, one tab stop, moved in with the arrows.
export const Explorer = ({ engine, place, open, active, dirty, onFolder, onFile, onRenamed, onTrashed, onProblem }: Props) => {
  const { folders, isCut, refresh } = useFolders(engine, place, open)
  const [picked, setPicked] = useState<string | null>(active)
  const [asking, setAsking] = useState<Asking | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | undefined>(undefined)
  const [isBusy, setBusy] = useState(false)
  const tree = useRef<HTMLDivElement>(null)
  const isByKey = useRef(false)
  const rows = rowsOf(folders, open)
  const pickedRow = rows.find(row => row.path === picked && (row.kind === 'folder' || row.kind === 'file'))
  useEffect(() => {
    if (active !== null) setPicked(active)
  }, [active])
  useEffect(() => {
    const row = tree.current?.querySelector<HTMLElement>('[tabindex="0"]')
    row?.scrollIntoView?.({ block: 'nearest' })
    if (isByKey.current) row?.focus()
    isByKey.current = false
  }, [picked, rows.length])

  const start = (next: Asking) => {
    setAsking(next)
    setName(next.kind === 'rename' ? nameOf(next.path) : '')
    setError(undefined)
  }
  // Where a new file goes: the picked folder, or the one the picked file is in.
  const here = pickedRow === undefined ? '' : pickedRow.kind === 'folder' ? pickedRow.path : parentOf(pickedRow.path)
  const inside = (folder: string, child: string) => (folder === '' ? child : `${folder}/${child}`)
  const say = async (work: () => ReturnType<EngineApi['showFile']>) => {
    const answer = await ask(engine, work)
    if (!answer.ok) onProblem(answer.message)
  }
  const finish = async () => {
    if (asking === null || isBusy) return
    const wrong = asking.kind === 'trash' ? undefined : nameError(name)
    setError(wrong)
    if (wrong !== undefined) return
    setBusy(true)
    const to = asking.kind === 'file' || asking.kind === 'folder' ? inside(asking.under, name.trim()) : inside(parentOf(asking.path), name.trim())
    const answer = await ask<unknown>(engine, () =>
      asking.kind === 'trash' ? engine.trashFile(place, asking.path) : asking.kind === 'rename' ? engine.moveFile(place, asking.path, to) : engine.makeFile(place, to, asking.kind),
    )
    setBusy(false)
    if (!answer.ok) return setError(answer.message)
    setAsking(null)
    refresh()
    if (asking.kind === 'trash') onTrashed(asking.path)
    else if (asking.kind === 'rename') onRenamed(asking.path, to)
    else if (asking.kind === 'folder') onFolder(to, true)
    else onFile(to, true)
    if (asking.kind !== 'trash') setPicked(to)
  }

  const press = (row: Extract<Row, { name: string }>, isKept: boolean) => {
    setPicked(row.path)
    if (row.kind === 'folder') onFolder(row.path, !row.isOpen)
    else onFile(row.path, isKept)
  }
  const keyed = (event: KeyboardEvent, row: Extract<Row, { name: string }>) => {
    const move = MOVES.find(key => key === event.key)
    let to: string | null = null
    if (move !== undefined) to = stepFrom(rows, row.path, move)
    else if (event.key === 'ArrowRight' && row.kind === 'folder') {
      if (row.isOpen) to = stepFrom(rows, row.path, 'ArrowDown')
      else onFolder(row.path, true)
    } else if (event.key === 'ArrowLeft') {
      if (row.kind === 'folder' && row.isOpen) onFolder(row.path, false)
      else to = parentOf(row.path) || null
    } else if (event.key === 'F2') start({ kind: 'rename', path: row.path, isFolder: row.kind === 'folder' })
    else if (event.key === 'Delete') start({ kind: 'trash', path: row.path, isFolder: row.kind === 'folder' })
    else return
    event.preventDefault()
    if (to !== null) {
      isByKey.current = true
      setPicked(to)
    }
  }
  const stop = pickedRow?.path ?? rows.find(row => row.kind === 'folder' || row.kind === 'file')?.path

  return (
    <div class="fl-explorer">
      <div class="fl-tools">
        <button type="button" class="chip-btn" onClick={() => start({ kind: 'file', under: here })}>{t.code.newFile}</button>
        <button type="button" class="chip-btn" onClick={() => start({ kind: 'folder', under: here })}>{t.code.newFolder}</button>
        <MenuButton
          label="⋯"
          ariaLabel={t.code.moreFor(pickedRow === undefined ? t.code.files : nameOf(pickedRow.path))}
          choices={[
            { key: 'refresh', label: t.code.refresh, onPick: refresh },
            { key: 'show', label: t.code.showOutside, onPick: () => void say(() => engine.showFile(place, pickedRow?.path ?? '', 'reveal')) },
            ...(pickedRow === undefined
              ? []
              : [
                  ...(pickedRow.kind === 'file' ? [{ key: 'open', label: t.code.openOutside, onPick: () => void say(() => engine.showFile(place, pickedRow.path, 'open')) }] : []),
                  { key: 'rename', label: t.code.rename, keys: 'F2', isAfterBreak: true, onPick: () => start({ kind: 'rename', path: pickedRow.path, isFolder: pickedRow.kind === 'folder' }) },
                  { key: 'trash', label: t.code.trash, keys: 'Del', onPick: () => start({ kind: 'trash', path: pickedRow.path, isFolder: pickedRow.kind === 'folder' }) },
                ]),
          ]}
        />
      </div>
      <div class="fl-tree" data-scroll="files" role="tree" aria-label={t.code.files} ref={tree}>
        {rows.map(row => {
          const style = { paddingLeft: `${8 + row.depth * INDENT_PX}px` }
          if (row.kind !== 'folder' && row.kind !== 'file') {
            return (
              <p key={`${row.path}:${row.kind}`} class="fl-row note" role={row.kind === 'failed' ? 'alert' : undefined} style={style}>
                {row.kind === 'failed' ? row.message : row.kind === 'loading' ? t.code.reading : t.code.emptyFolder}
              </p>
            )
          }

          return (
            <div
              key={row.path}
              role="treeitem"
              aria-level={row.depth + 1}
              aria-expanded={row.kind === 'folder' ? row.isOpen : undefined}
              aria-selected={row.path === picked}
              tabIndex={row.path === stop ? 0 : -1}
              class={['fl-row', row.kind, row.path === picked ? 'on' : '', row.isIgnored ? 'ignored' : ''].join(' ')}
              style={style}
              title={row.path}
              onClick={() => press(row, false)}
              onDblClick={() => row.kind === 'file' && onFile(row.path, true)}
              onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  press(row, event.key === 'Enter')
                } else keyed(event, row)
              }}
            >
              <span class="fl-mark" aria-hidden="true">{row.kind === 'folder' && <FoldMark isOpen={row.isOpen} />}</span>
              <span class="fl-name">{row.name}</span>
              {dirty.has(row.path) && <span class="fl-unsaved" title={t.code.unsaved}>●</span>}
            </div>
          )
        })}
        {isCut && <p class="fl-row note">{t.code.folderCut}</p>}
      </div>
      {asking !== null && (
        <Dialog
          title={asking.kind === 'file' ? t.code.newFile : asking.kind === 'folder' ? t.code.newFolder : asking.kind === 'rename' ? t.code.renameTitle(nameOf(asking.path)) : t.code.trashTitle(nameOf(asking.path))}
          onCancel={() => setAsking(null)}
          onSubmit={() => void finish()}
        >
          {asking.kind === 'trash' ? (
            <>
              <p>{asking.isFolder ? t.code.trashFolderLine : t.code.trashLine}</p>
              {error !== undefined && <p class="field-error" role="alert">{error}</p>}
            </>
          ) : (
            <Field label={asking.kind === 'rename' || asking.under === '' ? t.code.name : t.code.nameIn(asking.under)} value={name} error={error} isRequired onInput={value => { setName(value); setError(undefined) }} onBlur={() => name !== '' && setError(nameError(name))} />
          )}
          <div class="sheet-actions">
            <button type="button" class="btn" onClick={() => setAsking(null)}>{t.actions.cancel}</button>
            <button type="submit" class="btn primary" disabled={isBusy}>{asking.kind === 'trash' ? t.code.trash : asking.kind === 'rename' ? t.code.rename : t.code.make}</button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
