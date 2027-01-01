import type { RefObject } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'

// A tab that is closed with the keyboard on it takes the keyboard along. It
// goes to the tab now in front, so the next one is a key away.
export const useTabFocus = (list: RefObject<HTMLElement>, count: number) => {
  const before = useRef(count)
  useLayoutEffect(() => {
    const isFewer = count < before.current
    before.current = count
    if (isFewer && document.activeElement === document.body) list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus()
  }, [count])
}
