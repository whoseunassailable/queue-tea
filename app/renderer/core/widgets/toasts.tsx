import { useEffect, useState } from 'preact/hooks'

import type { Toast } from '../../features/workspace/state_management/workspace_store'
import { TOAST_ACTION_MS, TOAST_MS } from '../constants/constants'
import { closeOpenModals, landOnNextPage } from './modal_focus'
import { Spinner } from './states'

const Item = ({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) => {
  const [isHeld, setHeld] = useState(false)
  useEffect(() => {
    if (isHeld || toast.isBusy) return undefined
    const timer = setTimeout(() => onDismiss(toast.id), toast.action === undefined && toast.isLong !== true ? TOAST_MS : TOAST_ACTION_MS)

    return () => clearTimeout(timer)
  }, [isHeld, toast, onDismiss])

  return (
    <div class={`toast-item ${toast.tone}`} role={toast.tone === 'error' ? 'alert' : 'status'} onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}>
      {toast.isBusy && <Spinner />}
      <span class="toast-text">{toast.text}</span>
      {toast.action !== undefined && (
        <button
          type="button"
          class="link-btn"
          onClick={() => {
            // A dialog open over the page would be left over the next one,
            // and the button goes with the toast: focus lands on the next
            // page's heading, with a dialog closed first or none.
            if (toast.action?.isGoing === true) {
              closeOpenModals()
              landOnNextPage()
            }
            onDismiss(toast.id)
            toast.action?.run()
          }}
        >
          {toast.action.label}
        </button>
      )}
    </div>
  )
}

export const Toasts = ({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) => (
  // Drawn over the scrim, so an open dialog leaves them pressable and read out.
  <div class="toasts" data-over-dialogs>
    {toasts.map(toast => (
      <Item key={toast.id} toast={toast} onDismiss={onDismiss} />
    ))}
  </div>
)
