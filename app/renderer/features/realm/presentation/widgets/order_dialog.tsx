import { useState } from 'preact/hooks'

import type { HelperId } from '../../../../../../types'
import type { ChatHelper } from '../../../../../shared/chat'
import { Dialog } from '../../../../core/widgets/dialog'
import { Field } from '../../../../core/widgets/field'
import { t } from '../../../../l10n/en'
import { CHAT_NAMES } from '../../../chat/domain/chat_people'
import { orderError } from '../../../guild/domain/order_form'

type Props = { helper: ChatHelper & HelperId; onSend: (order: string) => Promise<string | null>; onClose: () => void }

// Work for a helper, sent as it is written. No chat model reads it first, so it
// works with none on this computer.
export const OrderDialog = ({ helper, onSend, onClose }: Props) => {
  const name = CHAT_NAMES[helper]
  const [order, setOrder] = useState('')
  const [isTouched, setTouched] = useState(false)
  const [isSending, setSending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const send = async () => {
    setTouched(true)
    if (isSending || orderError(order) !== undefined) return
    setSending(true)
    setProblem(null)
    const failed = await onSend(order.trim())
    setSending(false)
    if (failed === null) onClose()
    else setProblem(failed)
  }

  return (
    <Dialog title={t.realm.orderFor(name)} onCancel={onClose} onSubmit={() => void send()}>
      <p class="card-note">{t.realm.orderLine}</p>
      <Field label={t.guild.orderLabel(name)} value={order} error={isTouched ? orderError(order) : undefined} isRequired isLong onInput={setOrder} onBlur={() => setTouched(true)} />
      {problem !== null && <p class="field-error" role="alert">{problem}</p>}
      <div class="sheet-actions">
        <button type="button" class="btn" onClick={onClose}>
          {t.realm.close}
        </button>
        <button type="submit" class="btn primary">
          {isSending ? t.guild.sending : t.guild.send}
        </button>
      </div>
    </Dialog>
  )
}
