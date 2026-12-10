import type { ComponentChildren, RefObject } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'

import { t } from '../../l10n/en'
import { DETAIL_FLOATS_BELOW, DETAIL_IS_PAGE_BELOW } from '../constants/constants'
import { isOnPageLanding, landOnPage } from './modal_focus'
import { useWindowWidth } from './window_width'
import './list_detail.css'

// One list-and-details layout for every page that shows a list with the
// picked item's details beside it (Home, Quests and Plan). Wide, the details sit
// beside the list and stay pinned under the top while the list scrolls, with
// their own scroll when they're taller than the window. Narrower, they float
// over the list with a close button; narrowest, they're a page of their own
// with a way back.
export type ListDetailMode = 'side' | 'floating' | 'paged'

export const listDetailModeOf = (width: number): ListDetailMode => (width < DETAIL_IS_PAGE_BELOW ? 'paged' : width < DETAIL_FLOATS_BELOW ? 'floating' : 'side')

export type ListDetailLayout = {
  mode: ListDetailMode
  isFloating: boolean
  isPaged: boolean
  // Opened over the list, or as its own page. Beside the list it's always shown.
  isOpen: boolean
  isDetailShown: boolean
  // Opened from the keyboard (true), focus goes into the details. Left out, a
  // press on the list says which it was: a click with no pointer, from Enter
  // or Space on a row, is the keyboard's.
  open: (isByKeys?: boolean) => void
  close: () => void
  list: RefObject<HTMLDivElement>
  // Set by close, so the list takes focus back once it's drawn again.
  isClosedByUser: RefObject<boolean>
  // Whether the press on the list now under way came from the keyboard.
  isPressByKeys: RefObject<boolean>
  // Counts the keyboard's opens, so focus moves into the details on each one,
  // even beside the list, where they're shown all along.
  keyOpens: number
  // The modal sheet that focus last went to from inside the details (the
  // taste sheet, Seal…), while it's up. It keeps the details open across
  // the crossing below.
  heldBy: RefObject<Element | null>
}

// A modal sheet opened from the details is still up: focus went to it from
// them, and it hasn't closed since.
const isHeld = (heldBy: RefObject<Element | null>) => heldBy.current?.isConnected === true

export const useListDetail = (isInitiallyOpen = false): ListDetailLayout => {
  const mode = listDetailModeOf(useWindowWidth())
  const isFloating = mode !== 'side'
  const [isOpen, setOpen] = useState(isInitiallyOpen)
  const list = useRef<HTMLDivElement>(null)
  const isClosedByUser = useRef(false)
  const isPressByKeys = useRef(false)
  const [keyOpens, setKeyOpens] = useState(0)
  const heldBy = useRef<Element | null>(null)
  // Crossing between beside and over the list starts with the details shut,
  // so a pane never springs open over the list on a resize. While a sheet
  // opened from them is up they stay open, in the new mode: shut, they'd take
  // the sheet with them (the taste sheet is theirs) or the control it goes
  // back to (Seal…), and focus would fall to the page.
  // The crossing's own draw already shows them shut (or kept), so they never
  // flash open over the list for a frame before the effect catches up.
  const wasFloating = useRef(isFloating)
  const isCrossing = wasFloating.current !== isFloating
  useEffect(() => {
    if (wasFloating.current !== isFloating) setOpen(isHeld(heldBy))
    wasFloating.current = isFloating
  }, [isFloating])
  const isShownOpen = isCrossing ? isHeld(heldBy) : isOpen

  return {
    mode,
    isFloating,
    isPaged: mode === 'paged',
    isOpen: isShownOpen,
    isDetailShown: !isFloating || isShownOpen,
    open: (isByKeys = isPressByKeys.current) => {
      setOpen(true)
      if (isByKeys) setKeyOpens(n => n + 1)
    },
    close: () => {
      isClosedByUser.current = true
      setOpen(false)
    },
    list,
    isClosedByUser,
    isPressByKeys,
    keyOpens,
    heldBy,
  }
}

type Props = {
  layout: ListDetailLayout
  // The page's own class, which its own styles hang from ("home", "quests").
  page: string
  listClass?: string
  detailClass?: string
  header?: ComponentChildren
  list: ComponentChildren
  // Null when there's nothing to show, as on Plan before a quest is opened:
  // the list takes the width and the details stay shut, whatever the window.
  detail: ComponentChildren
  // The way back's text: "‹ " and the page it goes to ("‹ Quests").
  backLabel: string
  closeLabel: string
  // The list's picked item, focused again when the details close.
  pickedSelector?: string
}

// The page the way back goes to, without its "‹", so a screen reader hears
// "Back to Quests" rather than the mark.
const placeOf = (backLabel: string) => backLabel.replace(/^‹\s*/, '')

// The details' title, which takes focus when they open from the keyboard:
// their first heading. Each pane's title has tabIndex -1 of its own; one
// without is given it, so a pane new to the layout takes focus too.
// Focus never scrolls the page, which would hide the tabs under the title
// bar; the details scroll to their top if the title is above what shows.
// Moved there after a click, focus takes no ring: the browser draws one only
// when the focus it moves from had one, and asking for none keeps it so.
const focusTitle = (details: HTMLElement | null, isQuiet = false) => {
  const title = details?.querySelector<HTMLElement>('h1, h2, h3')
  if (details == null || title == null) return
  if (!title.hasAttribute('tabindex')) title.tabIndex = -1
  title.focus({ preventScroll: true, ...(isQuiet ? { focusVisible: false } : {}) })
  if (title.getBoundingClientRect().top < details.getBoundingClientRect().top) details.scrollTop = 0
}

// An item of the list, a row or a card, is marked with data-item, whose value
// names what it shows (a quest), and its title control with data-item-title.
// The same name can stand on another element once the item moves: the quest
// in hand's card on Quests, the card that says it's going back, then its row
// on the board; a card on the Plan board, then the same card in another
// column. Focus follows the name, so a move never drops it to the page.
const ITEM = 'data-item'
const ITEM_TITLE = 'data-item-title'

// The control in the list that had focus, the item it belongs to, its name,
// and whether it showed a ring, which the place focus moves on to shows too,
// or not.
type Followed = { key: string; control: HTMLElement; name: string; isRinged: boolean }

const isRinged = (element: Element) => {
  try {
    return element.matches(':focus-visible')
  } catch {
    // A window that doesn't know the selector (the specs'): no ring, which
    // only changes how focus looks.
    return false
  }
}

// A control's name, near enough to find the same control drawn again: its
// label, or its words.
const nameOf = (element: HTMLElement) => (element.getAttribute('aria-label') ?? (element as HTMLSelectElement).labels?.[0]?.textContent ?? element.textContent ?? '').trim()

const itemOf = (element: Element) => element.closest(`[${ITEM}]`)

const followedOf = (element: Element | null, list: HTMLElement | null): Followed | null => {
  if (!(element instanceof HTMLElement) || list?.contains(element) !== true) return null
  const key = itemOf(element)?.getAttribute(ITEM)

  return key == null ? null : { key, control: element, name: nameOf(element), isRinged: isRinged(element) }
}

// Laid out, not hidden, not behind a sheet and not disabled. A window that
// lays nothing out (the specs') counts everything as shown.
const canTakeFocus = (element: HTMLElement) =>
  element.isConnected && element.closest('[inert]') === null && (element as HTMLButtonElement).disabled !== true && (typeof element.checkVisibility === 'function' ? element.checkVisibility() : true)

// Where focus can go for an item the list now draws, best first: the very
// control, when the draw only moved it (a row ranked down the list); the same
// control drawn again in the item (Move to… on the card in its new column);
// the item's title (its row on the board, once the card with More has gone);
// the item itself.
const landingsFor = (list: HTMLElement | null, followed: Followed): HTMLElement[] => {
  if (list === null) return []
  const { control, key, name } = followed
  const isStill = list.contains(control) && itemOf(control)?.getAttribute(ITEM) === key
  const item = [...list.querySelectorAll<HTMLElement>(`[${ITEM}]`)].find(element => element.getAttribute(ITEM) === key)
  const own = (selector: string) => (item === undefined ? [] : [...item.querySelectorAll<HTMLElement>(selector)].filter(element => itemOf(element) === item))
  const same = own(control.tagName).filter(element => nameOf(element) === name)

  return [...(isStill ? [control] : []), ...same, ...own(`[${ITEM_TITLE}]`), ...(item === undefined ? [] : [item])].filter(canTakeFocus)
}

// Focus on the item, with a ring only if the control it follows had one. A
// title that isn't a control takes focus from code only: the tab stop added
// for it goes again once focus leaves. Says whether it took it.
const focusItem = (target: HTMLElement, hasRing: boolean) => {
  const isAdded = target.tabIndex < 0 && !target.hasAttribute('tabindex')
  if (isAdded) target.tabIndex = -1
  const options = { preventScroll: true, focusVisible: hasRing }
  target.focus(options)
  const isTaken = document.activeElement === target
  if (isAdded && !isTaken) target.removeAttribute('tabindex')
  if (!isTaken) return false
  if (isAdded) target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true })
  // jsdom has no scrollIntoView; the app's Chromium always does.
  target.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })

  return true
}

// Inputs that take no typing: a box, a button, a slider. Esc on one of them,
// as on a select, leaves the details.
const UNTYPED_INPUTS = ['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file', 'image']

const isTextField = (element: HTMLElement) =>
  element.tagName === 'TEXTAREA' || element.isContentEditable || (element.tagName === 'INPUT' && !UNTYPED_INPUTS.includes((element as HTMLInputElement).type))

// What Esc does inside the details. In a text field it ends the typing and
// takes focus to the details' title, so a second Esc leaves them. Anywhere
// else, a select included (a closed one does nothing with Esc), it leaves
// them. On an open menu, or in a sheet over them, Esc is theirs.
export type DetailEscape = 'toTitle' | 'leave' | null

export const escapeInDetails = (event: Pick<KeyboardEvent, 'key' | 'defaultPrevented' | 'target'>, detail: HTMLElement): DetailEscape => {
  const target = event.target as HTMLElement | null
  if (event.key !== 'Escape' || event.defaultPrevented || target === null) return null
  if (target.closest('[role="dialog"]') !== null || detail.querySelector('[aria-expanded="true"]') !== null) return null

  return isTextField(target) ? 'toTitle' : 'leave'
}

export const ListDetail = ({ layout, page, listClass, detailClass, header, list, detail, backLabel, closeLabel, pickedSelector }: Props) => {
  const { mode, isPaged, isFloating } = layout
  const hasDetail = detail !== null && detail !== undefined && detail !== false
  const isOpen = layout.isOpen && hasDetail
  const back = useRef<HTMLButtonElement>(null)
  const details = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLElement>(null)
  const isListShown = !(isPaged && isOpen)
  // Floating, the details are a sheet over the list: what they cover can't
  // take focus or a press, and a press on the list closes them.
  const isFloatShown = isFloating && !isPaged && isOpen
  const focusPicked = () => {
    if (pickedSelector !== undefined) layout.list.current?.querySelector<HTMLElement>(pickedSelector)?.focus()
  }
  // Where focus is as this draw begins, before it takes anything away: in the
  // details, or in the list.
  const active = document.activeElement
  const wasFocusInDetails = active !== null && details.current?.contains(active) === true
  const wasFocusInList = active !== null && layout.list.current?.contains(active) === true
  // The item of the list whose control had focus, followed until it shows
  // again when a draw takes the control away.
  const followed = useRef<Followed | null>(null)
  const nowFollowed = followedOf(active, layout.list.current)
  const isFocusLost = () => document.activeElement === null || document.activeElement === document.body

  // Floating, the details start where the list does, so the page's header
  // and its controls (Plan's views and filters) stay in reach. The sheet
  // rises no higher than the title strip once the header scrolls away; this
  // tells it where the list is now, whenever a scroll, a resize or a header
  // that grows moves it.
  useLayoutEffect(() => {
    const ld = root.current
    if (!isFloatShown || ld === null) return
    const place = () => {
      const top = layout.list.current?.getBoundingClientRect().top
      if (top !== undefined) ld.style.setProperty('--ld-list-top', `${Math.round(top)}px`)
    }
    place()
    document.addEventListener('scroll', place, { capture: true, passive: true })
    window.addEventListener('resize', place)
    // jsdom has no ResizeObserver; the app's Chromium always does.
    const size = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place)
    size?.observe(ld)

    return () => {
      document.removeEventListener('scroll', place, { capture: true })
      window.removeEventListener('resize', place)
      size?.disconnect()
      ld.style.removeProperty('--ld-list-top')
    }
  }, [isFloatShown])

  // As a page of its own the list is gone, so focus goes to the way back,
  // unless a sheet opened from the details is up: focus stays in it.
  useEffect(() => {
    if (isPaged && isOpen && !isHeld(layout.heldBy)) back.current?.focus()
  }, [isPaged, isOpen])
  // Opened from the keyboard beside the list or over it, focus goes to the
  // details' title, so Start and the rest are a Tab or two away rather than
  // after every row still to come.
  useEffect(() => {
    if (layout.keyOpens === 0 || isPaged) return
    focusTitle(details.current)
  }, [layout.keyOpens])
  // Closed with its button or Esc: focus goes back to the picked item.
  useEffect(() => {
    if (isOpen || !layout.isClosedByUser.current) return
    layout.isClosedByUser.current = false
    focusPicked()
  }, [isOpen])
  // A resize that shuts the details, or takes away the control in them that
  // had focus (✕, the way back), leaves focus where a close would: on the
  // picked item, or on the details' title while they still show.
  useEffect(() => {
    if (!wasFocusInDetails || !isFocusLost() || isHeld(layout.heldBy)) return
    if (layout.isDetailShown) focusTitle(details.current)
    else focusPicked()
  }, [layout.isDetailShown, mode])
  // Opened over the list by a click, the list turns inert under them and the
  // row loses focus, so it goes to the details' title, with no ring and no
  // scroll; the next Tab is in the details, not back at the top of the window.
  useEffect(() => {
    if (!isFloatShown || isHeld(layout.heldBy)) return
    const now = document.activeElement
    const isInList = now !== null && layout.list.current?.contains(now) === true
    if ((wasFocusInList && isFocusLost()) || isInList) focusTitle(details.current, true)
  }, [isFloatShown])
  // Any other draw that takes away the control in the details that had focus,
  // as Back to the board does to More when the quest in hand goes back, puts
  // focus on the details' title, so it never drops to the page. It runs after
  // every draw, last, so the cases above have had their say.
  useEffect(() => {
    if (!wasFocusInDetails || !isFocusLost() || !layout.isDetailShown || isHeld(layout.heldBy)) return
    focusTitle(details.current)
  })
  // A draw that takes away the control in the list that had focus, as going
  // back does to the quest in hand's card on Quests, or a move does to a card
  // on the Plan board, gives focus to the same item wherever the list now
  // draws it: its row on the board, its card in the new column. While the
  // item isn't drawn yet (the quest is on its way back), focus waits on the
  // page's heading, where a dialog that has just closed may already have put
  // it, and moves on to the item once it shows, unless it has gone somewhere
  // else meanwhile. Last, so the cases above have had their say.
  useEffect(() => {
    const isWaiting = isFocusLost() || isOnPageLanding()
    if (nowFollowed !== null && isWaiting) followed.current = nowFollowed
    const was = followed.current
    if (was === null) return
    if (!isWaiting) {
      followed.current = null

      return
    }
    if (landingsFor(layout.list.current, was).some(target => focusItem(target, was.isRinged))) followed.current = null
    else if (isFocusLost()) landOnPage()
  })
  // A press anywhere says where focus goes next, so nothing followed takes it.
  useEffect(() => {
    const forget = () => {
      followed.current = null
    }
    document.addEventListener('pointerdown', forget, true)

    return () => document.removeEventListener('pointerdown', forget, true)
  }, [])

  return (
    <main
      ref={root}
      class={['ld', page, mode === 'side' ? '' : 'floating', isPaged ? 'paged' : ''].filter(name => name !== '').join(' ')}
      onClick={event => {
        // A press on the list behind the sheet lands here, as the list is inert.
        if (isFloatShown && event.target === event.currentTarget) layout.close()
      }}
    >
      {header}
      {isListShown && (
        <div
          class={listClass === undefined ? 'ld-list' : `ld-list ${listClass}`}
          ref={layout.list}
          inert={isFloatShown}
          onClickCapture={event => {
            layout.isPressByKeys.current = event.detail === 0
          }}
          onClick={() => {
            layout.isPressByKeys.current = false
          }}
        >
          {list}
        </div>
      )}
      {layout.isDetailShown && hasDetail && (
        <div
          class={detailClass === undefined ? 'ld-detail' : `ld-detail ${detailClass}`}
          ref={details}
          onFocusOut={event => {
            // Focus going from the details into a modal sheet: it's theirs.
            layout.heldBy.current = (event.relatedTarget as Element | null)?.closest('[aria-modal="true"]') ?? null
          }}
          onKeyDown={event => {
            if (details.current === null) return
            const escape = escapeInDetails(event, details.current)
            if (escape === null) return
            event.preventDefault()
            if (escape === 'toTitle') {
              // The page's own Esc never hears it, so one press does one thing.
              event.stopPropagation()
              focusTitle(details.current)
            } else if (mode === 'side') {
              // Beside the list the details stay, and focus goes back to the
              // picked item, from a select, a box or a button alike. The page's
              // own Esc never hears it, or it would close them from some
              // controls and not others (Plan's skips a select as typing).
              event.stopPropagation()
              focusPicked()
            } else {
              // Over the list, or as a page, they close, and focus goes back
              // to the picked item. The page hears it too, for what else its
              // own Esc does (Plan forgets the open plan).
              layout.close()
            }
          }}
        >
          {/* As a page, the way back is a chip in the details' own head, never bare on the sky. */}
          {isPaged && isOpen && (
            <button type="button" ref={back} class="chip-btn detail-back" aria-label={t.narrow.backTo(placeOf(backLabel))} onClick={layout.close}>
              {backLabel}
            </button>
          )}
          {/* Floating, the way to close sits inside the details, in their corner. */}
          {isFloating && !isPaged && (
            <button type="button" class="icon-btn detail-close" aria-label={closeLabel} onClick={layout.close}>
              ✕
            </button>
          )}
          {detail}
        </div>
      )}
    </main>
  )
}
