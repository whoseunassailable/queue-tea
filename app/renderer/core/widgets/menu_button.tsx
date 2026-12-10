import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Fragment } from 'preact'
import type { Ref } from 'preact'

import { MENU_EDGE_PX, MENU_GAP_PX } from '../constants/constants'
import { useDismiss } from './dismiss'
import { scrollsPage } from './scroll_keys'

export type MenuChoice = { key: string; label: string; isDisabled?: boolean; onPick: () => void }

// keys: the shortcut that does the same, shown at the item's end. isAfterBreak:
// a line above it, setting it apart from the items before.
export type MenuItem = MenuChoice & { keys?: string; isAfterBreak?: boolean }

// look: a chip-sized button in a card's tools, or a full button among a
// card's closing actions, which says it opens a menu with a caret.
type Props = { label: string; ariaLabel?: string; choices: readonly MenuItem[]; isDisabled?: boolean; look?: 'chip' | 'button'; buttonRef?: Ref<HTMLButtonElement> }

// The menu sits in the window's top layer, so no card, pane or scroll box
// clips it, and places itself from where its button is measured to be.
type Box = { left: number; top: number; right: number; bottom: number }
type Size = { width: number; height: number }

// Where the menu goes: under the button, its right edge on the button's
// (its left edge on the button's when that would cross the window's left),
// or over the button when there's no room below; and always whole inside
// the window, at least MENU_EDGE_PX from its edges, wherever the button is.
export const placeMenu = (button: Box, menu: Size, view: Size): { left: number; top: number } => {
  const fitsAcross = (left: number) => left >= MENU_EDGE_PX && left + menu.width <= view.width - MENU_EDGE_PX
  const fitsDown = (top: number) => top >= MENU_EDGE_PX && top + menu.height <= view.height - MENU_EDGE_PX
  const clamp = (at: number, length: number, room: number) => Math.max(MENU_EDGE_PX, Math.min(at, room - MENU_EDGE_PX - length))
  const hung = button.right - menu.width
  const left = fitsAcross(hung) || !fitsAcross(button.left) ? hung : button.left
  const below = button.bottom + MENU_GAP_PX
  const above = button.top - MENU_GAP_PX - menu.height
  // With room on neither side, the side with more room, moved in to fit.
  const top = fitsDown(below) ? below : fitsDown(above) ? above : view.height - button.bottom >= button.top ? below : above

  return { left: Math.round(clamp(left, menu.width, view.width)), top: Math.round(clamp(top, menu.height, view.height)) }
}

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
  const [isOpen, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  const menu = useRef<HTMLSpanElement>(null)
  const buttonOf = () => box.current?.querySelector<HTMLButtonElement>('.menu-btn')
  const itemsOf = () => [...(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])]
  useEffect(() => {
    if (isOpen) itemsOf()[0]?.focus()
  }, [isOpen])
  useDismiss(isOpen, box, () => setOpen(false), () => buttonOf()?.focus())
  // Placed before it's painted, and again whenever the window or anything
  // around the button scrolls or resizes, so it never opens off the screen.
  useLayoutEffect(() => {
    if (!isOpen || !canLift) return undefined
    const place = () => {
      const button = buttonOf()
      const list = menu.current
      if (button == null || list === null) return
      const at = placeMenu(button.getBoundingClientRect(), list.getBoundingClientRect(), { width: window.innerWidth, height: window.innerHeight })
      list.style.left = `${at.left}px`
      list.style.top = `${at.top}px`
    }
    place()
    document.addEventListener('scroll', place, { capture: true, passive: true })
    window.addEventListener('resize', place)

    return () => {
      document.removeEventListener('scroll', place, { capture: true })
      window.removeEventListener('resize', place)
    }
  }, [isOpen])

  return (
    <span class="prio" ref={box}>
      <button type="button" class={look === 'chip' ? 'chip-btn menu-btn' : 'btn menu-btn'} ref={buttonRef} aria-label={ariaLabel} aria-haspopup="menu" aria-expanded={isOpen ? 'true' : 'false'} disabled={isDisabled} onClick={() => setOpen(!isOpen)}>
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
          ref={element => {
            menu.current = element
            lift(element)
          }}
          onKeyDown={event => {
            // Keys pressed in the menu are the menu's: none reaches the
            // page's own (an arrow picking another row, b, Esc closing the
            // details), and none that scrolls (PageUp, PageDown) scrolls
            // the page behind. Escape and Tab close it and give focus back.
            event.stopPropagation()
            if (event.key === 'Escape' || event.key === 'Tab') {
              event.preventDefault()
              setOpen(false)
              buttonOf()?.focus()

              return
            }
            if (scrollsPage(event)) {
              event.preventDefault()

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
