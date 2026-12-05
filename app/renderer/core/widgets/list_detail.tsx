import type { ComponentChildren, RefObject } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'

import { DETAIL_FLOATS_BELOW, DETAIL_IS_PAGE_BELOW } from '../constants/constants'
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
  open: () => void
  close: () => void
  list: RefObject<HTMLDivElement>
  // Set by close, so the list takes focus back once it's drawn again.
  isClosedByUser: RefObject<boolean>
}

export const useListDetail = (isInitiallyOpen = false): ListDetailLayout => {
  const mode = listDetailModeOf(useWindowWidth())
  const isFloating = mode !== 'side'
  const [isOpen, setOpen] = useState(isInitiallyOpen)
  const list = useRef<HTMLDivElement>(null)
  const isClosedByUser = useRef(false)
  // Crossing between beside and over the list starts with the details shut,
  // so a pane never springs open over the list on a resize.
  const wasFloating = useRef(isFloating)
  useEffect(() => {
    if (wasFloating.current !== isFloating) setOpen(false)
    wasFloating.current = isFloating
  }, [isFloating])

  return {
    mode,
    isFloating,
    isPaged: mode === 'paged',
    isOpen,
    isDetailShown: !isFloating || isOpen,
    open: () => setOpen(true),
    close: () => {
      isClosedByUser.current = true
      setOpen(false)
    },
    list,
    isClosedByUser,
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
  backLabel: string
  closeLabel: string
  // The list's picked item, focused again when the details close.
  pickedSelector?: string
}

export const ListDetail = ({ layout, page, listClass, detailClass, header, list, detail, backLabel, closeLabel, pickedSelector }: Props) => {
  const { mode, isPaged, isFloating } = layout
  const hasDetail = detail !== null && detail !== undefined && detail !== false
  const isOpen = layout.isOpen && hasDetail
  const back = useRef<HTMLButtonElement>(null)
  const root = useRef<HTMLElement>(null)
  const isListShown = !(isPaged && isOpen)
  const isFloatShown = isFloating && !isPaged && isOpen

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

  // As a page of its own the list is gone, so focus goes to the way back.
  useEffect(() => {
    if (isPaged && isOpen) back.current?.focus()
  }, [isPaged, isOpen])
  // Closed with its button or Esc: focus goes back to the picked item.
  useEffect(() => {
    if (isOpen || !layout.isClosedByUser.current) return
    layout.isClosedByUser.current = false
    if (pickedSelector !== undefined) layout.list.current?.querySelector<HTMLElement>(pickedSelector)?.focus()
  }, [isOpen])

  return (
    <main ref={root} class={['ld', page, mode === 'side' ? '' : 'floating', isPaged ? 'paged' : ''].filter(name => name !== '').join(' ')}>
      {header}
      {isListShown && (
        <div class={listClass === undefined ? 'ld-list' : `ld-list ${listClass}`} ref={layout.list}>
          {list}
        </div>
      )}
      {isPaged && isOpen && (
        <button type="button" ref={back} class="link-btn detail-back" aria-label={backLabel} onClick={layout.close}>
          {backLabel}
        </button>
      )}
      {layout.isDetailShown && hasDetail && (
        <div class={detailClass === undefined ? 'ld-detail' : `ld-detail ${detailClass}`}>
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
