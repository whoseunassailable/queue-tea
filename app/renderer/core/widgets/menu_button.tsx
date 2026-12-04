import { useEffect, useRef, useState } from 'preact/hooks'
import type { Ref } from 'preact'

export type MenuChoice = { key: string; label: string; isDisabled?: boolean; onPick: () => void }

type Props = { label: string; ariaLabel?: string; choices: readonly MenuChoice[]; isDisabled?: boolean; buttonRef?: Ref<HTMLButtonElement> }

// A button that opens a short list of actions under it, in the look of the
// priority menu. A press outside or Escape closes it; Escape puts focus back.
export const MenuButton = ({ label, ariaLabel, choices, isDisabled = false, buttonRef }: Props) => {
  const [isOpen, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!isOpen) return undefined
    const away = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    const heard = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      box.current?.querySelector<HTMLButtonElement>('.menu-btn')?.focus()
    }
    window.addEventListener('mousedown', away)
    window.addEventListener('keydown', heard)

    return () => {
      window.removeEventListener('mousedown', away)
      window.removeEventListener('keydown', heard)
    }
  }, [isOpen])

  return (
    <span class="prio" ref={box}>
      <button type="button" class="chip-btn menu-btn" ref={buttonRef} aria-label={ariaLabel} aria-haspopup="menu" aria-expanded={isOpen ? 'true' : 'false'} disabled={isDisabled} onClick={() => setOpen(!isOpen)}>
        {label}
      </button>
      {isOpen && (
        <span class="prio-menu menu-list" role="menu">
          {choices.map(choice => (
            <button
              key={choice.key}
              type="button"
              role="menuitem"
              class="prio-item"
              disabled={choice.isDisabled}
              onClick={() => {
                setOpen(false)
                choice.onPick()
              }}
            >
              {choice.label}
            </button>
          ))}
        </span>
      )}
    </span>
  )
}
