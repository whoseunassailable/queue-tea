import type { RefObject } from 'preact'
import { useEffect } from 'preact/hooks'

// Whether the button can still be seen: inside the window and inside every
// box around it that clips (a scrolled pane, the floating details).
const isInView = (element: HTMLElement) => {
  const box = element.getBoundingClientRect()
  const middle = box.top + box.height / 2
  if (middle < 0 || middle > window.innerHeight) return false
  for (let at = element.parentElement; at !== null; at = at.parentElement) {
    if (getComputedStyle(at).overflowY === 'visible') continue
    const clip = at.getBoundingClientRect()
    if (middle < clip.top || middle > clip.bottom) return false
  }

  return true
}

// How a menu or popover that opens from a button goes away, while it's open:
// a press outside its box closes it, and so does Escape. Escape with focus
// inside the box puts focus back on the button; from elsewhere it leaves the
// focus where it is.
//
// A scroll of any box around it closes it too, as a native menu closes: it
// would follow its button out of sight, still open, holding focus on an item
// that Enter would run. Focus inside goes back to the button if it can still
// be seen; if not, it's let go to the page, as after a wheel, and Tab carries
// on from where the button was.
export const useDismiss = (isOpen: boolean, box: RefObject<HTMLElement>, close: () => void, buttonOf: () => HTMLElement | null | undefined) => {
  useEffect(() => {
    if (!isOpen) return undefined
    const away = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) close()
    }
    const heard = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      const wasInside = box.current?.contains(document.activeElement) === true
      close()
      if (wasInside) buttonOf()?.focus()
    }
    const scrolled = (event: Event) => {
      const at = event.target
      const own = box.current
      if (own == null || !(at instanceof Node)) return
      // Only a box around it (or the page) counts: its own list scrolling,
      // or a pane elsewhere, isn't a reason.
      const isAround = at === document || (at !== own && !own.contains(at) && at.contains(own))
      if (!isAround) return
      const wasInside = own.contains(document.activeElement)
      close()
      if (!wasInside) return
      const button = buttonOf()
      if (button != null && isInView(button)) button.focus({ preventScroll: true })
      else (document.activeElement as HTMLElement | null)?.blur()
    }
    window.addEventListener('mousedown', away)
    window.addEventListener('keydown', heard)
    // Capture: a scroll doesn't bubble, and any box around it may be the one.
    window.addEventListener('scroll', scrolled, true)

    return () => {
      window.removeEventListener('mousedown', away)
      window.removeEventListener('keydown', heard)
      window.removeEventListener('scroll', scrolled, true)
    }
  }, [isOpen])
}
