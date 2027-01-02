import { useLayoutEffect, useRef } from 'preact/hooks'

import { t } from '../../l10n/en'

type Props = {
  total: number
  // What the list holds, in words: "active quests".
  what: string
  // The id of the list it opens.
  list: string
  isOpen: boolean
  onToggle: () => void
}

// The button under a long list that shows only its first few: it shows every
// one in place, and folds the list again. Folding takes away what was above
// it, so it then brings itself back into view.
export const ShowAll = ({ total, what, list, isOpen, onToggle }: Props) => {
  const button = useRef<HTMLButtonElement>(null)
  const isPressed = useRef(false)
  useLayoutEffect(() => {
    if (isPressed.current && !isOpen) button.current?.scrollIntoView?.({ block: 'nearest' })
    isPressed.current = false
  }, [isOpen])

  return (
    <button
      type="button"
      ref={button}
      class="link-btn show-all"
      aria-label={isOpen ? t.few.fewerOf(what) : t.few.allOf(total, what)}
      aria-expanded={isOpen}
      aria-controls={list}
      onClick={() => {
        isPressed.current = true
        onToggle()
      }}
    >
      {isOpen ? t.few.fewer : t.few.all(total)}
    </button>
  )
}
