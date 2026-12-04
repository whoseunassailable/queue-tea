import { useEffect, useRef, useState } from 'preact/hooks'
import type { Ref } from 'preact'

export type MenuChoice = { key: string; label: string; isDisabled?: boolean; onPick: () => void }

type Props = { label: string; ariaLabel?: string; choices: readonly MenuChoice[]; isDisabled?: boolean; buttonRef?: Ref<HTMLButtonElement> }

// The keys that move between a menu's items, and where each one goes.
const STEPS: Record<string, (at: number, count: number) => number> = {
  ArrowDown: (at, count) => (at + 1) % count,
  ArrowUp: (at, count) => (at < 0 ? count - 1 : (at - 1 + count) % count),
  Home: () => 0,
  End: (_at, count) => count - 1,
}

// A button that opens a short list of actions under it, in the look of the
// priority menu. Opening it focuses its first item, and the arrows, Home and
// End move between them. A press outside or Escape closes it; a pick, or
// Escape from inside it, puts focus back on the button.
export const MenuButton = ({ label, ariaLabel, choices, isDisabled = false, buttonRef }: Props) => {
  const [isOpen, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  const menu = useRef<HTMLSpanElement>(null)
  const buttonOf = () => box.current?.querySelector<HTMLButtonElement>('.menu-btn')
  const itemsOf = () => [...(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])]
  useEffect(() => {
    if (isOpen) itemsOf()[0]?.focus()
  }, [isOpen])
  useEffect(() => {
    if (!isOpen) return undefined
    const away = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    const heard = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      const wasInside = box.current?.contains(document.activeElement) === true
      setOpen(false)
      if (wasInside) buttonOf()?.focus()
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
        <span
          class="prio-menu menu-list"
          role="menu"
          ref={menu}
          onKeyDown={event => {
            const step = STEPS[event.key]
            const items = itemsOf()
            if (step === undefined || items.length === 0) return
            event.preventDefault()
            items[step(items.indexOf(document.activeElement as HTMLButtonElement), items.length)]?.focus()
          }}
        >
          {choices.map(choice => (
            <button
              key={choice.key}
              type="button"
              role="menuitem"
              class="prio-item"
              disabled={choice.isDisabled}
              onClick={() => {
                setOpen(false)
                buttonOf()?.focus()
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
