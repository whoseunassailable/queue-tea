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

export const ListDetail = ({ layout, page, listClass, detailClass, header, list, detail, backLabel, closeLabel, pickedSelector }: Props) => {
  const { mode, isOpen, isPaged, isFloating } = layout
  const back = useRef<HTMLButtonElement>(null)
  const isListShown = !(isPaged && isOpen)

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
    <main class={['ld', page, mode === 'side' ? '' : 'floating', isPaged ? 'paged' : ''].filter(name => name !== '').join(' ')}>
      {header}
      {isListShown && (
        <div class={listClass === undefined ? 'ld-list' : `ld-list ${listClass}`} ref={layout.list}>
          {list}
        </div>
      )}
      {layout.isDetailShown && (
        <div class={detailClass === undefined ? 'ld-detail' : `ld-detail ${detailClass}`}>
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
