import { useState } from 'preact/hooks'

// What a page was in the middle of, kept while the app runs, so another page
// doesn't lose it. Keyed by the engine, so each window, and each test, has its
// own.
const kept = new WeakMap<object, Map<string, unknown>>()

// Like useState, and there again when the page comes back. name: what it is and
// whose, such as "capture demo".
export const useKept = <T,>(engine: object, name: string, start: T): [T, (next: T | ((was: T) => T)) => void] => {
  const all = kept.get(engine) ?? new Map<string, unknown>()
  kept.set(engine, all)
  const now = (): T => (all.has(name) ? (all.get(name) as T) : start)
  const [value, setValue] = useState(now)

  return [value, next => {
    const to = typeof next === 'function' ? (next as (was: T) => T)(now()) : next
    all.set(name, to)
    setValue(() => to)
  }]
}
