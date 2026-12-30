import type { Point } from '../../domain/tea_ware/vessel'

export type Scene = { pointer: Point | null; isAway: boolean }

// A helper on the page. Each frame every one is measured first, then every one
// is drawn: reading a place after drawing would make the window lay out again.
export type Actor = { element: Element; measure: () => void; draw: (now: number, scene: Scene) => void }

export type Stage = { join: (actor: Actor) => () => void }

// An idle helper naps once the pointer has been still this long.
export const NAP_AFTER_MS = 15_000

// What moves the helpers: one animation loop and one pointer listener for all
// of them. Both run only while a helper is on screen.
export const createStage = (): Stage => {
  const actors = new Map<Element, Actor>()
  const onScreen = new Set<Actor>()
  let watcher: IntersectionObserver | null = null
  let frame: number | null = null
  let pointer: Point | null = null
  let movedAt = 0

  const onMove = (event: PointerEvent) => {
    pointer = [event.clientX, event.clientY]
    movedAt = performance.now()
  }
  const play = () => {
    frame = requestAnimationFrame(play)
    const now = performance.now()
    const scene = { pointer, isAway: now - movedAt > NAP_AFTER_MS }
    for (const actor of onScreen) actor.measure()
    for (const actor of onScreen) actor.draw(now, scene)
  }
  const update = () => {
    if (onScreen.size > 0 && frame === null) {
      movedAt = performance.now()
      window.addEventListener('pointermove', onMove, { passive: true })
      frame = requestAnimationFrame(play)
    } else if (onScreen.size === 0 && frame !== null) {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(frame)
      frame = null
    }
  }

  return {
    join: actor => {
      // A window that can't say what is on screen keeps its helpers still.
      if (typeof IntersectionObserver === 'undefined') return () => {}
      watcher ??= new IntersectionObserver(entries => {
        for (const entry of entries) {
          const seen = actors.get(entry.target)
          if (seen === undefined) continue
          if (entry.isIntersecting) onScreen.add(seen)
          else onScreen.delete(seen)
        }
        update()
      })
      actors.set(actor.element, actor)
      watcher.observe(actor.element)

      return () => {
        watcher?.unobserve(actor.element)
        actors.delete(actor.element)
        onScreen.delete(actor)
        if (actors.size === 0) {
          watcher?.disconnect()
          watcher = null
        }
        update()
      }
    },
  }
}

export const helperStage = createStage()
