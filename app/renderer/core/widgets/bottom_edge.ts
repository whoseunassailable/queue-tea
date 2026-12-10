import type { RefObject } from 'preact'
import { useLayoutEffect, useState } from 'preact/hooks'

// How far an element's bottom edge sits from the top of the window with
// nothing scrolled: its offsets up to the page, plus its own height. It's
// measured again whenever the element changes size (the top bar folding at
// 1,180 px, the HUD wrapping while it loads). Null until it's measured, and
// where nothing can watch an element's size (jsdom).
export const useBottomEdge = (element: RefObject<HTMLElement>) => {
  const [edge, setEdge] = useState<number | null>(null)
  useLayoutEffect(() => {
    const watched = element.current
    if (watched === null || typeof ResizeObserver === 'undefined') return undefined
    const measure = () => {
      let bottom = watched.offsetHeight
      for (let box: HTMLElement | null = watched; box !== null; box = box.offsetParent as HTMLElement | null) bottom += box.offsetTop
      setEdge(Math.round(bottom))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(watched)
    measure()

    return () => observer.disconnect()
  }, [])

  return edge
}
