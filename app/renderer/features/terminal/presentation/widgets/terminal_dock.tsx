import { useEffect, useRef, useState } from 'preact/hooks'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { TerminalInfo } from '../../../../../shared/terminal'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { Dialog } from '../../../../core/widgets/dialog'
import { MenuButton } from '../../../../core/widgets/menu_button'
import type { MenuItem } from '../../../../core/widgets/menu_button'
import { Loading, Notice } from '../../../../core/widgets/states'
import { FoldMark } from '../../../../core/widgets/fold_mark'
import { useTabFocus } from '../../../../core/widgets/tab_focus'
import { t } from '../../../../l10n/en'
import { DOCK, dockHeight, mostOf, tabNames, tabsOf } from '../../domain/dock'
import { ONE, shownIn } from '../../domain/split'
import type { Terminals } from '../state_management/use_terminals'
import { TerminalView } from './terminal_view'
import '../terminal.css'

export type DockQuest = { id: string; title: string; hasFolder: boolean }
type Props = {
  engine: EngineApi
  realm: { key: string; name: string }
  quests: readonly DockQuest[]
  terminals: Terminals
  // The quest whose files are in view: a first terminal opens beside them.
  inView?: string | null
  // A terminal drawn elsewhere on the page: it can only be in one place.
  elsewhere?: string | null
  isOpen: boolean
  // No room for two side by side: only the one in focus is drawn.
  isNarrow?: boolean
  height: number
  onOpen: (isOpen: boolean) => void
  onHeight: (height: number) => void
}

const Grip = ({ height: picked, isNarrow, onHeight }: Pick<Props, 'height' | 'onHeight'> & { isNarrow: boolean }) => {
  const from = useRef<{ y: number; height: number } | null>(null)
  const [dragged, setDragged] = useState<number | null>(null)
  const room = window.innerHeight
  // What was picked in a larger window may be more than this one gives.
  const height = dockHeight(picked, room, isNarrow)

  return (
    <div
      class={dragged === null ? 'dock-grip' : 'dock-grip on'}
      role="separator"
      aria-orientation="horizontal"
      aria-label={t.dock.resize}
      aria-valuemin={DOCK.least}
      aria-valuemax={mostOf(room, isNarrow)}
      aria-valuenow={height}
      tabIndex={0}
      onPointerDown={event => {
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        // As tall as it is now: a small window may have made it less than was picked.
        from.current = { y: event.clientY, height: event.currentTarget.parentElement?.offsetHeight || height }
      }}
      onPointerMove={event => {
        if (from.current === null) return
        const next = dockHeight(from.current.height + from.current.y - event.clientY, room, isNarrow)
        setDragged(next)
        // The dock follows the pointer; the height is saved once it's let go.
        event.currentTarget.parentElement?.style.setProperty('--dock-height', `${next}px`)
      }}
      // Also when the system takes the pointer away, or it would go on moving.
      onLostPointerCapture={() => {
        from.current = null
        if (dragged !== null) onHeight(dragged)
        setDragged(null)
      }}
      onKeyDown={event => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
        event.preventDefault()
        onHeight(dockHeight(height + (event.key === 'ArrowUp' ? DOCK.stepPx : -DOCK.stepPx), room, isNarrow))
      }}
    />
  )
}

// The realm's terminals along the bottom of its workspace.
export const TerminalDock = ({ engine, realm, quests, terminals, inView = null, elsewhere = null, isOpen, isNarrow = false, height, onOpen, onHeight }: Props) => {
  const shells = useEngineRead(engine, () => engine.readShells(), [])
  const [closing, setClosing] = useState<{ terminal: TerminalInfo; running: string[] } | null>(null)
  const [isStarting, setStarting] = useState(false)
  // Which terminal is to be given the keyboard, until it has it.
  const [focus, setFocus] = useState<{ id: string | null; key: number } | null>(null)
  const all = terminals.load.status === 'ready' ? terminals.load.data : []
  const tabs = tabsOf(all, realm.key)
  const split = shownIn(terminals.splits[realm.key] ?? ONE, tabs.map(tab => tab.id))
  const front = tabs.find(tab => tab.id === split[split.focus]) ?? null
  const panes = isNarrow ? [front] : [split.left, split.right].map(id => tabs.find(tab => tab.id === id) ?? null)
  const drawn = panes.filter(pane => pane !== null)
  // Null means whichever is in front by the time it is drawn.
  const giveFocus = (id: string | null) => setFocus(was => ({ id, key: (was?.key ?? 0) + 1 }))
  // One that is drawn elsewhere isn't given it later, when it comes back.
  const isElsewhere = focus !== null && elsewhere !== null && (focus.id ?? front?.id) === elsewhere
  useEffect(() => {
    if (isElsewhere) setFocus(null)
  }, [isElsewhere])
  const names = tabNames(tabs, id => quests.find(quest => quest.id === id)?.title ?? null)
  const tabList = useRef<HTMLDivElement>(null)
  useTabFocus(tabList, tabs.length)

  const start = async (shell: string | null, questId: string | null, isBeside = false) => {
    if (isStarting) return
    setStarting(true)
    onOpen(true)
    await terminals.open(realm.key, { shell, questId }, isBeside)
    setStarting(false)
    giveFocus(null)
  }
  const close = async (terminal: TerminalInfo, isSure: boolean) => {
    const running = await terminals.close(terminal.id, isSure)
    setClosing(running === null ? null : { terminal, running })
  }
  const folder = quests.find(quest => quest.id === inView && quest.hasFolder)?.id ?? null
  // Opening the dock on a realm with no terminal opens its first one.
  const toggle = () => {
    onOpen(!isOpen)
    if (!isOpen && tabs.length === 0 && terminals.load.status === 'ready') void start(null, folder)
    if (!isOpen) giveFocus(null)
  }
  const shown = front?.id
  useEffect(() => {
    tabList.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [shown])

  const step = (event: KeyboardEvent, at: number) => {
    const to = event.key === 'ArrowRight' ? at + 1 : event.key === 'ArrowLeft' ? at - 1 : null
    const next = to === null ? undefined : tabs[(to + tabs.length) % tabs.length]
    if (next === undefined) return
    event.preventDefault()
    terminals.pick(realm.key, next.id)
    tabList.current?.querySelector<HTMLElement>(`[data-terminal="${next.id}"]`)?.focus()
  }

  const kinds = shells.load.status === 'ready' ? shells.load.data : []
  const choices: MenuItem[] = [
    ...kinds.map(shell => ({ key: shell.id, label: t.dock.newIn(shell.name), onPick: () => void start(shell.id, null) })),
    ...quests.filter(quest => quest.hasFolder).map((quest, i) => ({ key: quest.id, label: t.dock.inQuest(quest.title), isAfterBreak: i === 0, onPick: () => void start(null, quest.id) })),
  ]

  return (
    <section class={isOpen ? 'dock panel open' : 'dock panel'} aria-label={t.dock.title} style={{ '--dock-height': `${height}px`, '--dock-most': `${(isNarrow ? DOCK.mostPartNarrow : DOCK.mostPart) * 100}vh` }}>
      {isOpen && <Grip height={height} isNarrow={isNarrow} onHeight={onHeight} />}
      <div class="dock-bar">
        <button type="button" class="dock-toggle" aria-expanded={isOpen} onClick={toggle}>
          <FoldMark isOpen={isOpen} /> {t.dock.title}
          {!isOpen && tabs.length > 0 && <span class="count">{tabs.length}</span>}
        </button>
        {isOpen && (
          <div class="dock-tabs" role="tablist" aria-label={t.dock.tabs} ref={tabList}>
            {tabs.map((tab, i) => (
              <span key={tab.id} class={tab === front ? 'dock-tab on' : drawn.includes(tab) ? 'dock-tab seen' : 'dock-tab'} role="presentation">
                <button type="button" role="tab" data-terminal={tab.id} aria-selected={tab === front} tabIndex={tab === front ? 0 : -1} title={tab.folder} onKeyDown={event => step(event, i)} onClick={() => { terminals.pick(realm.key, tab.id); giveFocus(tab.id) }}>
                  <span class={`dock-dot ${tab.kind} ${tab.hasLeft === true ? 'ended' : tab.state}`} aria-hidden="true" />
                  {names.get(tab.id)}
                  {(tab.state === 'ended' || tab.hasLeft === true) && <span class="dock-ended"> {t.dock.ended(tab.exitCode)}</span>}
                </button>
                <button type="button" class="dock-close" aria-label={t.dock.close(names.get(tab.id) ?? tab.name)} onClick={() => void close(tab, false)}>
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        <span class="dock-tools">
          {isOpen && !isNarrow && drawn.length === 1 && <button type="button" class="chip-btn" title={t.dock.splitHint} disabled={isStarting} onClick={() => void start(null, front?.questId ?? null, true)}>{t.dock.split}</button>}
          {isOpen && drawn.length === 2 && <button type="button" class="chip-btn" title={t.dock.joinHint} onClick={() => terminals.join(realm.key)}>{t.dock.join}</button>}
          {isOpen && choices.length > 0 && <MenuButton label="+" ariaLabel={t.dock.add} choices={choices} isDisabled={isStarting} />}
        </span>
      </div>
      {isOpen && (
        <div class="dock-body">
          {terminals.load.status === 'loading' && <Loading line={t.dock.loading} />}
          {terminals.load.status === 'failed' && <Notice line={terminals.load.message} onRetry={terminals.retry} />}
          {drawn.map(pane => (
            <div key={pane.id} class={drawn.length === 2 && pane === front ? 'dock-pane on' : 'dock-pane'} role="tabpanel" aria-label={names.get(pane.id)} onFocusCapture={() => pane !== front && terminals.pick(realm.key, pane.id)} onPointerDown={() => pane !== front && terminals.pick(realm.key, pane.id)}>
              {pane.id === elsewhere ? <p class="dock-empty">{t.realm.shownAbove}</p> : <TerminalView terminal={pane} screens={terminals.screens} focusKey={focus !== null && pane.id === (focus.id ?? front?.id) ? focus.key : 0} onFocused={() => setFocus(null)} />}
            </div>
          ))}
          {terminals.load.status === 'ready' && front === null && (
            <div class="dock-empty">
              <p>{isStarting ? t.dock.starting : t.dock.empty(realm.name)}</p>
              {!isStarting && (
                <button type="button" class="btn primary" onClick={() => void start(null, folder)}>
                  {t.dock.openFirst}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {closing !== null && (
        <Dialog title={t.dock.busyTitle} onCancel={() => setClosing(null)} onSubmit={() => void close(closing.terminal, true)}>
          <p>{t.dock.busyLine(closing.running.join(', '))}</p>
          <div class="sheet-actions">
            <button type="button" class="btn" onClick={() => setClosing(null)}>
              {t.dock.keep}
            </button>
            <button type="submit" class="btn primary">
              {t.dock.closeAnyway}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  )
}
