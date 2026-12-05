import type { RefObject } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'

import { isModalOpen, isTopModal } from './modal_focus'

// Listens for keys on the whole window. An ordinary effect runs some time after
// painting, so a listener rebuilt on every render still holds the last render's
// values for a moment, and a key pressed right after changing rows acts on the
// row before; a new one misses what's pressed first. This one attaches as the
// screen commits, and always calls the newest handler, set while rendering.
const useKeys = (isHeard: () => boolean, onKey: (event: KeyboardEvent) => void) => {
  const latest = useRef(onKey)
  latest.current = onKey
  const heard = useRef(isHeard)
  heard.current = isHeard
  useLayoutEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (heard.current()) latest.current(event)
    }
    window.addEventListener('keydown', listener)

    return () => window.removeEventListener('keydown', listener)
  }, [])
}

// The page's and the app's keys. While a modal dialog is open they do
// nothing: the dialog's own keys answer, and a page key never acts behind it
// (Esc closing the details under a sheet, ↓ picking another row).
export const useWindowKeys = (onKey: (event: KeyboardEvent) => void) => useKeys(() => !isModalOpen(), onKey)

// A modal dialog's own keys, heard only while it's the one on top.
export const useModalKeys = (dialog: RefObject<HTMLElement>, onKey: (event: KeyboardEvent) => void) => useKeys(() => isTopModal(dialog.current), onKey)
