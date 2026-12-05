import type { ComponentChildren, RefObject } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'

import { t } from '../../l10n/en'
import { DETAIL_FLOATS_BELOW, DETAIL_IS_PAGE_BELOW } from '../constants/constants'
import { useWindowWidth } from './window_width'
import './list_detail.css'

// One list-and-details layout for every page that shows a list with the
// picked item's details beside it (Home and Quests). Wide, the details sit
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
  const wasFloating = useRef(isFloating)
  const isKept = wasFloating.current !== isFloating && isHeld(heldBy)
  useEffect(() => {
    if (wasFloating.current !== isFloating) setOpen(isHeld(heldBy))
    wasFloating.current = isFloating
  }, [isFloating])
  const isShownOpen = isOpen || isKept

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
const focusTitle = (details: HTMLElement | null) => {
  const title = details?.querySelector<HTMLElement>('h1, h2, h3')
  if (details == null || title == null) return
  if (!title.hasAttribute('tabindex')) title.tabIndex = -1
  title.focus({ preventScroll: true })
  if (title.getBoundingClientRect().top < details.getBoundingClientRect().top) details.scrollTop = 0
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
  const { mode, isOpen, isPaged, isFloating } = layout
  const back = useRef<HTMLButtonElement>(null)
  const details = useRef<HTMLDivElement>(null)
  const isListShown = !(isPaged && isOpen)
  // Floating, the details are a sheet over the list: what they cover can't
  // take focus or a press, and a press on the list closes them.
  const isFloatShown = isFloating && !isPaged && isOpen
  const focusPicked = () => {
    if (pickedSelector !== undefined) layout.list.current?.querySelector<HTMLElement>(pickedSelector)?.focus()
  }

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

  return (
    <main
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
      {layout.isDetailShown && (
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
