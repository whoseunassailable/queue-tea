import { createContext } from 'preact'
import { useContext, useRef, useState } from 'preact/hooks'

export type KeptStates = Map<string, unknown>

// What was folded or opened on each page, while the app runs. With no one
// keeping it, as in a spec that draws one view, a view keeps its own.
export const KeptContext = createContext<KeptStates | null>(null)

// useState that lasts when its page goes and comes back. The key says whose it
// is: the page, the thing and the realm. The initial value is used until one
// is set, so a set or a list must be the same one on every draw.
export const useKeptState = <T,>(key: string, initial: T): [T, (next: T | ((was: T) => T)) => void] => {
  const own = useRef<KeptStates>(new Map())
  const kept = useContext(KeptContext) ?? own.current
  const [, redraw] = useState(0)
  const now = (): T => (kept.has(key) ? (kept.get(key) as T) : initial)

  return [
    now(),
    next => {
      kept.set(key, next instanceof Function ? next(now()) : next)
      redraw(count => count + 1)
    },
  ]
}
