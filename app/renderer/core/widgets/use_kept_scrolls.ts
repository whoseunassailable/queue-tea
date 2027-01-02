import type { RefObject } from 'preact'
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks'

import { scrollKey, scrollOf, stepTo, withScroll } from '../domain/scroll_memory'
import type { Scrolls } from '../domain/scroll_memory'

export type ScrollStore = { current: Scrolls }

// How long a box may take to get back to its place while its content loads.
export const SETTLES_WITHIN_MS = 3000

const NAMED = '[data-scroll]'
const TAKES_OVER = ['wheel', 'pointerdown', 'touchstart', 'keydown'] as const

// A box being put back: where to, since when, and where it was set last.
type Way = { to: number; since: number; at: number }

const nameOf = (box: HTMLElement): string => box.getAttribute('data-scroll') ?? ''
const boxesIn = (element: HTMLElement): HTMLElement[] => [...(element.matches(NAMED) ? [element] : []), ...element.querySelectorAll<HTMLElement>(NAMED)]

// Keeps where each box marked data-scroll was scrolled to, by the realm, the
// page and the box's name, and puts it back there when it shows again. What a
// box shows may still be loading, so it goes as far as it can and on from
// there, until it's there, the person scrolls, or it has taken too long.
export const useKeptScrolls = (root: RefObject<HTMLElement>, realm: string | null, page: string, store: ScrollStore) => {
  const where = useRef({ realm, page })
  where.current = { realm, page }
  const ways = useRef(new Map<HTMLElement, Way>())
  const frame = useRef<number | null>(null)
  const isFirst = useRef(true)
  // Boxes just put back: what loads above their place must not push them on.
  const held = useRef(new Map<HTMLElement, ReturnType<typeof setTimeout>>())

  const keyOf = (box: HTMLElement) => scrollKey(where.current.realm, where.current.page, nameOf(box))
  const release = (box: HTMLElement) => {
    clearTimeout(held.current.get(box))
    held.current.delete(box)
    box.style.removeProperty('overflow-anchor')
  }
  const hold = (box: HTMLElement) => {
    clearTimeout(held.current.get(box))
    box.style.setProperty('overflow-anchor', 'none')
    held.current.set(box, setTimeout(() => release(box), SETTLES_WITHIN_MS))
  }
  const go = (box: HTMLElement, way: Way) => {
    const { top, isThere } = stepTo(way.to, box.scrollHeight - box.clientHeight)
    box.scrollTop = top
    if (isThere) ways.current.delete(box)
    else ways.current.set(box, { ...way, at: top })
  }
  const step = () => {
    frame.current = null
    for (const [box, way] of ways.current) {
      const isOver = root.current?.contains(box) !== true || performance.now() - way.since >= SETTLES_WITHIN_MS || box.scrollTop > way.at + 1
      if (isOver) ways.current.delete(box)
      else go(box, way)
    }
    if (ways.current.size > 0) frame.current = requestAnimationFrame(step)
  }
  const stop = () => {
    ways.current.clear()
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    frame.current = null
  }
  const drop = () => {
    stop()
    for (const box of [...held.current.keys()]) release(box)
  }
  // isNew: the box shows something else than it did, so with no place kept for
  // that it starts at its top.
  const putBack = (boxes: Iterable<HTMLElement>, isNew: boolean) => {
    for (const box of boxes) {
      const to = scrollOf(store.current, keyOf(box))
      ways.current.delete(box)
      if (to > 0) hold(box)
      if (to > 0) go(box, { to, since: performance.now(), at: 0 })
      else if (isNew) box.scrollTop = 0
    }
    if (ways.current.size > 0) frame.current ??= requestAnimationFrame(step)
    else stop()
  }

  // Before the browser paints, so a page never shows its top for a moment.
  useLayoutEffect(() => {
    if (root.current !== null) putBack(boxesIn(root.current), !isFirst.current)
    isFirst.current = false
  }, [realm, page])

  useLayoutEffect(() => {
    const own = root.current
    if (own === null) return undefined
    const scrolled = (event: Event) => {
      const box = event.target
      if (!(box instanceof HTMLElement) || !box.matches(NAMED) || ways.current.has(box)) return
      store.current = withScroll(store.current, keyOf(box), box.scrollTop)
    }
    const watch = new MutationObserver(changes => {
      const added = new Set<HTMLElement>()
      const renamed = new Set<HTMLElement>()
      for (const change of changes) {
        if (change.type === 'attributes') {
          const box = change.target as HTMLElement
          if (own.contains(box) && box.matches(NAMED) && nameOf(box) !== change.oldValue) renamed.add(box)
        }
        for (const node of change.addedNodes) if (node instanceof HTMLElement && own.contains(node)) boxesIn(node).forEach(box => added.add(box))
      }
      putBack([...added].filter(box => !renamed.has(box)), false)
      putBack(renamed, true)
    })
    own.addEventListener('scroll', scrolled, { capture: true })
    for (const kind of TAKES_OVER) own.addEventListener(kind, drop, { capture: true, passive: true })
    watch.observe(own, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-scroll'], attributeOldValue: true })

    return () => {
      watch.disconnect()
      own.removeEventListener('scroll', scrolled, { capture: true })
      for (const kind of TAKES_OVER) own.removeEventListener(kind, drop, { capture: true })
    }
  }, [])
  useEffect(() => drop, [])
}
