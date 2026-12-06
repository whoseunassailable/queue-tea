import type { RefObject } from 'preact'
import { useEffect } from 'preact/hooks'

// How a menu or popover that opens from a button goes away, while it's open:
// a press outside its box closes it, and so does Escape. Escape with focus
// inside the box puts focus back on the button; from elsewhere it leaves the
// focus where it is.
export const useDismiss = (isOpen: boolean, box: RefObject<HTMLElement>, close: () => void, focusButton: () => void) => {
  useEffect(() => {
    if (!isOpen) return undefined
    const away = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) close()
    }
    const heard = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      const wasInside = box.current?.contains(document.activeElement) === true
      close()
      if (wasInside) focusButton()
    }
    window.addEventListener('mousedown', away)
    window.addEventListener('keydown', heard)

    return () => {
      window.removeEventListener('mousedown', away)
      window.removeEventListener('keydown', heard)
    }
  }, [isOpen])
}
