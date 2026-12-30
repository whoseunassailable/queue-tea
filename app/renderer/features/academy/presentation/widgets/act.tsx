import type { Ref } from 'preact'
import { useId } from 'preact/hooks'

// A button that says why it can't be pressed. Blocked, it keeps its place in
// the tab order, its reason sits under it, and pressing it reads that out.
type Props = {
  label: string
  blocked: string | null
  isPrimary?: boolean
  isBusy?: boolean
  busyLabel?: string
  keys?: string
  buttonRef?: Ref<HTMLButtonElement>
  onPress: () => void
  onBlocked: (reason: string) => void
}

export const Act = ({ label, blocked, isPrimary = false, isBusy = false, busyLabel, keys, buttonRef, onPress, onBlocked }: Props) => {
  const id = useId()

  return (
    <div class="ac-act">
      <button
        ref={buttonRef}
        type="button"
        class={isPrimary ? 'btn primary' : 'btn'}
        aria-disabled={blocked !== null || isBusy ? 'true' : undefined}
        aria-describedby={blocked === null ? undefined : id}
        onClick={() => {
          if (isBusy) return
          if (blocked === null) onPress()
          else onBlocked(blocked)
        }}
      >
        {isBusy ? (busyLabel ?? label) : label}
      </button>
      {keys !== undefined && blocked === null && <kbd class="card-note">{keys}</kbd>}
      {blocked !== null && (
        <p class="card-note ac-why" id={id}>
          {blocked}
        </p>
      )}
    </div>
  )
}
