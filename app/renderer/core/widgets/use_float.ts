import { useRef, useState } from 'preact/hooks'

import { useDismiss } from './dismiss'

// A panel that a button opens over the page: the filters of a list. A press
// outside closes it, and so does Esc, which then does nothing else and, from
// inside, gives the focus back to the button. box holds both of them.
export const useFloat = () => {
  const [isOpen, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const close = () => setOpen(false)
  const focusButton = () => button.current?.focus()
  useDismiss(isOpen, box, close, focusButton)
  const onKeyDown = (event: KeyboardEvent) => {
    if (!isOpen || event.key !== 'Escape' || event.defaultPrevented) return
    event.preventDefault()
    event.stopPropagation()
    close()
    focusButton()
  }

  return { isOpen, toggle: () => setOpen(!isOpen), box, button, onKeyDown }
}
