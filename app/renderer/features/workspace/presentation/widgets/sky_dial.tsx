import { useEffect, useRef, useState } from 'preact/hooks'

import type { SkyChoice } from '../../../../../shared/engine_api'
import { SKY_POPOVER_ID } from '../../../../core/constants/constants'
import { useDismiss } from '../../../../core/widgets/dismiss'
import { scrollsPage } from '../../../../core/widgets/scroll_keys'
import { t } from '../../../../l10n/en'

// The marks are drawn, not typed: a glyph comes from whichever font has it,
// at that font's size, which left the evening's half moon a sliver.
const Mark = ({ choice }: { choice: SkyChoice }) => (
  <svg class="dial-mark" viewBox="0 0 16 16" aria-hidden="true">
    {choice === 'auto' && (
      <>
        <circle cx="8" cy="8" r="6" />
        <path d="M8 4.5V8l2.5 1.5" />
      </>
    )}
    {choice === 'morning' && (
      <>
        <circle cx="8" cy="8" r="1.6" />
        <circle cx="8" cy="3.6" r="2" />
        <circle cx="12.2" cy="6.6" r="2" />
        <circle cx="10.6" cy="11.6" r="2" />
        <circle cx="5.4" cy="11.6" r="2" />
        <circle cx="3.8" cy="6.6" r="2" />
      </>
    )}
    {choice === 'day' && (
      <>
        <circle cx="8" cy="8" r="3" />
        <path d="M8 1.5v1.8M8 12.7v1.8M1.5 8h1.8M12.7 8h1.8M3.4 3.4l1.3 1.3M11.3 11.3l1.3 1.3M3.4 12.6l1.3-1.3M11.3 4.7l1.3-1.3" />
      </>
    )}
    {choice === 'evening' && <path d="M3.5 11a4.5 4.5 0 0 1 9 0M1.5 11h13M4.5 13.5h7M8 3.5v2M3.2 5.6l1.2 1.2M12.8 5.6l-1.2 1.2" />}
    {choice === 'night' && <path d="M12.5 10.2A5.5 5.5 0 0 1 5.8 3.5a5.5 5.5 0 1 0 6.7 6.7Z" />}
  </svg>
)

const CHOICES: readonly SkyChoice[] = ['auto', 'morning', 'day', 'evening', 'night']

export const SkyDial = ({ sky, onPick }: { sky: SkyChoice; onPick: (sky: SkyChoice) => void }) => (
  <div class="dial panel" role="group" aria-label={t.sky.label}>
    {CHOICES.map(choice => (
      <button
        key={choice}
        type="button"
        class={choice === sky ? 'dial-btn on' : 'dial-btn'}
        aria-pressed={choice === sky ? 'true' : 'false'}
        aria-label={t.sky.choices[choice]}
        onClick={() => onPick(choice)}
      >
        <Mark choice={choice} />
      </button>
    ))}
    <span class="dial-note">{sky === 'auto' ? t.sky.follows : t.sky.fixed(sky)}</span>
  </div>
)

type Props = { sky: SkyChoice; onPick: (sky: SkyChoice) => void }

// The keys that move between the five skies, and where each one goes. The
// dial is a row, but its popover hangs under the button, so ↑ and ↓ move too.
const NEXT = (at: number, count: number) => (at + 1) % count
const BACK = (at: number, count: number) => (at < 0 ? count - 1 : (at - 1 + count) % count)
const STEPS: Record<string, (at: number, count: number) => number> = {
  ArrowRight: NEXT,
  ArrowDown: NEXT,
  ArrowLeft: BACK,
  ArrowUp: BACK,
  Home: () => 0,
  End: (_at, count) => count - 1,
}

// Below 1,180 px the dial folds into one button showing the sky's mark, so the
// tabs, the sky and + share a row. It opens the same dial under it, with the
// picked sky in focus; the arrows, Home and End move between the skies, and
// Enter or Space picks one. A pick keeps it open, so the skies can be tried in
// turn; Esc, a press outside it or Tab out of it closes it, and Esc puts focus
// back on the button. While it's open every key pressed in it is its own: the
// page never hears one (an arrow picking another row behind it, b putting the
// quest in hand back, p opening Part of, Esc closing the details), and none
// that scrolls (PageUp, PageDown) scrolls the page behind, as in MenuButton.
export const SkyButton = ({ sky, onPick }: Props) => {
  const [isOpen, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const close = () => setOpen(false)
  useDismiss(isOpen, box, close, () => button.current?.focus())
  useEffect(() => {
    if (isOpen) box.current?.querySelector<HTMLButtonElement>('.dial-btn.on')?.focus()
  }, [isOpen])

  return (
    <span
      class="sky-pick"
      ref={box}
      onKeyDown={event => {
        if (!isOpen) return
        event.stopPropagation()
        if (event.key === 'Escape') {
          event.preventDefault()
          close()
          button.current?.focus()

          return
        }
        if (scrollsPage(event)) {
          event.preventDefault()

          return
        }
        const step = STEPS[event.key]
        const skies = [...(box.current?.querySelectorAll<HTMLButtonElement>('.sky-pop .dial-btn') ?? [])]
        if (step === undefined || skies.length === 0) return
        event.preventDefault()
        skies[step(skies.indexOf(document.activeElement as HTMLButtonElement), skies.length)]?.focus()
      }}
      onFocusOut={event => {
        const next = event.relatedTarget as Node | null
        if (next !== null && box.current?.contains(next) !== true) close()
      }}
    >
      <button
        type="button"
        class="icon-btn big panel sky-btn"
        ref={button}
        aria-label={t.sky.button(sky)}
        aria-expanded={isOpen ? 'true' : 'false'}
        aria-controls={SKY_POPOVER_ID}
        onClick={() => setOpen(!isOpen)}
      >
        <Mark choice={sky} />
      </button>
      {isOpen && (
        <div class="sky-pop" id={SKY_POPOVER_ID}>
          <SkyDial sky={sky} onPick={onPick} />
        </div>
      )}
    </span>
  )
}
