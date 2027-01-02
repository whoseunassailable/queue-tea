import type { RefObject } from 'preact'
import { useLayoutEffect } from 'preact/hooks'

// Tells the style sheets what only the drawn window knows: how wide the page's
// scroll bar is, so the toolbar over it ends where the page does, and how high
// the page's own part of the window is.
export const useFrameSizes = (main: RefObject<HTMLElement>) => {
  useLayoutEffect(() => {
    const page = main.current
    // jsdom has no ResizeObserver; the app's Chromium always does.
    if (page === null || typeof ResizeObserver === 'undefined') return undefined
    const measure = () => {
      page.parentElement?.style.setProperty('--bar', `${page.offsetWidth - page.clientWidth}px`)
      page.style.setProperty('--page-room', `${page.clientHeight}px`)
    }
    const size = new ResizeObserver(measure)
    size.observe(page)
    measure()

    return () => size.disconnect()
  }, [])
}
