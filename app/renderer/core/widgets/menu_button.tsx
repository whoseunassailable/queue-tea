import { useEffect, useRef, useState } from 'preact/hooks'
import { Fragment } from 'preact'
import type { Ref } from 'preact'

export type MenuChoice = { key: string; label: string; isDisabled?: boolean; onPick: () => void }

// keys: the shortcut that does the same, shown at the item's end. isAfterBreak:
// a line above it, setting it apart from the items before.
export type MenuItem = MenuChoice & { keys?: string; isAfterBreak?: boolean }

// look: a chip-sized button in a card's tools, or a full button among a
// card's closing actions, which says it opens a menu with a caret.
type Props = { label: string; ariaLabel?: string; choices: readonly MenuItem[]; isDisabled?: boolean; look?: 'chip' | 'button'; buttonRef?: Ref<HTMLButtonElement> }

// The menu sits in the window's top layer, so no card, pane or scroll box
// clips it, anchored under the button's right edge (over it when there's no
// room below; the sheet has the rule). Each menu gets its own anchor name.
let anchors = 0

// Where the browser can lift it (jsdom can't), the menu is a popover, shown as
// it's drawn; elsewhere it's drawn in place.
const canLift = typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function'
const lift = (menu: HTMLElement | null) => {
  if (canLift && menu !== null && !menu.matches(':popover-open')) menu.showPopover()
}

// The keys that move between a menu's items, and where each one goes.
const STEPS: Record<string, (at: number, count: number) => number> = {
  ArrowDown: (at, count) => (at + 1) % count,
  ArrowUp: (at, count) => (at < 0 ? count - 1 : (at - 1 + count) % count),
  Home: () => 0,
  End: (_at, count) => count - 1,
}

// A button that opens a short list of actions under it, in the look of the
// priority menu. Opening it focuses its first item, and the arrows, Home and
// End move between them; Enter or Space picks one. A press outside or Escape
// closes it; a pick, or Escape from inside it, puts focus back on the button.
export const MenuButton = ({ label, ariaLabel, choices, isDisabled = false, look = 'chip', buttonRef }: Props) => {
  const [anchor] = useState(() => `--menu-${(anchors += 1)}`)
  const [isOpen, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  const menu = useRef<HTMLSpanElement>(null)
  const buttonOf = () => box.current?.querySelector<HTMLButtonElement>('.menu-btn')
  const itemsOf = () => [...(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])]
  useEffect(() => {
    if (isOpen) itemsOf()[0]?.focus()
  }, [isOpen])
  useEffect(() => {
    if (!isOpen) return undefined
    const away = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    const heard = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      const wasInside = box.current?.contains(document.activeElement) === true
      setOpen(false)
      if (wasInside) buttonOf()?.focus()
    }
    window.addEventListener('mousedown', away)
    window.addEventListener('keydown', heard)

    return () => {
      window.removeEventListener('mousedown', away)
      window.removeEventListener('keydown', heard)
    }
  }, [isOpen])

  return (
    <span class="prio" ref={box}>
      <button type="button" class={look === 'chip' ? 'chip-btn menu-btn' : 'btn menu-btn'} style={{ anchorName: anchor }} ref={buttonRef} aria-label={ariaLabel} aria-haspopup="menu" aria-expanded={isOpen ? 'true' : 'false'} disabled={isDisabled} onClick={() => setOpen(!isOpen)}>
        {label}
        {look === 'button' && (
          <span class="menu-caret" aria-hidden="true">
            ▾
          </span>
        )}
      </button>
      {isOpen && (
        <span
          class="prio-menu menu-list"
          role="menu"
          popover={canLift ? 'manual' : undefined}
          style={{ positionAnchor: anchor }}
          ref={element => {
            menu.current = element
            lift(element)
          }}
          onKeyDown={event => {
            // Keys pressed in the menu are the menu's: none reaches the
            // page's own (an arrow picking another row, b, Esc closing the
            // details). Escape and Tab close it and give focus back.
            event.stopPropagation()
            if (event.key === 'Escape' || event.key === 'Tab') {
              event.preventDefault()
              setOpen(false)
              buttonOf()?.focus()

              return
            }
            const step = STEPS[event.key]
            const items = itemsOf()
            if (step === undefined || items.length === 0) return
            event.preventDefault()
            items[step(items.indexOf(document.activeElement as HTMLButtonElement), items.length)]?.focus()
          }}
        >
          {choices.map(choice => (
            <Fragment key={choice.key}>
              {choice.isAfterBreak === true && <span class="menu-sep" role="separator" />}
              <button
                type="button"
                role="menuitem"
                class="prio-item"
                aria-keyshortcuts={choice.keys}
                disabled={choice.isDisabled}
                onClick={() => {
                  setOpen(false)
                  buttonOf()?.focus()
                  choice.onPick()
                }}
              >
                {choice.label}
                {choice.keys !== undefined && <kbd aria-hidden="true">{choice.keys}</kbd>}
              </button>
            </Fragment>
          ))}
        </span>
      )}
    </span>
  )
}
